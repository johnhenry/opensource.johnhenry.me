// WebGL browser backend: same API as ./browser.js (play / record) but renders
// with Three.js on the GPU. Reuses the identical Scene / mobjects / animations.
//
//   import { play, Scene, Sphere, Create } from "ecmanim/browser-three";
//   await play(MyScene, { canvas, camera: new ThreeDCamera({ phi: 70*DEGREES }) });
//
// Three.js is loaded lazily (via an import map or bundler) or can be injected as
// options.three.
import { ThreeRenderer } from "./renderer/ThreeRenderer.js";
import { Camera } from "./renderer/CanvasRenderer.js";
import { ThreeDCamera } from "./scene/three_d.js";
import { makeScene, runConstruct } from "./scene/orchestrate.js";
import { mixSounds, playSound, recordSceneWithAudio, requireAudioCodec } from "./scene_audio.js";
import { qualityOrMedium } from "./core/quality.js";
import { nextFrame as abortableFrame } from "./abortable_frame.js";
import { createMp4FrameEncoder } from "./webcodecs_mp4.js";
import { drainRecorder, streamOf, webmFrom } from "./recorder_drain.js";
export * from "./index.js";
export { ThreeRenderer };
// Voiceover in the browser: live speech through the Web Speech API (spoken, not
// recorded: never part of record()/recordMp4()/... output), and OpenAI or
// ElevenLabs clips as Blob URLs, which `audio: true` puts into a recording.
export { browserVoiceover as voiceover, webSpeechProvider, cancelWebSpeech, clearWebSpeechMeasurements, proportionalWordBoundaries } from "./voiceover/web-speech.js";
export { openaiBlobProvider, elevenLabsBlobProvider } from "./voiceover/blob-tts.js";
export { parseBookmarks, VoiceoverTracker } from "./voiceover/voiceover.js";
export { registerTTSProvider, getTTSProvider, listTTSProviders } from "./voiceover/providers.js";
// import("three") result is treated as `any` (may lack precise types here).
async function loadThree(options) {
    return options.three ?? (await import("three"));
}
function resolveCamera(options, pixelWidth, pixelHeight, background) {
    let camera = options.camera;
    if (!camera)
        camera = options.mode === "2d" ? new Camera() : new ThreeDCamera();
    camera.pixelWidth = pixelWidth;
    camera.pixelHeight = pixelHeight;
    if (camera.frameWidth == null)
        camera.frameWidth = (camera.frameHeight * pixelWidth) / pixelHeight;
    camera.background = background;
    return camera;
}
// Live real-time playback on a canvas, GPU-rendered.
export async function play(sceneOrConstruct, options = {}) {
    const { canvas, background = "#000000", loop = false, signal } = options;
    if (!canvas)
        throw new Error("browser-three play() requires an options.canvas element");
    signal?.throwIfAborted();
    const THREE = await loadThree(options);
    const q = qualityOrMedium(options.quality);
    const pixelWidth = options.pixelWidth ?? canvas.width ?? q.pixelWidth;
    const pixelHeight = options.pixelHeight ?? canvas.height ?? q.pixelHeight;
    const fps = options.fps ?? q.fps;
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    const camera = resolveCamera(options, pixelWidth, pixelHeight, background);
    const renderer = new ThreeRenderer(THREE, { canvas, camera, background, alpha: options.alpha, antialias: options.antialias ?? true, lit: options.lit });
    if (options.postProcessing)
        await renderer.enablePostProcessing(options.postProcessing);
    const playing = [];
    signal?.addEventListener("abort", () => { for (const a of playing)
        a.pause(); }, { once: true });
    try {
        do {
            const scene = makeScene(sceneOrConstruct, { fps, camera });
            let start = performance.now();
            // Waiting for a voiceover clip is not scene time (see browser.ts).
            scene.onExternalWait = (ms) => { start += ms; };
            let frame = 0;
            const played = new Set();
            scene.frameHandler = async (mobjects) => {
                signal?.throwIfAborted();
                renderer.render(mobjects);
                if (options.audio) {
                    for (const s of scene.sounds) {
                        if (played.has(s) || (s.time ?? 0) > scene.time)
                            continue;
                        played.add(s);
                        const a = playSound(s);
                        if (a)
                            playing.push(a);
                    }
                }
                frame++;
                const target = start + (frame * 1000) / fps;
                while (performance.now() < target)
                    await abortableFrame(signal);
            };
            await runConstruct(sceneOrConstruct, scene);
            // Also covers a construct() that caught the rejection itself.
            signal?.throwIfAborted();
        } while (loop);
    }
    catch (e) {
        // A rejected caller never receives the renderer, so free it here.
        if (signal?.aborted)
            renderer.dispose();
        throw e;
    }
    return { canvas, renderer };
}
// Record a scene to a WebM Blob, GPU-rendered.
export async function record(sceneOrConstruct, options = {}) {
    const THREE = await loadThree(options);
    const q = qualityOrMedium(options.quality);
    const pixelWidth = options.pixelWidth ?? q.pixelWidth;
    const pixelHeight = options.pixelHeight ?? q.pixelHeight;
    const fps = options.fps ?? q.fps;
    const background = options.background ?? "#000000";
    const canvas = options.canvas ?? document.createElement("canvas");
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    const camera = resolveCamera(options, pixelWidth, pixelHeight, background);
    const renderer = new ThreeRenderer(THREE, { canvas, camera, background, alpha: options.alpha, antialias: options.antialias ?? true, lit: options.lit });
    if (options.postProcessing)
        await renderer.enablePostProcessing(options.postProcessing);
    if (options.audio) {
        const scene = makeScene(sceneOrConstruct, { fps, camera });
        scene.acceptsEvents = options.liveInput === true;
        return await recordSceneWithAudio(scene, () => runConstruct(sceneOrConstruct, scene), {
            canvas, fps, bitrate: options.bitrate, render: (mobjects) => renderer.render(mobjects),
        });
    }
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm";
    const chunks = [];
    let recorder, capture = () => { }, whole = false;
    // At the first frame and not before: Firefox begins the file with a picture of the canvas as it was.
    const begin = () => {
        const from = streamOf(canvas);
        ({ capture, whole } = from);
        recorder = new MediaRecorder(from.stream, { mimeType: mime, videoBitsPerSecond: options.bitrate ?? 8_000_000 });
        recorder.ondataavailable = (e) => { if (e.data.size)
            chunks.push(e.data); };
        recorder.start();
    };
    const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
    const scene = makeScene(sceneOrConstruct, { fps, camera });
    scene.acceptsEvents = options.liveInput === true;
    // MediaRecorder timestamps captured frames by real wall-clock time (there is
    // no way to hand it synthetic per-frame durations), so each frame must be
    // paced to its real target time — exactly like play() below — or rAF firing
    // faster than `fps` (e.g. unthrottled headless Chrome) compresses the whole
    // clip into a fraction of its intended runTime.
    let start = 0;
    let frame = 0;
    let firstAt = 0, lastAt = 0; // when the first and the last frame were captured
    scene.writingFrames = true; // frames go to the recording: no scene.restoreState() here (#159)
    scene.frameHandler = async (mobjects) => {
        renderer.render(mobjects);
        if (frame === 0)
            begin();
        capture();
        lastAt = performance.now();
        if (frame === 0)
            start = firstAt = lastAt; // the file begins here, however long the first frame took to draw
        frame++;
        const target = start + (frame * 1000) / fps;
        // ALWAYS yield at least one rAF per frame (do-while, not while): when a
        // single render exceeds the frame budget -- e.g. post-processing bloom
        // under software GL -- a plain while-loop's condition is already false,
        // the page never yields to the browser's rendering steps, the canvas
        // never PRESENTS, and requestFrame() captures nothing: the recording
        // comes out as a header-only ~110-byte WebM with zero frames. One
        // guaranteed yield lets presentation (and the queued capture) happen.
        do {
            await nextFrame();
        } while (performance.now() < target);
    };
    try {
        await runConstruct(sceneOrConstruct, scene);
    }
    finally {
        scene.writingFrames = false;
    }
    if (frame === 0)
        begin(); // a scene without a frame
    if (!whole)
        await drainRecorder(recorder, frame, { until: Math.max(0, lastAt - firstAt - 500 / fps) });
    await new Promise((res) => { recorder.onstop = () => res(); recorder.stop(); });
    return await webmFrom(chunks, 1000 / fps);
}
// Record a scene to an MP4 Blob, GPU-rendered, with WebCodecs.
//   const blob = await recordMp4(MyScene, { quality: "high" });
// Unlike record(), which captures the canvas through MediaRecorder at
// wall-clock time, every frame is encoded with its own timestamp (frame / fps):
// the file has exactly one frame per scene frame at exactly `fps`, and the
// recording takes as long as drawing and encoding take, not as long as the
// scene runs. H.264 where the browser can encode it, else VP9; the Blob's
// type names the codec (`video/mp4; codecs="avc1..."`). Neither has an alpha channel
// here, so a transparent background is drawn opaque, in its colour. Needs WebCodecs and
// the `mp4-muxer` package (or pass the module as `options.mp4Muxer`).
export async function recordMp4(sceneOrConstruct, options = {}) {
    const THREE = await loadThree(options);
    const q = qualityOrMedium(options.quality);
    const pixelWidth = options.pixelWidth ?? q.pixelWidth;
    const pixelHeight = options.pixelHeight ?? q.pixelHeight;
    const fps = options.fps ?? q.fps;
    const background = options.background ?? "#000000";
    const canvas = options.canvas ?? document.createElement("canvas");
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    const encoder = await createMp4FrameEncoder({
        width: pixelWidth, height: pixelHeight, fps, bitrate: options.bitrate, muxer: options.mp4Muxer,
        ...(options.audio ? { audio: await requireAudioCodec() } : {}),
    });
    const camera = resolveCamera(options, pixelWidth, pixelHeight, background);
    const renderer = new ThreeRenderer(THREE, { canvas, camera, background, alpha: false, antialias: options.antialias ?? true });
    try {
        if (options.postProcessing)
            await renderer.enablePostProcessing(options.postProcessing);
        const scene = makeScene(sceneOrConstruct, { fps, camera });
        scene.acceptsEvents = options.liveInput === true;
        scene.frameHandler = async (mobjects) => {
            renderer.render(mobjects);
            // Read the canvas now, in the same task as the draw: a WebGL drawing
            // buffer is cleared once the page has presented it.
            await encoder.addFrame(canvas);
        };
        await runConstruct(sceneOrConstruct, scene);
        if (encoder.frames === 0)
            throw new Error("recordMp4() produced no frames");
        return await encoder.finish(options.audio ? await mixSounds(scene.sounds, encoder.frames / fps) : null);
    }
    catch (e) {
        encoder.abort();
        throw e;
    }
}
//# sourceMappingURL=browser-three.js.map