import { loadVectorFont, loadVectorFontSync, resolveFontPath } from "./renderer/fonts-node.ts";
import type { KeepFrames, SceneRecording } from "./scene/seek.ts";
import "./scene/known_classes.ts";
import type { EncoderPreset } from "./core/encoder_settings.ts";
import type { ContactSheet, ContactSheetOptions, ContactSheetTile } from "./measure/contact_sheet.ts";
import type { ComparableReport, ComparedProblem } from "./measure/before_after.ts";
import type { Code, CodeConfig } from "./mobject/text/code.ts";
import type { MotionReport, NumberedProblem, StoryboardFrame } from "./measure/motion.ts";
export * from "./index.ts";
export { loadVectorFont, loadVectorFontSync, resolveFontPath };
export { registerFont, registerFontSync } from "./renderer/fonts-node.ts";
export { MathTexDvisvgm, mathTexDvisvgm, mathTexDvisvgmOrFallback, mathTex, texToSVGViaDvisvgm, detectDvisvgmToolchain } from "./mobject/mathtex_dvisvgm.ts";
export { config, resolveConfig, loadConfigFile, withConfig, QUALITY_PRESETS } from "./_config.ts";
export { prunePartialCache } from "./renderer/partial_cache.ts";
export type { PrunePartialCacheResult } from "./renderer/partial_cache.ts";
export { renderParallel, renderSegmentRange } from "./node-parallel.ts";
export { discoverSegments, partitionSegments } from "./scene/render_frame.ts";
export type { SegmentRecord } from "./scene/render_frame.ts";
export { renderGL } from "./node-gl.ts";
export type { RenderGLOptions } from "./node-gl.ts";
export { probeCDP, connectCDP } from "./renderer/cdp.ts";
export { contactSheets, contactSheetLayout, storyboardCaption } from "./measure/contact_sheet.ts";
export type { ContactSheet, ContactSheetBox, ContactSheetFrame, ContactSheetOptions, ContactSheetPage, ContactSheetTile } from "./measure/contact_sheet.ts";
export { loadVideo } from "./video-node.ts";
export type { LoadVideoOptions } from "./video-node.ts";
export { loadMedia, hashFile } from "./media-node.ts";
export type { LoadMediaOptions } from "./media-node.ts";
export { probeVideo, extractFrames } from "./renderer/ffmpeg.ts";
export type { ProbeResult } from "./renderer/ffmpeg.ts";
export { applyWatermark } from "./core/watermark.ts";
export type { WatermarkConfig, WatermarkPosition } from "./core/watermark.ts";
export { voiceover, parseBookmarks, VoiceoverTracker } from "./voiceover/voiceover.ts";
export type { VoiceoverOptions, Bookmark } from "./voiceover/voiceover.ts";
export { registerTTSProvider, getTTSProvider, listTTSProviders, resolveTTSProvider, audioDurationSeconds, silentProvider, systemProvider, openaiProvider, elevenLabsProvider, } from "./voiceover/providers.ts";
export type { TTSProvider, TTSResult, TTSSynthesizeOptions, WordBoundary } from "./voiceover/providers.ts";
export { readTimingSidecar, writeTimingSidecar, timingSidecarPath, wordsFromCharacterTimings } from "./voiceover/providers.ts";
export type { VoiceTimingSidecar } from "./voiceover/providers.ts";
export interface RenderOptions {
    output?: string;
    quality?: string;
    background?: string;
    format?: string;
    fps?: number;
    pixelWidth?: number;
    pixelHeight?: number;
    resolution?: [number, number];
    camera?: any;
    verbose?: boolean;
    vectorFont?: string;
    fonts?: Array<{
        path: string;
        name: string;
    }>;
    saveLastFrame?: boolean;
    transparent?: boolean;
    fromAnimationNumber?: number | null;
    uptoAnimationNumber?: number | null;
    disableCaching?: boolean;
    /** Cap on the files kept in `<output dir>/partial` (config key
     *  `max_files_cached`). When set, this render deletes the least recently
     *  used partials beyond it after writing the output; its own segments are
     *  never deleted. Unset, `null` or `-1` (the default): no limit. */
    maxFilesCached?: number | null;
    saveSections?: boolean;
    params?: Record<string, any>;
    /** Coarse render progress: fires at each play()/wait segment boundary.
     *  segmentsTotal is -1 on this sequential path (segments are discovered
     *  during construct); renderParallel reports a real total. */
    onProgress?: (p: {
        segmentsDone: number;
        segmentsTotal: number;
    }) => void;
    style?: string;
    aspectRatio?: string;
    stillFrame?: number;
    stillTime?: number;
    watermark?: import("./core/watermark.ts").WatermarkConfig;
    /** Backend for formats that have a choice. "ffmpeg" (default) = today's behaviour.
     *  "js" = first-party ffmpeg-free encoders (src/encoders): gif (gifenc), apng, zip.
     *  "js" + mp4/webm/mov throws. "apng"/"zip" are always JS-encoded. */
    encoder?: "ffmpeg" | "js";
    /** Also write the run's timeline JSON (validated against the bundled
     *  timeline schema). `true` writes `<output>.timeline.json`; a string is
     *  the path. Default off: renders are unchanged. */
    timeline?: boolean | string;
    /** libx264 preset for mp4 output: "ultrafast" ... "veryslow" (default
     *  "medium"). Faster presets encode sooner and write larger files at the
     *  same `crf`. Ignored by webm, mov, gif and the JS encoders. */
    encoderPreset?: EncoderPreset | (string & {});
    /** libx264 constant rate factor for mp4 output, an integer 0-51 (default
     *  18; higher is smaller and lower quality). Ignored by other formats. */
    crf?: number;
    /** ffmpeg `-threads` for the frame encode (integer >= 0; 0 or unset lets
     *  ffmpeg choose). */
    threads?: number;
    /** Fast, low-quality mp4 for previews: `encoderPreset: "ultrafast"` and
     *  `crf: 28`. An explicit `encoderPreset` or `crf` wins. Draft partials are
     *  cached apart from full-quality ones. */
    draft?: boolean;
    /** Draw every frame, to see that the scene works, but write nothing: no
     *  video, no partials, no timeline (config key `dry_run`). `frames` of the
     *  result says how many there would be. Default false. */
    dryRun?: boolean;
    /** Digits of the frame number in `frame_000001.png`, for the formats
     *  "png-sequence" and "svg" (config key `zero_pad`). Default 6. */
    zeroPad?: number;
    [key: string]: any;
}
/** Options for {@link createFrameSeeker} / {@link renderFrameAt}: render()'s options plus which frames to keep. */
export interface FrameSeekerOptions extends RenderOptions {
    /** Frames to keep a snapshot of (default "all"). See recordScene(). */
    keep?: KeepFrames;
}
/** Random-access frame renderer over one recorded pass of a scene. */
export interface FrameSeeker {
    fps: number;
    pixelWidth: number;
    pixelHeight: number;
    /** Number of frames the scene produces. */
    readonly frameCount: number;
    /** Scene duration in seconds (clock time of the last frame). */
    readonly duration: number;
    /** The underlying recording (frame times + snapshots). */
    recording: SceneRecording;
    /** Index of the frame showing scene time t (last frame at or before t, clamped). */
    frameIndexAt(t: number): number;
    /** Draw one frame by index and return it as a PNG buffer. */
    renderFrame(frame: number): Promise<Buffer>;
    /** Draw the frame showing scene time t and return it as a PNG buffer. */
    renderAt(t: number): Promise<Buffer>;
    /** Draw one frame by index and return raw RGBA bytes (pixelWidth*pixelHeight*4). */
    renderFrameRGBA(frame: number): Promise<Uint8ClampedArray>;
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
export declare function createFrameSeeker(sceneOrConstruct: any, options?: FrameSeekerOptions): Promise<FrameSeeker>;
/**
 * Render the single frame showing scene time `t` to a PNG, running construct()
 * only up to that frame and drawing nothing else. Returns the PNG buffer, the
 * frame index and its exact clock time; writes `options.output` when given.
 * Byte-identical to that frame of a render() with the same options.
 */
export declare function renderFrameAt(sceneOrConstruct: any, t: number, options?: RenderOptions): Promise<{
    buffer: Buffer;
    frame: number;
    time: number;
    output?: string;
    pixelWidth: number;
    pixelHeight: number;
    fps: number;
}>;
/** Options for {@link renderStoryboard}: render()'s options plus the sheet layout. */
export interface StoryboardOptions extends RenderOptions {
    /** Layout of each sheet (tile size, grid, caption strip). The tile size is also the default render size. */
    sheet?: ContactSheetOptions;
    /**
     * Drop a frame whose pixels equal those of the frame before it. Default:
     * true for segment-end frames, false when the report sampled explicit times.
     */
    dropIdentical?: boolean;
    /** Only draw the frames whose time is inside this window, ends included (`inspect --from/--to`). Default: all of them. */
    window?: {
        from?: number;
        to?: number;
    };
    /** Box each problem the report saw at a frame, with its number (default true). false: the pictures alone. */
    marks?: boolean;
}
/** One frame of a rendered storyboard. */
export interface StoryboardEntry extends StoryboardFrame {
    /** The caption drawn under it. */
    caption: string;
    /** Which sheet it is on (0-based) and where, or null when it was dropped. */
    sheet: number | null;
    tile: ContactSheetTile | null;
    /** The report's problems at this frame, by number (their place in `report.problems`, from 1). Boxed on the tile unless `marks` is false. */
    problems: NumberedProblem[];
    /** Why it is not on a sheet: its pixels equal the previous frame's and it shows no further problem, or the scene has no such frame. */
    dropped?: "identical" | "no-such-frame";
}
export interface Storyboard {
    /** The sheets, in order, as PNG bytes with their tile layout. */
    sheets: ContactSheet[];
    /** Every frame the report asked for, in order, dropped ones included. */
    frames: StoryboardEntry[];
    fps: number;
    pixelWidth: number;
    pixelHeight: number;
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
export declare function renderStoryboard(sceneOrConstruct: any, report: Pick<MotionReport, "samples" | "sampling" | "segments" | "sceneDuration" | "fps"> & Partial<Pick<MotionReport, "problems">>, options?: StoryboardOptions): Promise<Storyboard>;
/** One of the two scenes of a {@link renderStoryboardComparison}: the scene, and the `inspectMotion()` report of it. */
export interface StoryboardSubject {
    scene: any;
    report: ComparableReport & Pick<MotionReport, "fps">;
}
/** What the camera showed at a frame, to tell a moved object from a moved camera. */
export interface StoryboardCameraView {
    /** Middle of the visible frame, in scene units. */
    center: number[];
    /** Size of the visible frame, in scene units. */
    width: number;
    height: number;
    /** Roll in radians. */
    rotation: number;
    /** 3D cameras only: the viewing angles in radians. */
    phi?: number;
    theta?: number;
    gamma?: number;
}
/** One side of a pair: a frame, how it was captioned and what was seen there. */
export interface StoryboardPairSide extends StoryboardFrame {
    caption: string;
    /** Where it is on the pair's sheet, or null when the pair was dropped. */
    tile: ContactSheetTile | null;
    /** The problems this side's report saw at the frame, by the comparison's numbers. Boxed unless `marks` is false. */
    problems: NumberedProblem[];
    camera: StoryboardCameraView | null;
}
/** Two frames of the same moment, before on the left and after on the right. */
export interface StoryboardPairEntry {
    /** null when the scene has no such frame: its tile is empty and says so. */
    before: StoryboardPairSide | null;
    after: StoryboardPairSide | null;
    /** Which sheet it is on (0-based), or null when it was dropped. */
    sheet: number | null;
    /** Both pictures equal those of the pair before it, and neither shows a further problem. */
    dropped?: "identical";
    /** The two pictures are the same, pixel for pixel (null when a side is missing). */
    samePicture: boolean | null;
    /** The camera showed the same view on both sides (null when a side is missing). */
    sameCamera: boolean | null;
    /** Seconds by which the moment comes later after the change (null when a side is missing). */
    timeShift: number | null;
}
export interface StoryboardComparison {
    sheets: ContactSheet[];
    /** Every pair, in order, dropped ones included. */
    pairs: StoryboardPairEntry[];
    /** What became of each problem. Their numbers are the ones on the boxes, the same on both sides. */
    problems: ComparedProblem[];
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
export declare function renderStoryboardComparison(before: StoryboardSubject, after: StoryboardSubject, options?: StoryboardOptions): Promise<StoryboardComparison>;
export declare function renderStill(sceneOrConstruct: any, options?: RenderOptions & {
    frame?: number;
    time?: number;
}): Promise<any>;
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
export declare function render(sceneOrConstruct: any, given?: RenderOptions): Promise<any>;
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
export declare function renderTimeline(sceneOrConstruct: any, options?: RenderOptions): Promise<{
    timeline: string;
    frames: number;
    fps: number;
    pixelWidth: number;
    pixelHeight: number;
}>;
/** Delete the partial-movie-file cache directory next to an output path. */
export declare function flushCache(outputOrDir: string): void;
export declare function loadImage(src: any): Promise<any>;
export declare function imageMobject(src: any, config?: any): Promise<import("./index.ts").ImageMobject>;
export declare function imageFromArray(array: any): Promise<any>;
export declare function loadSVG(path: string, config?: any): Promise<import("./index.ts").SVGMobject>;
/**
 * Read a source file into a `Code` (manim's `Code(code_file=...)`). The
 * language comes from the file's extension unless `config.language` names one.
 * An `http:` or `https:` URL is fetched; an error response throws.
 */
export declare function loadCode(path: string | URL, config?: CodeConfig): Promise<Code>;
export declare function loadPlugins(config?: string | {
    plugins?: any[];
}): Promise<import("./index.ts").Registry>;
//# sourceMappingURL=node.d.ts.map