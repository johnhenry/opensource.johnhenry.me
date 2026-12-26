import "./scene/known_classes.ts";
import type { EncoderPreset } from "./core/encoder_settings.ts";
/**
 * Takes every option of render(), see RenderOptions. What the workers cannot
 * share out (a still, the last frame, an animation range, numbered image
 * files, the JS encoders, a ready-made Camera) is rendered without them.
 */
export interface RenderParallelOptions {
    fps?: number;
    quality?: string;
    format?: string;
    /** "js" = first-party apng/zip/gif encoders (rendered sequentially). See RenderOptions.encoder. */
    encoder?: "ffmpeg" | "js";
    outPath?: string;
    output?: string;
    background?: string;
    pixelWidth?: number;
    pixelHeight?: number;
    resolution?: [number, number];
    workers?: number;
    verbose?: boolean;
    /** Draw every segment anew and leave the partial cache alone, as RenderOptions.disableCaching does. */
    disableCaching?: boolean;
    /** Cap on the files kept in `<output dir>/partial`; same contract as
     *  RenderOptions.maxFilesCached. Pruning runs once, in the main thread,
     *  after the concat; workers never delete cache files. */
    maxFilesCached?: number | null;
    /** Keep the alpha channel; mp4 becomes a .mov file. */
    transparent?: boolean;
    /** Also write one video per section and their JSON index, as RenderOptions.saveSections does. */
    saveSections?: boolean;
    /** Burn a text or image watermark into the finished video. */
    watermark?: import("./core/watermark.ts").WatermarkConfig;
    /** Named STYLE_PRESET. */
    style?: string;
    /** Named ASPECT_RATIO_PRESET or "W:H". */
    aspectRatio?: string;
    /** Only the final frame, as a PNG: rendered without workers. */
    saveLastFrame?: boolean;
    camera?: any;
    /** libx264 preset / CRF for mp4 output, ffmpeg `-threads`, and the `draft`
     *  shortcut (ultrafast + crf 28). Same contract as RenderOptions; workers
     *  encode with them and non-default partials are cached apart. */
    encoderPreset?: EncoderPreset | (string & {});
    crf?: number;
    threads?: number;
    draft?: boolean;
    /** Scene params, validated by the scene's static `schema` (same contract
     *  as node.ts render()). Salted into the partial cache key — personalized
     *  renders never collide on cached partials. */
    params?: Record<string, any>;
    /** Progress at worker-completion granularity (segmentsTotal known upfront
     *  from the discovery manifest). */
    onProgress?: (p: {
        segmentsDone: number;
        segmentsTotal: number;
    }) => void;
    /** Also write the run's timeline JSON, as node.ts render()'s `timeline`:
     *  `true` writes `<outPath>.timeline.json`; a string is the path. Recorded
     *  in the main thread by one drawing-free run of construct() (renderTimeline),
     *  so it is the same document a sequential render writes. Default off. */
    timeline?: boolean | string;
    [k: string]: any;
}
export declare function renderSegmentRange(sceneModulePath: string, sceneExportName: string, assignedIndices: number[], options: RenderParallelOptions, 
/** Registered-font cache salt of the main thread; default: this thread's own. */
fontSalt?: string, 
/** An existing directory for this render alone, used instead of the cache (`disableCaching`). */
partialDir?: string, 
/** The longest time, in seconds, that the main thread's run of the scene went without a frame. */
waited?: number): Promise<{
    encoded: number;
    reused: number;
}>;
export declare function renderParallel(sceneModulePath: string, sceneExportName: string, options?: RenderParallelOptions): Promise<RenderParallelResult>;
/** What renderParallel() returns. */
export interface RenderParallelResult {
    outPath: string;
    segments: number;
    /** 1 when it was rendered without workers. */
    workers: number;
    reused: number;
    /** Number of sounds in the scene. */
    sounds: number;
    timeline?: string;
}
//# sourceMappingURL=node-parallel.d.ts.map