// Node backend: render a Scene to an MP4 (or frames) using @napi-rs/canvas and
// ffmpeg. This is the "runs everywhere manim runs" path.
var __rewriteRelativeImportExtension = (this && this.__rewriteRelativeImportExtension) || function (path, preserveJsx) {
    if (typeof path === "string" && /^\.\.?\//.test(path)) {
        return path.replace(/\.(tsx)$|((?:\.d)?)((?:\.[^./]+?)?)\.([cm]?)ts$/i, function (m, tsx, d, ext, cm) {
            return tsx ? preserveJsx ? ".jsx" : ".js" : d && (!ext || !cm) ? m : (d + ext + "." + cm.toLowerCase() + "js");
        });
    }
    return path;
};
/// <reference types="node" />
import { mkdirSync, writeFileSync, existsSync, rmSync, readdirSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { Camera, CanvasRenderer } from "./renderer/CanvasRenderer.js";
import { autoRegisterFonts, loadVectorFont, loadVectorFontSync, fontOptionCacheSalt, registeredFontsCacheSalt, resolveFontPath } from "./renderer/fonts-node.js";
import { registerNodeFontAutoLoader } from "./mobject/vectorized_text.js";
import { computeRenderConfigHash, computeParamsHash } from "./scene/Scene.js";
import { makeScene, runConstruct } from "./scene/orchestrate.js";
import { adoptSceneCamera, fillFromConfig, resolveRenderSettings } from "./core/render_settings.js";
import { frameEncoding, resolveOutputFormat, isJsEncoderFormat } from "./core/render_format.js";
import { config as manimConfig, renderConfig } from "./_config.js";
import { createFfmpegEncoder, giveName, joinPartials, tempPathFor } from "./renderer/ffmpeg.js";
import { stayAwake } from "./renderer/stay_awake.js";
import { addSoundAndSections } from "./renderer/finish_video.js";
import { createRgbaFrameHandler, createPartialEncoder } from "./renderer/raw_frames.js";
import { packageVersion, prunePartialCache, resolveMaxFilesCached, partialNames } from "./renderer/partial_cache.js";
import "./scene/known_classes.js";
import { backgroundAlpha } from "./core/background.js";
import { resolveEncoderSettings, encoderCacheSalt } from "./core/encoder_settings.js";
import { contactSheets, contactSheetLayout, storyboardCaption, loadContactSheetCanvas } from "./measure/contact_sheet.js";
import { problemsAtFrame, storyboardFrames } from "./measure/motion.js";
import { compareProblems, comparedProblemsAtFrame, storyboardPairs } from "./measure/before_after.js";
import { isThreeDCamera, visibleFrame } from "./measure/spaces.js";
import { codeFromFile, codeFromUrl } from "./mobject/text/code_file.js";
import { logMessage } from "./core/log.js";
import { withLogFile } from "./renderer/log_file.js";
import { showProgress } from "./renderer/progress_bar.js";
// Once ecmanim/node has been imported, Text/VText/VectorDecimalNumber lazily
// auto-resolve a default system font the first time none is registered yet
// (issue #16) -- so a caller who measures/constructs Text ahead of a
// render() call no longer needs to remember an explicit loadVectorFont()
// call to avoid the raster/CHAR_ASPECT estimate fallback. Registration
// itself is free; the actual fc-match/directory-scan cost is only paid
// lazily, on that first real lookup.
registerNodeFontAutoLoader(() => loadVectorFontSync());
export * from "./index.js";
// Force-load (and register as the library default) a specific system vector
// font ahead of time -- e.g. to pick a non-default `pattern`, or to pay the
// fc-match/scan cost eagerly instead of at the first Text construction.
// Text/VText already auto-load a default font lazily on first use (above),
// so this is no longer required just to avoid the raster/estimate fallback.
export { loadVectorFont, loadVectorFontSync, resolveFontPath };
// registerFont / registerFontSync (#137): these Node versions replace the
// vector-only ones from the root barrel. They also accept a file path and
// register the family with the canvas, so raster text uses the same font.
export { registerFont, registerFontSync } from "./renderer/fonts-node.js";
export { MathTexDvisvgm, mathTexDvisvgm, mathTexDvisvgmOrFallback, mathTex, texToSVGViaDvisvgm, detectDvisvgmToolchain } from "./mobject/mathtex_dvisvgm.js";
export { config, resolveConfig, loadConfigFile, withConfig, QUALITY_PRESETS } from "./_config.js";
export { prunePartialCache } from "./renderer/partial_cache.js";
// Parallel segment rendering (worker_threads over the partial-movie cache).
export { renderParallel, renderSegmentRange } from "./node-parallel.js";
export { discoverSegments, partitionSegments } from "./scene/render_frame.js";
// Opt-in headless GPU/WebGL rendering (drives the Three.js backend inside a
// CDP-accessible Chrome; see docs/renderers.md).
export { renderGL } from "./node-gl.js";
export { probeCDP, connectCDP } from "./renderer/cdp.js";
// Inspection storyboards (#173): contact sheets of frames, drawn with @napi-rs/canvas.
export { contactSheets, contactSheetLayout, storyboardCaption } from "./measure/contact_sheet.js";
// VideoMobject (Node): ffmpeg-backed frame extraction + decode cache.
export { loadVideo } from "./video-node.js";
export { loadMedia, hashFile } from "./media-node.js";
export { probeVideo, extractFrames } from "./renderer/ffmpeg.js";
// Watermark overlay (Phase 5) — also applied automatically via the `watermark` render option.
export { applyWatermark } from "./core/watermark.js";
// Voiceover / TTS-synced narration (Phase 3).
export { voiceover, parseBookmarks, VoiceoverTracker } from "./voiceover/voiceover.js";
export { registerTTSProvider, getTTSProvider, listTTSProviders, resolveTTSProvider, audioDurationSeconds, silentProvider, systemProvider, openaiProvider, elevenLabsProvider, } from "./voiceover/providers.js";
export { readTimingSidecar, writeTimingSidecar, timingSidecarPath, wordsFromCharacterTimings } from "./voiceover/providers.js";
// @napi-rs/canvas is dynamically imported and may lack precise types here; treat
// its surface as `any`.
async function loadCanvas() {
    try {
        return await import("@napi-rs/canvas");
    }
    catch (e) {
        throw new Error("@napi-rs/canvas is required for Node rendering. Install it with:\n" +
            "  npm install @napi-rs/canvas\n" +
            "(prebuilt binaries, no system Cairo needed).\nOriginal error: " + e.message);
    }
}
// Draw a snapshot with the renderer render() would use: point the renderer at
// the snapshot's frozen camera, then draw its frozen mobjects.
function drawSnapshot(renderer, snap) {
    if (snap.camera)
        renderer.camera = snap.camera;
    renderer.renderScene(snap.mobjects);
}
/**
 * Seek to any time: run the scene's construct() once with no drawing, then
 * render any frame on demand, in any order, without replaying the scene.
 * A seeked frame is byte-identical to the same frame of a render() of the
 * same scene and options (same resolution, fps, camera, background).
 *
 * ```ts
 * const seeker = await createFrameSeeker(MyScene, { quality: "low" });
 * writeFileSync("t2.5.png", await seeker.renderAt(2.5));
 * ```
 *
 * Time is the scene clock (the time play()/wait() advance and that
 * timeline.json keys use): frame i shows `recording.frameTimes[i]`, which is
 * (i + 1) / fps for a plain scene. Keeps a deep copy of every frame by
 * default; pass `keep` to bound memory on long scenes.
 */
export async function createFrameSeeker(sceneOrConstruct, options = {}) {
    const prep = await prepareRender(sceneOrConstruct, { ...options, verbose: false }, true);
    const { recordScene } = await import("./scene/seek.js");
    const recording = await recordScene(sceneOrConstruct, {
        keep: options.keep ?? "all",
        params: prep.resolvedParams,
        sceneFactory: () => prep.scene,
    });
    const { renderer, canvas, ctx, pixelWidth, pixelHeight, fps } = prep;
    const snapAt = (frame) => {
        if (!(frame >= 0 && frame < recording.frameCount)) {
            throw new RangeError(`createFrameSeeker: frame ${frame} is out of range [0, ${recording.frameCount - 1}]`);
        }
        const snap = recording.snapshot(frame);
        if (!snap)
            throw new Error(`createFrameSeeker: frame ${frame} was not kept (see the keep option)`);
        return snap;
    };
    return {
        fps, pixelWidth, pixelHeight, recording,
        get frameCount() { return recording.frameCount; },
        get duration() { return recording.duration; },
        frameIndexAt: (t) => recording.frameIndexAt(t),
        async renderFrame(frame) {
            drawSnapshot(renderer, snapAt(frame));
            return canvas.toBuffer("image/png");
        },
        async renderAt(t) {
            drawSnapshot(renderer, snapAt(recording.frameIndexAt(t)));
            return canvas.toBuffer("image/png");
        },
        async renderFrameRGBA(frame) {
            drawSnapshot(renderer, snapAt(frame));
            return ctx.getImageData(0, 0, pixelWidth, pixelHeight).data;
        },
    };
}
/**
 * Render the single frame showing scene time `t` to a PNG, running construct()
 * only up to that frame and drawing nothing else. Returns the PNG buffer, the
 * frame index and its exact clock time; writes `options.output` when given.
 * Byte-identical to that frame of a render() with the same options.
 */
export async function renderFrameAt(sceneOrConstruct, t, options = {}) {
    const { snapshotSceneAt } = await import("./scene/seek.js");
    let prep = null;
    const seekOptions = {
        sceneFactory: async () => {
            prep = await prepareRender(sceneOrConstruct, { ...options, verbose: false }, true);
            // construct() receives the schema-resolved params, as in render().
            seekOptions.params = prep.resolvedParams;
            return prep.scene;
        },
    };
    const snap = await snapshotSceneAt(sceneOrConstruct, t, seekOptions);
    const p = prep;
    drawSnapshot(p.renderer, snap);
    const buffer = p.canvas.toBuffer("image/png");
    let output;
    if (options.output) {
        output = resolve(options.output);
        mkdirSync(dirname(output), { recursive: true });
        writeFileSync(output, buffer);
    }
    return { buffer, frame: snap.frame, time: snap.time, output, pixelWidth: p.pixelWidth, pixelHeight: p.pixelHeight, fps: p.fps };
}
/**
 * Draw a storyboard for an inspection report (#173): the frame at the end of
 * every play() and wait() (or at the report's explicit times), tiled six to a
 * sheet, each captioned `#idx t=1.50 file:line`. `report` comes from
 * `inspectMotion()` of the same scene (`@johnhenry/ecmanim/measure`); the
 * scene is run once more, at the report's fps, and only the wanted frames are
 * drawn. A problem the report saw at a frame is boxed in red with its number,
 * its place in `report.problems` from 1; take the report with
 * `allOccurrences: true` to have it boxed on every frame that shows it.
 * Returns PNG bytes; writes nothing.
 *
 * ```ts
 * const report = await inspectMotion(MyScene, { sampling: { mode: "segments" }, allOccurrences: true });
 * const { sheets } = await renderStoryboard(MyScene, report);
 * sheets.forEach((s, i) => writeFileSync(`storyboard-${i + 1}.png`, s.png));
 * ```
 */
export async function renderStoryboard(sceneOrConstruct, report, options = {}) {
    const { sheet = {}, dropIdentical, window, marks = true, ...renderOptions } = options;
    // Fail on a bad layout or a missing canvas before the scene is run.
    contactSheetLayout(0, sheet);
    const canvasModule = sheet.canvasModule ?? await loadContactSheetCanvas();
    const { explicit, frames } = storyboardFrames(report, window);
    const seeker = await storyboardSeeker(sceneOrConstruct, report.fps, frames, renderOptions, sheet);
    const drop = dropIdentical ?? !explicit;
    const entries = [];
    const shown = [];
    const shownEntries = [];
    let previous = null;
    let previousProblems = new Set();
    for (const f of frames) {
        const problems = problemsAtFrame({ problems: report.problems ?? [] }, f.frame);
        const entry = { ...f, caption: storyboardCaption(f), sheet: null, tile: null, problems };
        entries.push(entry);
        if (f.frame >= seeker.frameCount) {
            entry.dropped = "no-such-frame";
            continue;
        }
        const data = await seeker.renderFrameRGBA(f.frame);
        // An equal picture that shows a problem the last one did not is kept: dropping it would hide the problem.
        const nothingNew = !marks || problems.every((p) => previousProblems.has(p.number));
        if (drop && previous && nothingNew && sameBytes(previous, data)) {
            entry.dropped = "identical";
            continue;
        }
        previous = data;
        previousProblems = new Set(problems.map((p) => p.number));
        const boxes = marks ? problemBoxes(problems, seeker.recording.snapshot(f.frame)?.camera, seeker.pixelWidth, seeker.pixelHeight) : [];
        shown.push({ data, width: seeker.pixelWidth, height: seeker.pixelHeight, caption: entry.caption, ...(boxes.length ? { boxes } : {}) });
        shownEntries.push(entry);
    }
    const sheets = await contactSheets(shown, { ...sheet, canvasModule });
    sheets.forEach((s, i) => { for (const tile of s.tiles) {
        shownEntries[tile.frame].sheet = i;
        shownEntries[tile.frame].tile = tile;
    } });
    return { sheets, frames: entries, fps: seeker.fps, pixelWidth: seeker.pixelWidth, pixelHeight: seeker.pixelHeight };
}
/** Run a scene once, keeping only the frames a storyboard shows, at the tile's size unless a size was asked for. */
function storyboardSeeker(scene, fps, frames, renderOptions, sheet) {
    const sized = renderOptions.pixelWidth != null || renderOptions.pixelHeight != null || renderOptions.resolution != null || renderOptions.quality != null;
    return createFrameSeeker(scene, {
        ...renderOptions,
        ...(sized ? {} : { pixelWidth: sheet.tileWidth ?? 960, pixelHeight: sheet.tileHeight ?? 540 }),
        fps,
        keep: frames.map((f) => f.frame),
    });
}
/**
 * Draw two versions of a scene side by side (#173): for every moment of the
 * storyboard, the frame before a change on the left and the one after it on the
 * right, three pairs to a sheet. Each side is a scene and its `inspectMotion()`
 * report, both sampled alike. A problem has one number on both sides, and
 * `problems` says whether it is unresolved, resolved, new or unknown (see
 * `compareProblems`). Takes `renderStoryboard`'s options; `sheet.columns` must
 * be even. Returns PNG bytes; writes nothing.
 *
 * ```ts
 * const opts = { sampling: { mode: "segments" }, allOccurrences: true };
 * const { sheets, problems } = await renderStoryboardComparison(
 *   { scene: Draft, report: await inspectMotion(Draft, opts) },
 *   { scene: Fixed, report: await inspectMotion(Fixed, opts) },
 * );
 * ```
 */
export async function renderStoryboardComparison(before, after, options = {}) {
    const { sheet: given = {}, dropIdentical, window, marks = true, ...renderOptions } = options;
    const sheet = { columns: 2, rows: 3, ...given };
    contactSheetLayout(0, sheet);
    if (sheet.columns % 2)
        throw new RangeError(`renderStoryboardComparison: sheet.columns must be even, to keep each pair in one row (got ${sheet.columns})`);
    const canvasModule = sheet.canvasModule ?? await loadContactSheetCanvas();
    const { explicit, pairs } = storyboardPairs(before.report, after.report, window);
    const problems = compareProblems(before.report, after.report);
    const sides = ["before", "after"];
    const seekers = {};
    for (const side of sides) {
        const subject = side === "before" ? before : after;
        seekers[side] = await storyboardSeeker(subject.scene, subject.report.fps, pairs.flatMap((p) => p[side] ?? []), renderOptions, sheet);
    }
    const drop = dropIdentical ?? !explicit;
    const entries = [];
    const shown = [];
    const shownPairs = [];
    const same = (a, b) => (a && b ? a.width === b.width && sameBytes(a.data, b.data) : a === b);
    let previous = null;
    for (const pair of pairs) {
        const pictures = [];
        const parts = [];
        const tiles = [];
        for (const side of sides) {
            const f = pair[side], seeker = seekers[side];
            if (!f || f.frame >= seeker.frameCount) {
                const named = (f ?? pair[side === "before" ? "after" : "before"]);
                pictures.push(null);
                parts.push(null);
                tiles.push({ data: new Uint8ClampedArray(4), width: 1, height: 1, caption: `${side} ${explicit ? `t=${named.time.toFixed(2)}` : `#${named.index}`}: no such frame` });
                continue;
            }
            const picture = { data: await seeker.renderFrameRGBA(f.frame), width: seeker.pixelWidth, height: seeker.pixelHeight };
            const camera = seeker.recording.snapshot(f.frame)?.camera ?? null;
            const seen = comparedProblemsAtFrame(problems, side, f.frame);
            const boxes = marks ? problemBoxes(seen, camera, picture.width, picture.height) : [];
            const caption = `${side} ${storyboardCaption(f)}`;
            pictures.push(picture);
            parts.push({ ...f, caption, tile: null, problems: seen, camera: camera && cameraView(camera) });
            tiles.push({ ...picture, caption, ...(boxes.length ? { boxes } : {}) });
        }
        const [b, a] = parts;
        const entry = {
            before: b, after: a, sheet: null,
            samePicture: b && a ? same(pictures[0], pictures[1]) : null,
            sameCamera: b?.camera && a?.camera ? sameView(b.camera, a.camera) : null,
            timeShift: b && a ? a.time - b.time : null,
        };
        entries.push(entry);
        const seen = new Set(parts.flatMap((p, i) => (p?.problems ?? []).map((q) => `${sides[i]} ${q.number}`)));
        const nothingNew = !marks || [...seen].every((k) => previous?.seen.has(k));
        if (drop && previous && nothingNew && pictures.every((p, i) => same(p, previous.pictures[i]))) {
            entry.dropped = "identical";
            continue;
        }
        previous = { pictures, seen };
        shown.push(...tiles);
        shownPairs.push(entry);
    }
    const sheets = await contactSheets(shown, { ...sheet, canvasModule });
    sheets.forEach((s, i) => {
        for (const tile of s.tiles) {
            const entry = shownPairs[tile.frame >> 1], part = entry[sides[tile.frame % 2]];
            entry.sheet = i;
            if (part)
                part.tile = tile;
        }
    });
    return { sheets, pairs: entries, problems };
}
function cameraView(camera) {
    const angles = isThreeDCamera(camera) ? { phi: camera.phi ?? 0, theta: camera.theta ?? 0, gamma: camera.gamma ?? 0 } : {};
    // Camera effects (a shake, a kick) move the picture as a pan or roll of the camera would.
    const [dx, dy] = camera.effectOffset ?? [0, 0];
    const center = [camera.frameCenter[0] + dx, camera.frameCenter[1] + dy, camera.frameCenter[2] ?? 0];
    return { center, ...visibleFrame(camera), rotation: (camera.rotation ?? 0) + (camera.effectRoll ?? 0), ...angles };
}
function sameView(a, b) {
    const flat = (v) => [...v.center, v.width, v.height, v.rotation, v.phi ?? 0, v.theta ?? 0, v.gamma ?? 0];
    const x = flat(a), y = flat(b);
    return x.length === y.length && ("phi" in a) === ("phi" in b) && x.every((v, i) => Math.abs(v - y[i]) < 1e-6);
}
// Camera space is centred on the visible frame, y up, in the scene units the camera shows: map it onto the picture.
function problemBoxes(problems, camera, pixelWidth, pixelHeight) {
    if (!camera)
        return [];
    const view = visibleFrame(camera);
    const sx = pixelWidth / view.width, sy = pixelHeight / view.height;
    return problems.flatMap((p) => p.bounds.map((r) => ({
        x: pixelWidth / 2 + r.x * sx, y: pixelHeight / 2 - (r.y + r.height) * sy,
        width: r.width * sx, height: r.height * sy, label: String(p.number),
    })));
}
function sameBytes(a, b) {
    if (a.length !== b.length)
        return false;
    for (let i = 0; i < a.length; i++)
        if (a[i] !== b[i])
            return false;
    return true;
}
// Render a single still frame (by frame index or time in seconds) to a PNG.
//   await renderStill(MyScene, { output: "poster.png", time: 1.5 })
// `time` is the time in the video, at the frame rate a render with these options
// has. At or past the end it is the scene as construct() leaves it.
export async function renderStill(sceneOrConstruct, options = {}) {
    // The frame rate can come from the scene or the config file, so only the render knows which frame `time` is.
    const at = options.frame != null ? { stillFrame: options.frame } : { stillTime: options.time ?? options.stillTime ?? 0 };
    return render(sceneOrConstruct, { ...options, output: options.output ?? "still.png", ...at });
}
// Render a Scene subclass (or a construct function) to a video file.
//   await render(MyScene, { output: "out.mp4", quality: "medium" })
//   await render(async (scene) => { ... }, { output: "out.mp4" })
// Shared setup for render() and the frame seeker: resolve params, size, fps,
// fonts and camera exactly as render() always has, then build the canvas,
// renderer and Scene. Returns the resolved values; writes nothing to disk.
async function prepareRender(sceneOrConstruct, given = {}, picture) {
    const options = fillFromConfig(given, picture);
    const verbose = options.verbose ?? true;
    // Refuse a bad encoderPreset / crf / threads before anything is built.
    const encoderSettings = resolveEncoderSettings(options);
    // Shared with node-parallel.ts.
    const { resolvedParams, pixelWidth, pixelHeight, fps, background, vectorFont } = await resolveRenderSettings(sceneOrConstruct, options);
    const transparent = options.transparent ?? false;
    const saveLastFrame = options.saveLastFrame ?? false;
    const disableCaching = options.disableCaching ?? manimConfig.disable_caching ?? false;
    const saveSections = options.saveSections ?? manimConfig.save_sections ?? false;
    const fromNum = options.fromAnimationNumber ?? null;
    const uptoNum = options.uptoAnimationNumber ?? null;
    // Resolve the output path + effective format. transparent mp4 has no clean
    // path, so fall back to a .mov/prores4444 container (manim's behavior).
    // (shared with node-parallel.ts -- see core/render_format.ts)
    const { format, output } = resolveOutputFormat({
        format: options.format, output: options.output, transparent, encoder: options.encoder,
        picture: saveLastFrame || options.stillFrame != null || options.stillTime != null,
    });
    const { createCanvas, GlobalFonts } = await loadCanvas();
    autoRegisterFonts(GlobalFonts);
    // F5: register the async-asset preloads as delayRender blockers, then await the
    // gate. This unifies font/MathJax warm-up with any user delayRender() calls so
    // render() only proceeds once every registered asset has resolved.
    const { delayRenderUntil, waitForRender } = await import("./core/async_gate.js");
    delayRenderUntil(loadVectorFont(vectorFont ?? "sans-serif").catch(() => null), "font"); // for VText
    // Warm MathJax so MathTex(...) construction is synchronous inside construct().
    delayRenderUntil(import("./mobject/mathtex.js").then((m) => m.initMathTex()).catch(() => null), "mathjax");
    await waitForRender();
    if (options.fonts && GlobalFonts) {
        for (const f of options.fonts)
            GlobalFonts.registerFromPath(f.path, f.name);
    }
    const canvas = createCanvas(pixelWidth, pixelHeight);
    const ctx = canvas.getContext("2d");
    // options.camera may be a ready-made Camera instance (e.g. a ThreeDCamera) or
    // a plain config object.
    const camera = options.camera instanceof Camera
        ? options.camera
        : new Camera({ pixelWidth, pixelHeight, background, ...options.camera });
    camera.pixelWidth = pixelWidth;
    camera.pixelHeight = pixelHeight;
    if (!camera.background)
        camera.background = background;
    // The createCanvas factory enables the effects pipeline's offscreen
    // compositing and cacheStatic() under Node (the renderer can't reach
    // @napi-rs/canvas itself -- it's only available via this file's async import).
    const renderer = new CanvasRenderer(ctx, camera, { createCanvas: (w, h) => createCanvas(w, h) });
    // See Scene.ts's computeRenderConfigHash() doc comment: the partial-segment
    // cache key needs this salt, or a render-config change (background,
    // resolution, 3D camera settings) can silently reuse a stale cached
    // segment from a run with different config.
    // Params-salted: two personalized renders sharing an output directory must
    // never collide on cached partials (see computeParamsHash's doc comment).
    const encoding = frameEncoding(format, backgroundAlpha(camera.background) < 1);
    const cacheConfigHash = computeRenderConfigHash({ pixelWidth, pixelHeight, background, fps, transparent, camera }) +
        (resolvedParams !== undefined ? `-p${computeParamsHash(resolvedParams)}` : "") +
        // Empty for the default preset / CRF, so existing caches still hit; a
        // draft partial never lands in a full-quality render.
        encoderCacheSalt(format, encoderSettings) + encoding.salt +
        // Empty unless registerFont() was used (#137).
        registeredFontsCacheSalt() + fontOptionCacheSalt(options.fonts);
    const scene = makeScene(sceneOrConstruct, { fps, camera, ...(resolvedParams !== undefined ? { params: resolvedParams } : {}) });
    adoptSceneCamera(scene, camera, { pixelWidth, pixelHeight, background }, renderer);
    return { verbose, resolvedParams, pixelWidth, pixelHeight, fps, background, transparent, saveLastFrame, disableCaching, saveSections, fromNum, uptoNum, format, output, createCanvas, canvas, ctx, camera, renderer, cacheConfigHash, encoderSettings, encoding, scene };
}
/**
 * Render a scene to a file. With `options.timeline` set, also records the
 * run's timeline (markers, segments, per-layer keyframe/function tracks),
 * validates it against the bundled timeline JSON Schema, and writes it as
 * JSON (`<output>.timeline.json`, or the path given). The result then carries
 * `timeline` (the path). Without `timeline`, the render is unchanged.
 *
 * With an animation range (`fromAnimationNumber`/`uptoAnimationNumber`) the
 * timeline describes the frames the video holds: segments outside the range
 * are left out, and `firstFrameTime`/`frameCount`/`duration` are those of the
 * emitted frames (times stay scene-clock seconds, so they match a full render).
 *
 * @example
 * await render(MyScene, { output: "out.mp4", timeline: true });
 * // -> out.mp4 + out.timeline.json
 */
export async function render(sceneOrConstruct, given = {}) {
    const options = fillFromConfig(given);
    void renderConfig().verbosity; // a value that is none stops here, not in the middle of the render
    if (options.dryRun ?? renderConfig().dry_run)
        return renderInner(sceneOrConstruct, options); // writes no log file either
    return withLogFile(options.output ?? "media/scene.mp4", () => renderAndTimeline(sceneOrConstruct, options));
}
async function renderAndTimeline(sceneOrConstruct, options) {
    if (!options.timeline)
        return renderInner(sceneOrConstruct, options);
    const { TimelineRecorder } = await import("./timeline/recorder.js");
    // With a range, frames of skipped segments are not in the video, so the
    // timeline leaves them out. (The cached path skips reused segments whose
    // frames ARE in the video, but it is never used with a range.)
    const ranged = options.fromAnimationNumber != null || options.uptoAnimationNumber != null;
    let recorder;
    let size;
    let output = options.output ?? "media/scene.mp4";
    const result = await renderInner(sceneOrConstruct, options, (scene, prep) => {
        recorder = new TimelineRecorder(scene, { omitSkippedFrames: ranged });
        size = { width: prep.pixelWidth, height: prep.pixelHeight };
        output = prep.output;
    });
    if (!recorder)
        return result;
    recorder.detach();
    const timelinePath = await writeTimelineDoc(recorder, size, output, options);
    return { ...result, timeline: timelinePath };
}
// Build, validate and write a recorder's timeline document; returns its path.
async function writeTimelineDoc(recorder, size, output, options) {
    const { assertValidTimeline } = await import("./timeline/validate.js");
    const doc = recorder.build({ generator: { name: "ecmanim", version: packageVersion() }, size });
    assertValidTimeline(doc);
    const outPath = resolve(output);
    const timelinePath = typeof options.timeline === "string"
        ? resolve(options.timeline)
        : outPath.replace(/\.[^./\\]+$/, "") + ".timeline.json";
    mkdirSync(dirname(timelinePath), { recursive: true });
    writeFileSync(timelinePath, JSON.stringify(doc, null, 2) + "\n");
    logMessage("INFO", `✓ Timeline -> ${timelinePath}`, options.verbose !== false);
    return timelinePath;
}
/**
 * Write a scene's timeline JSON without rendering any frames: runs
 * construct() once with drawing switched off, records the timeline exactly
 * as `render(scene, { timeline: true })` would, validates it and writes it to
 * `options.timeline` (a path) or `<output>.timeline.json`. Size and fps come
 * from the same options as render(). renderParallel() uses this to add a
 * timeline to a parallel render.
 *
 * @example
 * const { timeline } = await renderTimeline(MyScene, { output: "out.mp4", quality: "low" });
 * // -> out.timeline.json (no video written)
 */
export async function renderTimeline(sceneOrConstruct, options = {}) {
    const { TimelineRecorder } = await import("./timeline/recorder.js");
    const prep = await prepareRender(sceneOrConstruct, { ...options, verbose: false });
    const { scene } = prep;
    // Every segment is skipped and no frame is drawn; the clock, the animations
    // and the recorder run exactly as in a render.
    scene.frameHandler = async () => { };
    scene.onSegment = () => ({ skip: true });
    const recorder = new TimelineRecorder(scene);
    try {
        await stayAwake(scene, () => runConstruct(sceneOrConstruct, scene, prep.resolvedParams));
    }
    finally {
        recorder.detach();
    }
    const timeline = await writeTimelineDoc(recorder, { width: prep.pixelWidth, height: prep.pixelHeight }, prep.output, { ...options, timeline: options.timeline || true });
    return { timeline, frames: scene.frameCount, fps: prep.fps, pixelWidth: prep.pixelWidth, pixelHeight: prep.pixelHeight };
}
async function renderInner(sceneOrConstruct, options = {}, onPrepared) {
    // max_files_cached (#146): validated up front so a bad value fails before rendering.
    const maxFilesCached = resolveMaxFilesCached(options.maxFilesCached !== undefined ? options.maxFilesCached : manimConfig.max_files_cached);
    const prep = await prepareRender(sceneOrConstruct, options);
    // render() always writes this scene's frames to a file, so a clock rewind
    // (scene.restoreState(), #159) is refused for its whole run.
    prep.scene.writingFrames = true;
    const hideProgress = showProgress(prep.scene);
    try {
        return await renderPrepared(sceneOrConstruct, options, prep, maxFilesCached, onPrepared);
    }
    finally {
        hideProgress();
        prep.scene.writingFrames = false;
    }
}
async function renderPrepared(sceneOrConstruct, options, prep, maxFilesCached, onPrepared) {
    const { verbose, resolvedParams, pixelWidth, pixelHeight, fps, background, transparent, saveLastFrame, disableCaching, saveSections, fromNum, uptoNum, format, output, createCanvas, canvas, ctx, camera, renderer, cacheConfigHash, encoderSettings, encoding, scene } = prep;
    onPrepared?.(scene, { pixelWidth, pixelHeight, fps, output });
    const outPath = resolve(output);
    const dryRun = options.dryRun ?? renderConfig().dry_run;
    if (!dryRun)
        mkdirSync(dirname(outPath), { recursive: true });
    // Range filtering (from/upto animation number). When active we mark segments
    // outside the range as skipped so their frames are not emitted, but time still
    // advances so downstream mobject state is correct.
    if (fromNum != null || uptoNum != null) {
        scene.onSegment = (rec) => {
            const below = fromNum != null && rec.index < fromNum;
            const above = uptoNum != null && rec.index > uptoNum;
            return (below || above) ? { skip: true } : undefined;
        };
    }
    if (dryRun) {
        let frames = 0;
        scene.frameHandler = async (mobjects) => { renderer.renderScene(mobjects); frames++; };
        await stayAwake(scene, () => runConstruct(sceneOrConstruct, scene, resolvedParams));
        if (frames === 0)
            await scene.emitFrame();
        logMessage("INFO", `✓ Drew ${frames} frames @ ${fps}fps, wrote nothing (dry run)`, verbose);
        return { output: outPath, frames, fps, pixelWidth, pixelHeight, sounds: scene.sounds?.length ?? 0, sections: scene.sections, dryRun: true };
    }
    // --- renderStill: capture exactly one frame (by index) as PNG and return. ---
    const still = options.stillFrame ?? (options.stillTime != null ? Math.round(options.stillTime * fps) : null);
    if (still != null) {
        if (typeof still !== "number" || Number.isNaN(still))
            throw new TypeError(`The ${options.stillFrame != null ? "frame" : "time"} of a still must be a number, got ${options.stillFrame ?? options.stillTime}`);
        const target = Math.max(0, Math.floor(still));
        const pngPath = outPath.replace(/\.[^.]+$/, "") + ".png";
        let captured = null;
        scene.frameHandler = async (mobjects, frame) => {
            if (frame === target && captured == null) {
                renderer.renderScene(mobjects);
                captured = canvas.toBuffer("image/png");
            }
        };
        await stayAwake(scene, () => runConstruct(sceneOrConstruct, scene, resolvedParams));
        if (captured == null) {
            renderer.renderScene(scene.mobjects);
            captured = canvas.toBuffer("image/png");
        }
        writeFileSync(pngPath, captured);
        logMessage("INFO", `✓ Saved still frame ${target} -> ${pngPath}`, verbose);
        return { output: pngPath, frame: target, fps, pixelWidth, pixelHeight, sounds: 0, still: true };
    }
    // --- svg: emit resolution-independent vector output. With saveLastFrame a
    //     single .svg; otherwise a numbered .svg sequence. Uses the SVGRenderer
    //     (same camera projection as canvas). See docs/renderers.md. ---
    if (format === "svg") {
        const { SVGRenderer } = await import("./renderer/SVGRenderer.js");
        const svg = new SVGRenderer(camera, { background: transparent && backgroundAlpha(background) === 0 ? null : background });
        if (saveLastFrame) {
            const svgPath = outPath.replace(/\.[^.]+$/, "") + ".svg";
            let last = "";
            scene.frameHandler = async (mobjects) => { last = svg.renderToString(mobjects); };
            await stayAwake(scene, () => runConstruct(sceneOrConstruct, scene, resolvedParams));
            if (!last)
                last = svg.renderToString(scene.mobjects);
            writeFileSync(svgPath, last);
            logMessage("INFO", `✓ Saved SVG -> ${svgPath}`, verbose);
            return { output: svgPath, frames: 1, fps, pixelWidth, pixelHeight, sounds: scene.sounds?.length ?? 0, sections: scene.sections, lastFrame: true };
        }
        // Read here, for a sequence of files only: an mp4 does not need the value of the config.
        const zeroPad = options.zeroPad ?? renderConfig().zero_pad;
        const frameDir = outPath.replace(/\.[^.]+$/, "") + "_svg";
        mkdirSync(frameDir, { recursive: true });
        let frameIndex = 0, emitted = 0;
        scene.frameHandler = async (mobjects) => {
            emitted++;
            writeFileSync(`${frameDir}/frame_${String(frameIndex++).padStart(zeroPad, "0")}.svg`, svg.renderToString(mobjects));
        };
        await stayAwake(scene, () => runConstruct(sceneOrConstruct, scene, resolvedParams));
        logMessage("INFO", `✓ Wrote ${emitted} SVG frames -> ${frameDir}`, verbose);
        return { output: frameDir, frames: emitted, fps, pixelWidth, pixelHeight, sounds: scene.sounds?.length ?? 0, sections: scene.sections };
    }
    // --- saveLastFrame: render everything, keep only the final drawn frame, write
    //     it as a single PNG, and return (no video). ---
    if (saveLastFrame) {
        const pngPath = outPath.replace(/\.[^.]+$/, "") + ".png";
        let lastBuf = null;
        scene.frameHandler = async (mobjects) => {
            renderer.renderScene(mobjects);
            lastBuf = canvas.toBuffer("image/png");
        };
        await stayAwake(scene, () => runConstruct(sceneOrConstruct, scene, resolvedParams));
        if (!lastBuf) {
            renderer.renderScene(scene.mobjects);
            lastBuf = canvas.toBuffer("image/png");
        }
        writeFileSync(pngPath, lastBuf);
        logMessage("INFO", `✓ Saved last frame -> ${pngPath}`, verbose);
        return { output: pngPath, frames: 1, fps, pixelWidth, pixelHeight, sounds: scene.sounds?.length ?? 0, sections: scene.sections, lastFrame: true };
    }
    // --- png-sequence: write numbered PNGs to a directory. ---
    if (format === "png-sequence") {
        const zeroPad = options.zeroPad ?? renderConfig().zero_pad;
        const frameDir = outPath.replace(/\.[^.]+$/, "") + "_frames";
        mkdirSync(frameDir, { recursive: true });
        let frameIndex = 0;
        let emitted = 0;
        scene.frameHandler = async (mobjects) => {
            renderer.renderScene(mobjects);
            emitted++;
            writeFileSync(`${frameDir}/frame_${String(frameIndex++).padStart(zeroPad, "0")}.png`, canvas.toBuffer("image/png"));
        };
        await stayAwake(scene, () => runConstruct(sceneOrConstruct, scene, resolvedParams));
        if (emitted === 0)
            await scene.emitFrame();
        logMessage("INFO", `✓ Rendered ${emitted} frames @ ${fps}fps -> ${frameDir}`, verbose);
        return { output: frameDir, frames: emitted, fps, pixelWidth, pixelHeight, sounds: scene.sounds?.length ?? 0, sections: scene.sections };
    }
    // --- First-party JS encoders (apng | zip | gif with encoder:"js"): frames are
    //     read back as raw RGBA and streamed into src/encoders -- no ffmpeg, no
    //     partial-movie cache. Audio, sections and watermark need ffmpeg and are
    //     not applied on this path. ---
    if (isJsEncoderFormat(format, options.encoder)) {
        if (options.watermark) {
            throw new Error(`render(): watermark needs ffmpeg and is not supported with format "${format}" (JS encoders)`);
        }
        const { createFrameEncoder } = await import("./encoders/index.js");
        const enc = await createFrameEncoder(format, { width: pixelWidth, height: pixelHeight, fps });
        let jsEmitted = 0;
        scene.frameHandler = async (mobjects) => {
            renderer.renderScene(mobjects);
            jsEmitted++;
            enc.addFrame(ctx.getImageData(0, 0, pixelWidth, pixelHeight).data);
        };
        await stayAwake(scene, () => runConstruct(sceneOrConstruct, scene, resolvedParams));
        if (jsEmitted === 0)
            await scene.emitFrame();
        // Atomic write, same pattern as the ffmpeg single-stream path.
        const tmp = tempPathFor(outPath);
        try {
            writeFileSync(tmp, enc.finish());
            await giveName(tmp, outPath);
        }
        catch (err) {
            try {
                rmSync(tmp, { force: true });
            }
            catch { /* never created */ }
            throw err;
        }
        logMessage("INFO", `✓ Rendered ${jsEmitted} frames @ ${fps}fps -> ${outPath} (JS ${format} encoder)`, verbose);
        return { output: outPath, frames: jsEmitted, fps, pixelWidth, pixelHeight, sounds: 0, sections: scene.sections };
    }
    // --- Caching path: render each play()/wait segment to its own partial movie
    //     file keyed by content hash; reuse unchanged partials; concat to final. ---
    const cacheDir = join(dirname(outPath), "partial");
    let emitted = 0;
    let reusedPartials = 0;
    const useCache = !disableCaching && (fromNum == null && uptoNum == null);
    if (useCache) {
        mkdirSync(cacheDir, { recursive: true });
        // Stream emitted frames by segment id. Each play()/wait bumps activeSeg to
        // rec.index; a segment whose partial already exists on disk is skipped.
        // Frames drawn outside a segment (moveCamera(), scene.emitFrame()) have no
        // key: they go to a file of their own after segment activeSeg (-1: before
        // the first one), written anew by every render.
        const segments = createPartialEncoder({ fps, pixelWidth, pixelHeight, format: encoding.partialFormat, transparent, verbose, encoderSettings });
        const segPaths = new Map(); // segId -> partial file
        const loose = new Set();
        let activeSeg = -1;
        // Salt every partial's cache key with cacheConfigHash (see above) so a
        // render-config change can never reuse a segment produced under a
        // different config, even when the animation content hash is identical.
        const names = partialNames(cacheDir, cacheConfigHash, encoding.partialExt, outPath);
        scene.onSegment = (rec) => {
            activeSeg = rec.index;
            const partialPath = names.segment(rec);
            segPaths.set(rec.index, partialPath);
            options.onProgress?.({ segmentsDone: rec.index, segmentsTotal: -1 });
            // A segment that is rendered every time: drop the partial an earlier render left under its key.
            if (rec.uncached)
                rmSync(partialPath, { force: true });
            const reuse = existsSync(partialPath);
            if (reuse)
                reusedPartials++;
            logMessage("DEBUG", `segment ${rec.index} (${rec.kind}): ${reuse ? "from the cache" : "drawn"}, ${partialPath}`);
            return reuse ? { skip: true } : undefined;
        };
        scene.frameHandler = createRgbaFrameHandler(renderer, ctx, pixelWidth, pixelHeight, async (frame) => {
            emitted++;
            if (scene._inSegment)
                return segments.write(activeSeg, segPaths.get(activeSeg), frame);
            const path = names.loose(activeSeg);
            if (!loose.has(activeSeg)) {
                loose.add(activeSeg);
                rmSync(path, { force: true });
            }
            await segments.write(`after${activeSeg}`, path, frame);
        }, undefined, encoding.flatten);
        try {
            await stayAwake(scene, () => runConstruct(sceneOrConstruct, scene, resolvedParams));
            // A fully reused scene already has its frames on disk. Only a scene
            // without any segments or explicit frames needs the still fallback.
            if (emitted === 0 && scene.frameCount === 0)
                await scene.emitFrame();
            await segments.finish();
        }
        catch (err) {
            await segments.abort();
            throw err;
        }
        reusedPartials += segments.reused;
        // Build the concat order: one partial per play()/wait record (in play
        // order), each followed by the frames drawn after it. Reused segments
        // contribute their existing on-disk partial.
        const concatList = names.inOrder(scene.playRecords, (i) => loose.has(i));
        if (concatList.length)
            await joinPartials(concatList, outPath, { partialFormat: encoding.partialFormat, fps, verbose });
        // max_files_cached (#146): off unless set. Never removes this render's own partials.
        if (maxFilesCached !== null) {
            const pruned = prunePartialCache(cacheDir, maxFilesCached, concatList);
            if (pruned.removed.length)
                logMessage("INFO", `Pruned ${pruned.removed.length} cached partial(s) (max_files_cached = ${maxFilesCached})`, verbose);
        }
        await addSoundAndSections(scene, outPath, { format, saveSections, watermark: options.watermark, flattened: encoding.flatten, verbose });
        logMessage("INFO", `✓ Rendered ${emitted} frames @ ${fps}fps -> ${outPath} (${reusedPartials} partial(s) reused)`, verbose);
        return { output: outPath, frames: emitted, fps, pixelWidth, pixelHeight, sounds: scene.sounds?.length ?? 0, sections: scene.sections, reusedPartials, cached: true };
    }
    // --- Single-stream path (caching disabled or range filtering active). ---
    const encoder = createFfmpegEncoder({ fps, pixelWidth, pixelHeight, outPath, format, transparent, verbose, inputFormat: "rgba", encoderSettings });
    scene.frameHandler = createRgbaFrameHandler(renderer, ctx, pixelWidth, pixelHeight, async (frame) => {
        emitted++;
        await encoder.write(frame);
    }, undefined, encoding.flatten);
    try {
        await stayAwake(scene, () => runConstruct(sceneOrConstruct, scene, resolvedParams));
        if (emitted === 0)
            await scene.emitFrame();
        await encoder.finish();
    }
    catch (err) {
        await encoder.abort();
        throw err;
    }
    await addSoundAndSections(scene, outPath, { format, saveSections, watermark: options.watermark, flattened: encoding.flatten, verbose });
    logMessage("INFO", `✓ Rendered ${emitted} frames @ ${fps}fps -> ${outPath}`, verbose);
    return { output: outPath, frames: emitted, fps, pixelWidth, pixelHeight, sounds: scene.sounds?.length ?? 0, sections: scene.sections };
}
/** Delete the partial-movie-file cache directory next to an output path. */
export function flushCache(outputOrDir) {
    const p = resolve(outputOrDir);
    // Accept either an output file (whose sibling `partial/` is cleared) or a dir.
    let dir = p;
    try {
        if (existsSync(p) && !readdirSync(p)) { /* is dir */ }
    }
    catch {
        dir = dirname(p);
    }
    const partial = existsSync(join(p, "partial")) ? join(p, "partial") : join(dirname(p), "partial");
    if (existsSync(partial))
        rmSync(partial, { recursive: true, force: true });
}
// Load a bitmap for ImageMobject (Node: via @napi-rs/canvas).
export async function loadImage(src) {
    const { loadImage: load } = await loadCanvas();
    return load(src);
}
// Convenience: load an image file straight into an ImageMobject.
export async function imageMobject(src, config = {}) {
    const { ImageMobject } = await import("./mobject/image_mobject.js");
    return new ImageMobject(await loadImage(src), config);
}
// manim parity: `ImageMobject(np.uint8([[...]]))` — build a drawable bitmap
// from a raw pixel array (2D grayscale or 3D RGB/RGBA). Returns a canvas
// usable anywhere a loaded image is (e.g. `new ImageMobject(await
// imageFromArray(arr))`).
export async function imageFromArray(array) {
    const { normalizePixelArray } = await import("./core/pixel_array.js");
    const { width, height, data } = normalizePixelArray(array);
    const { createCanvas } = await loadCanvas();
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");
    const imageData = ctx.createImageData(width, height);
    imageData.data.set(data);
    ctx.putImageData(imageData, 0, 0);
    return canvas;
}
// Load an SVG file into an SVGMobject (Node: read from disk).
export async function loadSVG(path, config = {}) {
    const { readFileSync } = await import("node:fs");
    const { SVGMobject } = await import("./mobject/svg_mobject.js");
    return new SVGMobject(readFileSync(resolve(path), "utf8"), config);
}
/**
 * Read a source file into a `Code` (manim's `Code(code_file=...)`). The
 * language comes from the file's extension unless `config.language` names one.
 * An `http:` or `https:` URL is fetched; an error response throws.
 */
export async function loadCode(path, config = {}) {
    if (/^https?:\/\//i.test(String(path)))
        return codeFromUrl(path, config);
    const { readFileSync } = await import("node:fs");
    const { fileURLToPath } = await import("node:url");
    const file = /^file:/i.test(String(path)) ? fileURLToPath(path) : resolve(String(path));
    return codeFromFile(readFileSync(file, "utf8"), file, config);
}
// Node-only plugin loader (the analog of manim.cfg's `[CLI] plugins`). Accepts a
// config object `{ plugins: [...] }` or a path to a manim.config.{js,json} that
// default-exports one. Each entry is a plugin object or a module specifier whose
// default export is the plugin. Registered via the shared registry.
export async function loadPlugins(config = "manim.config.js") {
    const { registry } = await import("./index.js");
    let cfg = config;
    if (typeof config === "string") {
        const { pathToFileURL } = await import("node:url");
        const p = resolve(config);
        if (p.endsWith(".json")) {
            const { readFileSync } = await import("node:fs");
            cfg = JSON.parse(readFileSync(p, "utf8"));
        }
        else {
            const mod = await import(__rewriteRelativeImportExtension(pathToFileURL(p).href));
            cfg = mod.default ?? mod;
        }
    }
    for (const entry of cfg?.plugins ?? []) {
        const plugin = typeof entry === "string" ? (await import(__rewriteRelativeImportExtension(entry))).default : entry;
        if (plugin)
            registry.use(plugin);
    }
    return registry;
}
//# sourceMappingURL=node.js.map