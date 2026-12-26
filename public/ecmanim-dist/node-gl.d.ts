export interface RenderGLOptions {
    sceneModule: string;
    sceneExport?: string;
    root?: string;
    cdpUrl?: string;
    output?: string;
    format?: string;
    fps?: number;
    quality?: string;
    pixelWidth?: number;
    pixelHeight?: number;
    background?: string;
    camera?: any;
    mode?: string;
    antialias?: boolean;
    /** Shade fills with real GPU lights; same contract as browser-three's `lit`. */
    lit?: boolean;
    postProcessing?: import("./renderer/three_post.ts").PostProcessingConfig;
    verbose?: boolean;
    timeoutMs?: number;
    /**
     * How frames are captured in the page.
     * - `"mediarecorder"` (default): `MediaRecorder` on the canvas, WebM, paced
     *   at wall-clock time, then transcoded for mp4/mov.
     * - `"webcodecs"`: each frame is encoded by a WebCodecs `VideoEncoder` with
     *   its own timestamp, so the file has exactly one frame per scene frame at
     *   exactly `fps`, and the capture is not paced to real time. An mp4 the
     *   browser encoded as H.264 is written as is; otherwise ffmpeg converts it.
     *   `root` must also contain `node_modules/mp4-muxer`.
     */
    capture?: "mediarecorder" | "webcodecs" | (string & {});
}
export interface RenderGLResult {
    output: string;
    format: string;
    bytes: number;
    renderer: "gl";
    /** The capture path used: `"mediarecorder"` or `"webcodecs"`. */
    capture?: string;
    /** `capture: "webcodecs"` only: the codec the browser encoded, e.g. `avc1.640028` or `vp09.00.10.08`. */
    codec?: string;
    /** `capture: "webcodecs"` only: whether ffmpeg re-encoded the capture to reach `format`. */
    transcoded?: boolean;
}
export declare function mimeFor(path: string): string;
export declare function resolveGLDims(opts: RenderGLOptions): {
    pixelWidth: number;
    pixelHeight: number;
    fps: number;
    cdpUrl: string;
    format: string;
    output: string;
    background: string;
};
export declare function transcodeArgs(tmpWebm: string, output: string, format: string, alpha?: boolean): string[] | null;
/** The codec named by a captured Blob's type (`video/mp4; codecs="avc1.640028"`), or null. */
export declare function codecFromMimeType(type: string | null | undefined): string | null;
/**
 * What to do with a `capture: "webcodecs"` MP4 to reach the requested
 * container. Pure.
 *   mp4  + H.264 capture -> write the bytes as they are
 *   mp4  + other codec   -> re-encode to H.264 (what `format: "mp4"` promises)
 *   mov                  -> ProRes 4444, as on the default path
 *   webm + VP9 capture   -> copy the stream into a WebM container
 *   webm + other codec   -> re-encode to VP9
 * Re-encoding keeps every frame and its timestamp.
 */
export declare function webcodecsFinalizePlan(tmpMp4: string, output: string, format: string, codec: string | null): {
    action: "write";
} | {
    action: "ffmpeg";
    args: string[];
    transcoded: boolean;
};
export declare function buildGLHarness(opts: {
    sceneModuleUrl: string;
    sceneExport: string;
    browserThreeUrl: string;
    threeUrl?: string;
    recordOptions: any;
    /** `"webcodecs"` calls recordMp4() and maps `mp4-muxer`; anything else is the MediaRecorder page. */
    capture?: string;
    mp4MuxerUrl?: string;
}): string;
export declare function renderGL(options: RenderGLOptions): Promise<RenderGLResult>;
//# sourceMappingURL=node-gl.d.ts.map