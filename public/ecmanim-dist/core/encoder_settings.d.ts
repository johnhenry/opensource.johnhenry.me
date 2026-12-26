/** libx264 presets, fastest to slowest. */
export declare const ENCODER_PRESETS: readonly ["ultrafast", "superfast", "veryfast", "faster", "fast", "medium", "slow", "slower", "veryslow"];
/** A libx264 preset name. */
export type EncoderPreset = (typeof ENCODER_PRESETS)[number];
/** The encoder options a render accepts (all optional). */
export interface EncoderOptions {
    /** libx264 preset for mp4 output (default "medium"). Other formats ignore it. */
    encoderPreset?: EncoderPreset | (string & {});
    /** libx264 constant rate factor for mp4 output, an integer 0-51 (default 18; higher is smaller and worse). Other formats ignore it. */
    crf?: number;
    /** ffmpeg `-threads` for the encode, an integer >= 0 (0 lets ffmpeg choose, which is also what leaving it out does). */
    threads?: number;
    /** Shortcut for a fast, low-quality mp4: `encoderPreset: "ultrafast"` and `crf: 28`. An explicit `encoderPreset` or `crf` wins. */
    draft?: boolean;
}
/** Validated settings: only the values that were asked for. */
export interface EncoderSettings {
    encoderPreset?: EncoderPreset;
    crf?: number;
    threads?: number;
}
/** What ffmpeg.ts passes to libx264 when nothing is set. */
export declare const DEFAULT_ENCODER_PRESET: EncoderPreset;
export declare const DEFAULT_CRF = 18;
/** What `draft: true` stands for. */
export declare const DRAFT_ENCODER_PRESET: EncoderPreset;
export declare const DRAFT_CRF = 28;
/**
 * Validate the encoder options of a render and apply `draft`. Returns `{}`
 * when none is set. Throws a TypeError / RangeError naming the option.
 */
export declare function resolveEncoderSettings(options: EncoderOptions | undefined): EncoderSettings;
/**
 * Suffix for the partial-movie cache key. Empty unless the settings change
 * the encoded stream of this format, so default renders keep their cache and
 * a draft partial is never concatenated into a full-quality render (or the
 * other way round). `threads` is left out: it does not change what is asked
 * of the encoder.
 */
export declare function encoderCacheSalt(format: string, settings: EncoderSettings): string;
/** True for the formats ffmpeg.ts encodes with libx264 (mp4, and anything that is not webm / gif / mov). */
export declare function usesX264(format: string): boolean;
/**
 * CLI flags `--draft`, `--encoder_preset`, `--crf`, `--threads` to render
 * options. Returns `{}` when none is given, so the options handed to render()
 * are what they were before the flags existed. Throws a user-facing Error.
 */
export declare function cliEncoderSettings(args: {
    draft?: unknown;
    encoder_preset?: unknown;
    crf?: unknown;
    threads?: unknown;
}): EncoderOptions;
//# sourceMappingURL=encoder_settings.d.ts.map