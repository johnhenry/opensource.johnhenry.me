import { loadVectorFont, loadVectorFontSync, resolveFontPath } from "./renderer/fonts-node.ts";
import type { KeepFrames, SceneRecording } from "./scene/seek.ts";
export * from "./index.ts";
export { loadVectorFont, loadVectorFontSync, resolveFontPath };
export { MathTexDvisvgm, mathTexDvisvgm, mathTexDvisvgmOrFallback, texToSVGViaDvisvgm, detectDvisvgmToolchain } from "./mobject/mathtex_dvisvgm.ts";
export { config, resolveConfig, loadConfigFile, QUALITY_PRESETS } from "./_config.ts";
export { renderParallel, renderSegmentRange } from "./node-parallel.ts";
export { discoverSegments, partitionSegments } from "./scene/render_frame.ts";
export type { SegmentRecord } from "./scene/render_frame.ts";
export { renderGL } from "./node-gl.ts";
export type { RenderGLOptions } from "./node-gl.ts";
export { probeCDP, connectCDP } from "./renderer/cdp.ts";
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
    watermark?: import("./core/watermark.ts").WatermarkConfig;
    /** Backend for formats that have a choice. "ffmpeg" (default) = today's behaviour.
     *  "js" = first-party ffmpeg-free encoders (src/encoders): gif (gifenc), apng, zip.
     *  "js" + mp4/webm/mov throws. "apng"/"zip" are always JS-encoded. */
    encoder?: "ffmpeg" | "js";
    /** Also write the run's timeline JSON (validated against the bundled
     *  timeline schema). `true` writes `<output>.timeline.json`; a string is
     *  the path. Default off: renders are unchanged. */
    timeline?: boolean | string;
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
export declare function render(sceneOrConstruct: any, options?: RenderOptions): Promise<any>;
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
export declare function loadPlugins(config?: string | {
    plugins?: any[];
}): Promise<import("./index.ts").Registry>;
//# sourceMappingURL=node.d.ts.map