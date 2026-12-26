// Browser backend: play a Scene live on a <canvas> in real time, and/or record
// it to a WebM Blob via MediaRecorder. This is the "plus the browser" path — it
// reuses the exact same Scene / mobjects / renderer as the Node backend.
import { Camera, CanvasRenderer } from "./renderer/CanvasRenderer.js";
import { makeScene, runConstruct } from "./scene/orchestrate.js";
import { qualityOrMedium } from "./core/quality.js";
import { nextFrame as abortableFrame } from "./abortable_frame.js";
import { drainRecorder, webmFrom } from "./recorder_drain.js";
import { cancelWebSpeech } from "./voiceover/web-speech.js";
import { codeFromUrl } from "./mobject/text/code_file.js";
import { mixSounds, playSound, recordSceneWithAudio, requireAudioCodec } from "./scene_audio.js";
import { createMp4FrameEncoder } from "./webcodecs_mp4.js";
// GIF/MP4 encoders. These are plain, browser-safe ESM/CJS modules, so importing
// them here does NOT run any browser-only code — the module graph loads fine in
// Node (used by some tests that import this file). gifenc ships as CJS whose
// named exports Node's ESM loader cannot statically detect, so we import the
// gifenc / mp4-muxer are imported LAZILY (only when recordGif/recordMp4 run) so
// that importing this module — and the unbundled browser demos — never needs a
// bare "gifenc"/"mp4-muxer" specifier to resolve. Loaded on first use.
async function loadGifenc() {
    const pkg = await import("gifenc");
    // Browser ESM exposes named exports on the namespace; Node CJS puts them on
    // `default`. Prefer whichever actually carries GIFEncoder.
    return pkg.GIFEncoder ? pkg : (pkg.default ?? pkg);
}
async function loadMp4Muxer() {
    return await import("mp4-muxer");
}
export * from "./index.js";
// The <manim-player> Web Component wraps the Player. It references HTMLElement,
// so it lives on the browser entry only (never index.ts). Import is Node-safe:
// the class body is built lazily and defineManimPlayer() no-ops without a DOM.
export { ManimPlayerElement, defineManimPlayer } from "./web-component.js";
// VideoMobject (browser): <video>/WebCodecs-backed frame providers.
export { loadVideo, LiveVideoProvider, PreCapturedProvider, WebCodecsProvider, webCodecsAvailable } from "./video-browser.js";
// Resume <manim-player> playback across a full page navigation (sessionStorage
// + seekTime(), with an opt-in View Transitions snapshot handoff).
export { savePlaybackPosition, restorePlaybackPosition, enablePageTransitionResume, } from "./page_transition.js";
// Voiceover in the browser: live speech through the Web Speech API (spoken, not
// recorded: never part of record()/recordMp4()/... output), and OpenAI or
// ElevenLabs clips as Blob URLs, which `audio: true` puts into a recording.
export { browserVoiceover as voiceover, webSpeechProvider, cancelWebSpeech, clearWebSpeechMeasurements, proportionalWordBoundaries } from "./voiceover/web-speech.js";
export { openaiBlobProvider, elevenLabsBlobProvider } from "./voiceover/blob-tts.js";
export { parseBookmarks, VoiceoverTracker } from "./voiceover/voiceover.js";
export { registerTTSProvider, getTTSProvider, listTTSProviders } from "./voiceover/providers.js";
// Play a scene live on a canvas element at real-time speed.
//   await play(MyScene, { canvas, quality: "medium" })
export async function play(sceneOrConstruct, options = {}) {
    const { canvas, background = "#000000", loop = false, signal } = options;
    if (!canvas)
        throw new Error("browser play() requires an options.canvas element");
    signal?.throwIfAborted();
    const q = qualityOrMedium(options.quality);
    const pixelWidth = options.pixelWidth ?? canvas.width ?? q.pixelWidth;
    const pixelHeight = options.pixelHeight ?? canvas.height ?? q.pixelHeight;
    const fps = options.fps ?? q.fps;
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    const ctx = canvas.getContext("2d");
    const camera = new Camera({ pixelWidth, pixelHeight, background, ...options.camera });
    const renderer = new CanvasRenderer(ctx, camera);
    const audio = [];
    signal?.addEventListener("abort", () => { for (const a of audio)
        a.pause(); cancelWebSpeech(); }, { once: true });
    do {
        const scene = makeScene(sceneOrConstruct, { fps, camera });
        let start = performance.now();
        // Waiting for a voiceover clip is not scene time: go on from here instead
        // of racing the picture ahead of the clip to catch up.
        scene.onExternalWait = (ms) => { start += ms; };
        let frame = 0;
        const played = new Set();
        scene.frameHandler = async (mobjects) => {
            signal?.throwIfAborted();
            renderer.renderScene(mobjects);
            // Fire scheduled sounds as the animation clock reaches them.
            for (const s of scene.sounds) {
                if (!played.has(s) && (s.time ?? 0) <= scene.time) {
                    played.add(s);
                    const a = playSound(s);
                    if (a)
                        audio.push(a);
                }
            }
            frame++;
            // Throttle to real-time based on target fps.
            const target = start + (frame * 1000) / fps;
            while (performance.now() < target)
                await abortableFrame(signal);
        };
        await runConstruct(sceneOrConstruct, scene);
        // Also covers a construct() that caught the rejection itself.
        signal?.throwIfAborted();
    } while (loop);
    return { canvas };
}
// Load an SVG file into an SVGMobject (browser: fetch the URL).
export async function loadSVG(url, config = {}) {
    const { SVGMobject } = await import("./mobject/svg_mobject.js");
    const text = await fetch(url).then((r) => r.text());
    return new SVGMobject(text, config);
}
/**
 * Fetch a source file into a `Code`. The language comes from the extension in
 * the URL unless `config.language` names one. An error response throws.
 */
