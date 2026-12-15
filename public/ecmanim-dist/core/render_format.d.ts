/** Which encoder backs the file formats that can use either. */
export type EncoderKind = "ffmpeg" | "js";
/** Default format ("mp4") and the "png" -> "png-sequence" alias. */
export declare function normalizeFormat(format?: string): string;
/** Container extension used for cached partial-movie files. */
export declare function partialExtension(format: string): "webm" | "mov" | "mp4";
/** True when frames go through src/encoders instead of ffmpeg. */
export declare function isJsEncoderFormat(format: string, encoder?: EncoderKind): boolean;
export interface ResolveFormatInput {
    format?: string;
    output?: string;
    transparent?: boolean;
    encoder?: EncoderKind;
}
/**
 * Resolve the effective { format, output }. transparent mp4 has no clean path,
 * so it falls back to a .mov/prores4444 container (manim's behaviour).
 */
export declare function resolveOutputFormat(input: ResolveFormatInput): {
    format: string;
    output: string;
};
//# sourceMappingURL=render_format.d.ts.map