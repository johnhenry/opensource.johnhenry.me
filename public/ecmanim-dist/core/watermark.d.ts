export type WatermarkPosition = "top-left" | "top-right" | "bottom-left" | "bottom-right" | "center";
export interface WatermarkConfig {
    /** Watermark text, drawn as it is, except for `%{pts}`, `%{n}`, `%{localtime}`, `%{gmtime}` and `%{pict_type}`, which ffmpeg's drawtext expands. */
    text?: string;
    /** Watermark image path (overlay). Takes precedence over text if both set. */
    image?: string;
    position?: WatermarkPosition;
    opacity?: number;
    fontSize?: number;
    color?: string;
    margin?: number;
}
export declare function ffmpegHasDrawtext(): Promise<boolean>;
/**
 * Apply a watermark to `videoPath` in place (via a temp file + rename).
 * `transparent: true` keeps the alpha channel of a `.mov` or `.webm`; render()
 * sets it when the background is transparent.
 */
export declare function applyWatermark(videoPath: string, config: WatermarkConfig, options?: {
    transparent?: boolean;
}): Promise<void>;
//# sourceMappingURL=watermark.d.ts.map