export async function loadCode(url, config = {}) {
    return codeFromUrl(url, config, globalThis.location?.href);
}
// Load a bitmap for ImageMobject (browser).
export async function loadImage(src) {
    if (typeof createImageBitmap === "function" && src instanceof Blob)
        return createImageBitmap(src);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = src;
    if (img.decode) {
        try {
            await img.decode();
            return img;
        }
        catch { /* fall through */ }
    }
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
    return img;
}
// Record a scene to a WebM Blob (offline, as fast as the browser allows).
//   const blob = await record(MyScene, { quality: "high" });
export async function record(sceneOrConstruct, options = {}) {
    const q = qualityOrMedium(options.quality);
    const pixelWidth = options.pixelWidth ?? q.pixelWidth;
    const pixelHeight = options.pixelHeight ?? q.pixelHeight;
    const fps = options.fps ?? q.fps;
    const background = options.background ?? "#000000";
    const canvas = options.canvas ?? document.createElement("canvas");
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    const ctx = canvas.getContext("2d");
    const camera = new Camera({ pixelWidth, pixelHeight, background, ...options.camera });
    const renderer = new CanvasRenderer(ctx, camera);
    if (options.audio) {
        const scene = makeScene(sceneOrConstruct, { fps, camera });
        scene.acceptsEvents = options.liveInput === true;
        return await recordSceneWithAudio(scene, () => runConstruct(sceneOrConstruct, scene), {
            canvas, fps, mimeType: options.mimeType, bitrate: options.bitrate, render: (mobjects) => renderer.renderScene(mobjects),
        });
    }
    const stream = canvas.captureStream(0);
    const track = stream.getVideoTracks()[0];
    const mime = options.mimeType ?? (MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9" : "video/webm");
    const chunks = [];
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: options.bitrate ?? 8_000_000 });
    recorder.ondataavailable = (e) => { if (e.data.size)
        chunks.push(e.data); };
    recorder.start();
    const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
    const scene = makeScene(sceneOrConstruct, { fps, camera });
    scene.acceptsEvents = options.liveInput === true;
    // MediaRecorder timestamps captured frames by real wall-clock time (there is
    // no way to hand it a synthetic per-frame duration), so each frame must be
    // held until its real target time (`start + frame * 1000 / fps`). Without
    // this, an unthrottled rAF loop (e.g. headless/software Chrome, where rAF
    // fires far faster than `fps`) compresses the whole capture into a fraction
    // of `runTime` and produces a WebM with a nonsensical frame rate. Mirrors the
    // pacing in `ecmanim/browser-three`'s `record()`.
    const start = performance.now();
    let frame = 0;
    let firstAt = 0, lastAt = 0; // when the first and the last frame were captured
    scene.writingFrames = true; // frames go to the recording: no scene.restoreState() here (#159)
    scene.frameHandler = async (mobjects) => {
        renderer.renderScene(mobjects);
        // Push exactly one frame into the capture stream.
        if (track.requestFrame)
            track.requestFrame();
        lastAt = performance.now();
        if (frame === 0)
            firstAt = lastAt;
        frame++;
        const target = start + (frame * 1000) / fps;
        // Yield at least once a frame: a page that is always late would never let
        // the browser capture the canvas, and only the first frame would be recorded.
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
    await drainRecorder(recorder, frame, { until: Math.max(0, lastAt - firstAt - 500 / fps) });
    await new Promise((res) => { recorder.onstop = () => res(); recorder.stop(); });
    return await webmFrom(chunks, 1000 / fps);
}
// Convenience: trigger a browser download of a recorded scene.
export async function downloadWebM(sceneOrConstruct, filename = "scene.webm", options = {}) {
    const blob = await record(sceneOrConstruct, options);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return blob;
}
// ---------------------------------------------------------------------------
// Shared frame-driving helper
// ---------------------------------------------------------------------------
// Sets up a canvas + renderer, drives the Scene's frameHandler exactly like
// record(), and invokes onFrame(ctx, canvas) once per emitted frame. Returns the
// resolved { pixelWidth, pixelHeight, fps }. Browser-only (needs document unless
// a canvas is supplied).
async function driveFrames(sceneOrConstruct, options, onFrame) {
    const q = qualityOrMedium(options.quality);
    const pixelWidth = options.pixelWidth ?? q.pixelWidth;
    const pixelHeight = options.pixelHeight ?? q.pixelHeight;
    const fps = options.fps ?? q.fps;
    const background = options.background ?? "#000000";
    let canvas = options.canvas;
    if (!canvas) {
        if (typeof document === "undefined") {
            throw new Error("recording requires an options.canvas or a browser document");
        }
        canvas = document.createElement("canvas");
    }
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    const ctx = canvas.getContext("2d");
    const camera = new Camera({ pixelWidth, pixelHeight, background, ...options.camera });
    const renderer = new CanvasRenderer(ctx, camera);
    let frame = 0;
    const scene = makeScene(sceneOrConstruct, { fps, camera });
    scene.acceptsEvents = options.liveInput === true;
    scene.writingFrames = true; // every frame is handed to onFrame: no scene.restoreState() here (#159)
    scene.frameHandler = async (mobjects) => {
        renderer.renderScene(mobjects);
        await onFrame(ctx, canvas, frame);
        frame++;
    };
    try {
        await runConstruct(sceneOrConstruct, scene);
    }
    finally {
        scene.writingFrames = false;
    }
    return { canvas, ctx, pixelWidth, pixelHeight, fps, frames: frame, sounds: scene.sounds };
}
// ---------------------------------------------------------------------------
// GIF recording (gifenc)
// ---------------------------------------------------------------------------
// Render each frame, grab pixels, and encode an animated GIF. The frame delay
// is derived from fps. maxColors caps the per-frame palette (<=256).
//   const blob = await recordGif(MyScene, { quality: "medium", fps: 30 });
export async function recordGif(sceneOrConstruct, options = {}) {
    if (typeof document === "undefined" && !options.canvas) {
        throw new Error("recordGif() is browser-only: needs a document or options.canvas");
    }
    const { GIFEncoder, quantize, applyPalette } = await loadGifenc();
    if (typeof GIFEncoder !== "function") {
        throw new Error("recordGif() requires the 'gifenc' package (GIFEncoder/quantize/applyPalette unavailable)");
    }
    const maxColors = Math.max(2, Math.min(256, options.maxColors ?? 256));
    const gif = GIFEncoder();
    let delay = 100; // ms per frame, set once fps is known
    const { fps, frames } = await driveFrames(sceneOrConstruct, options, (ctx, canvas, frame) => {
        if (frame === 0)
            delay = Math.round(1000 / (options.fps ?? 30));
        const { width, height } = canvas;
        const data = ctx.getImageData(0, 0, width, height).data;
        // Per-frame palette so colors track the animation faithfully.
        const palette = quantize(data, maxColors);
        const index = applyPalette(data, palette);
        gif.writeFrame(index, width, height, { palette, delay });
    });
    delay = Math.round(1000 / fps);
    if (frames === 0) {
        throw new Error("recordGif() produced no frames");
    }
    gif.finish();
    const bytes = gif.bytes();
    return new Blob([bytes], { type: "image/gif" });
}
// Convenience: trigger a browser download of a recorded GIF.
export async function downloadGif(sceneOrConstruct, filename = "scene.gif", options = {}) {
    const blob = await recordGif(sceneOrConstruct, options);
    triggerDownload(blob, filename);
    return blob;
}
// ---------------------------------------------------------------------------
// MP4 recording (WebCodecs + mp4-muxer)
// ---------------------------------------------------------------------------
// Encode each rendered frame with a WebCodecs VideoEncoder (H.264, VP9 fallback)
// and mux into an MP4. Requires a browser with WebCodecs support.
//   const blob = await recordMp4(MyScene, { quality: "high", bitrate: 8_000_000 });
export async function recordMp4(sceneOrConstruct, options = {}) {
    if (typeof document === "undefined" && !options.canvas) {
        throw new Error("recordMp4() is browser-only: needs a document or options.canvas");
    }
    const VE = globalThis.VideoEncoder;
    const VF = globalThis.VideoFrame;
    if (typeof VE !== "function" || typeof VF !== "function") {
        throw new Error("recordMp4() requires the WebCodecs API (VideoEncoder/VideoFrame) — unavailable in this environment");
    }
    const q = qualityOrMedium(options.quality);
    const pixelWidth = options.pixelWidth ?? q.pixelWidth;
    const pixelHeight = options.pixelHeight ?? q.pixelHeight;
    const fps = options.fps ?? q.fps;
    const bitrate = options.bitrate ?? 8_000_000;
    if (options.audio) {
        const encoder = await createMp4FrameEncoder({
            width: pixelWidth, height: pixelHeight, fps, bitrate, audio: await requireAudioCodec(), muxer: await loadMp4Muxer(),
        });
        try {
            const { frames, sounds } = await driveFrames(sceneOrConstruct, { ...options, pixelWidth, pixelHeight, fps }, (_ctx, canvas) => encoder.addFrame(canvas));
            if (frames === 0)
                throw new Error("recordMp4() produced no frames");
            return await encoder.finish(await mixSounds(sounds, frames / fps));
        }
        catch (e) {
            encoder.abort();
            throw e;
        }
    }
    // Pick a supported codec: prefer H.264, fall back to VP9.
    const avc = "avc1.42001f";
    const vp9 = "vp09.00.10.08";
    let codec = avc;
    let muxerCodec = "avc";
    if (typeof VE.isConfigSupported === "function") {
        const avcOk = await VE.isConfigSupported({ codec: avc, width: pixelWidth, height: pixelHeight })
            .then((r) => r?.supported).catch(() => false);
        if (!avcOk) {
            const vpOk = await VE.isConfigSupported({ codec: vp9, width: pixelWidth, height: pixelHeight })
                .then((r) => r?.supported).catch(() => false);
            if (!vpOk)
                throw new Error("recordMp4(): neither H.264 nor VP9 is supported by this browser's VideoEncoder");
            codec = vp9;
            muxerCodec = "vp9";
        }
    }
    const { Muxer, ArrayBufferTarget } = await loadMp4Muxer();
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
        target,
        video: { codec: muxerCodec, width: pixelWidth, height: pixelHeight },
        fastStart: "in-memory",
    });
    const encoder = new VE({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: (e) => { throw e; },
    });
    encoder.configure({
        codec,
        width: pixelWidth,
        height: pixelHeight,
        bitrate,
        framerate: fps,
    });
    const frameDurationUs = Math.round(1_000_000 / fps);
    const { frames } = await driveFrames(sceneOrConstruct, { ...options, pixelWidth, pixelHeight, fps }, (_ctx, canvas, frame) => {
        const timestamp = frame * frameDurationUs;
        const vf = new VF(canvas, { timestamp, duration: frameDurationUs });
        // Force a keyframe on the first frame for a clean, seekable file.
        encoder.encode(vf, { keyFrame: frame === 0 });
        vf.close();
    });
    if (frames === 0) {
        throw new Error("recordMp4() produced no frames");
    }
    await encoder.flush();
    encoder.close();
    muxer.finalize();
    return new Blob([target.buffer], { type: "video/mp4" });
}
// Convenience: trigger a browser download of a recorded MP4.
export async function downloadMp4(sceneOrConstruct, filename = "scene.mp4", options = {}) {
    const blob = await recordMp4(sceneOrConstruct, options);
    triggerDownload(blob, filename);
    return blob;
}
// ---------------------------------------------------------------------------
// APNG / frame-ZIP recording (first-party encoders, src/encoders)
// ---------------------------------------------------------------------------
// Lossless, alpha-preserving. Frames are read back with getImageData and
// streamed into the isomorphic encoder; the encoders module is loaded lazily.
async function recordWith(kind, mime, sceneOrConstruct, options) {
    if (typeof document === "undefined" && !options.canvas) {
        throw new Error(`record${kind === "apng" ? "Apng" : "Zip"}() is browser-only: needs a document or options.canvas`);
    }
    const { createFrameEncoder } = await import("./encoders/index.js");
    const q = qualityOrMedium(options.quality);
    const width = options.pixelWidth ?? q.pixelWidth;
    const height = options.pixelHeight ?? q.pixelHeight;
    const fps = options.fps ?? q.fps;
    const enc = await createFrameEncoder(kind, { width, height, fps });
    const { frames } = await driveFrames(sceneOrConstruct, options, (ctx, canvas) => {
        enc.addFrame(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
    });
    if (frames === 0)
        throw new Error(`record${kind === "apng" ? "Apng" : "Zip"}() produced no frames`);
    return new Blob([enc.finish()], { type: mime });
}
// Record an animated PNG (lossless, full alpha).
//   const blob = await recordApng(MyScene, { quality: "medium", fps: 30 });
export function recordApng(sceneOrConstruct, options = {}) {
    return recordWith("apng", "image/apng", sceneOrConstruct, options);
}
// Record a ZIP of numbered PNG frames plus an animation.json manifest.
export function recordZip(sceneOrConstruct, options = {}) {
    return recordWith("zip", "application/zip", sceneOrConstruct, options);
}
export async function downloadApng(sceneOrConstruct, filename = "scene.apng", options = {}) {
    const blob = await recordApng(sceneOrConstruct, options);
    triggerDownload(blob, filename);
    return blob;
}
export async function downloadZip(sceneOrConstruct, filename = "scene.zip", options = {}) {
    const blob = await recordZip(sceneOrConstruct, options);
    triggerDownload(blob, filename);
    return blob;
}
// Record a scene to the chosen container format.
//   const blob = await recordVideo(MyScene, { format: "mp4", quality: "high" });
export async function recordVideo(sceneOrConstruct, options = {}) {
    const format = options.format ?? "webm";
    switch (format) {
        case "gif": return recordGif(sceneOrConstruct, options);
        case "mp4": return recordMp4(sceneOrConstruct, options);
        case "webm": return record(sceneOrConstruct, options);
        case "apng": return recordApng(sceneOrConstruct, options);
        case "zip": return recordZip(sceneOrConstruct, options);
        default: throw new Error(`recordVideo(): unknown format '${format}' (expected 'webm' | 'gif' | 'mp4' | 'apng' | 'zip')`);
    }
}
// Shared browser-download helper (used by downloadGif / downloadMp4).
function triggerDownload(blob, filename) {
    if (typeof document === "undefined") {
        throw new Error("download helpers are browser-only (no document available)");
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
//# sourceMappingURL=browser.js.map