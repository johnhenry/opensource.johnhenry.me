/** Which encoder backs the file formats that can use either. */
export type EncoderKind = "ffmpeg" | "js";
/** Default format ("mp4") and the "png" -> "png-sequence" alias. */
export declare function normalizeFormat(format?: string): string;
/** Container extension used for cached partial-movie files. */
export declare function partialExtension(format: string): "webm" | "mov" | "mp4";
/** How the video frames of a render, and the segments in its cache, are encoded. */
export interface FrameEncoding {
    /** The `format` for ffmpegEncodeArgs() of a cached segment. */
    partialFormat: string;
    partialExt: "webm" | "mov" | "mp4";
    /** Partial cache-key suffix. Segments that are encoded differently must not share a key. "" for an opaque mp4, webm or mov. */
    salt: string;
    /** The video cannot hold the alpha of a frame: blend it over the background colour first. */
    flatten: boolean;
}
/**
 * `clear`: the background is not opaque. A gif then stays transparent, so its
 * cached segments are lossless with alpha. h264 (mp4) has no alpha.
 */
export declare function frameEncoding(format: string, clear: boolean): FrameEncoding;
/** True when frames go through src/encoders instead of ffmpeg. */
export declare function isJsEncoderFormat(format: string, encoder?: EncoderKind): boolean;
export interface ResolveFormatInput {
    format?: string;
    output?: string;
    transparent?: boolean;
    encoder?: EncoderKind;
    /** One picture is written, not a video: `output` keeps its name. */
    picture?: boolean;
}
/**
 * Resolve the effective { format, output }. transparent mp4 has no clean path,
 * so it falls back to a .mov/prores4444 container (manim's behaviour). A name
 * for another kind of video gets the extension .mov too, any other name has it added.
 */
export declare function resolveOutputFormat(input: ResolveFormatInput): {
    format: string;
    output: string;
};
//# sourceMappingURL=render_format.d.ts.map