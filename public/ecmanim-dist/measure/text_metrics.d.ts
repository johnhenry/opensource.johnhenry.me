import { Text, RasterText } from "../mobject/text/Text.ts";
import type { Mobject } from "../mobject/Mobject.ts";
import type { RectResult, Stamp } from "./geometry.ts";
export type MetricQuality = "measured" | "scaled" | "estimated" | "unavailable";
export type ProvisionalReason = 
/** No vector font was available, so size and baselines are a width-formula estimate. */
"no-vector-font"
/** HarfBuzz was requested but the opentype.js backend ran: advances may differ from a HarfBuzz render. */
 | "shaping-backend-differs"
/** The text was scaled by different amounts on x and y. */
 | "non-uniform-scale"
/** Glyph points no longer match the layout recorded at construction (rotated or edited). */
 | "geometry-edited-after-layout"
/** A render-time font fallback cannot be ruled out: the font object has no glyph for some character. */
 | "missing-glyphs"
/** The content has no font baseline / ascent here (TeX outlines): only the outline ink is measured. */
 | "no-typographic-metrics"
/** A glyph outline holds a NaN or infinite point, so it cannot be painted whole: the measured ink may cover more than is drawn (#214). */
 | "non-finite-geometry";
export interface FontReadiness {
    /** `ready`: a vector font shaped this text. `unavailable`: raster fallback is in use. */
    state: "ready" | "unavailable";
    /** Family name read from the font tables, when present. */
    family: string | null;
    /** Stable per-process ID of the font object; changes when the font changes. */
    fontId: number | null;
    /** Shaping backend that was requested and the one that actually ran last. */
    shapingRequested: "opentype" | "harfbuzz";
    shapingActive: "opentype" | "harfbuzz";
    unitsPerEm: number | null;
}
export interface TextLineMetrics {
    index: number;
    text: string;
    /** World y of this line's baseline, or null when only estimated geometry exists. */
    baseline: number | null;
    /** Advance box: pen start to pen end horizontally, descent..ascent vertically. */
    layout: RectResult;
    /** Tight extents of the painted glyph outlines; `ok: false` (`blank-line`, `no-glyph-outlines`) when there are none. */
    ink: RectResult;
    /** Layout width (world units). */
    advance: number | null;
}
export interface TextMetrics {
    version: 1;
    id: string;
    /** Space, units, origin, axis and time these numbers belong to (world, Y-up). */
    stamp: Stamp;
    source: "vector-glyphs" | "raster-estimate" | "paragraph-lines" | "code-tokens" | "math-outlines";
    provisional: boolean;
    provisionalReasons: ProvisionalReason[];
    /** Per-metric exactness: which numbers to trust and which to treat as estimates. */
    quality: {
        layout: MetricQuality;
        baselines: MetricQuality;
        verticalMetrics: MetricQuality;
        capHeight: MetricQuality;
        ink: MetricQuality;
    };
    lineCount: number;
    lines: TextLineMetrics[];
    /** Union of line layout boxes. */
    layout: RectResult;
    /** Union of ink boxes. */
    ink: RectResult;
    /** Font ascent / descent (descent positive), cap and x height, in current world units; null if unavailable. */
    ascent: number | null;
    descent: number | null;
    capHeight: number | null;
    xHeight: number | null;
    /** World height of one em at the current scale (null for TeX outlines, an estimate for raster text). */
    emHeight: number | null;
    /** Distance between consecutive baselines in current world units. */
    lineAdvance: number;
    fontSize: number;
    lineSpacing: number;
    font: FontReadiness;
    /**
     * Invalidation key over everything that changes what a held measurement
     * means: content, font and its identity, size, weight, slant, spacing, wrap
     * width, ligature setting, the shaping backend that BUILT this text (not the
     * global setting: switching the global backend does not change an existing
     * Text), render mode, and the current transform (a move, scale or rotation
     * changes the key, because the measured world rectangles moved). Compare with
     * {@link textMeasurementKey} to learn whether a held measurement is stale.
     * (Tracking is not supported by Text, so it cannot change.)
     */
    key: string;
}
export interface MeasureTextOptions {
    /** Scene time in seconds (recorded in the stamp). */
    time?: number | null;
    frameIndex?: number | null;
    /** Override the stable ID. */
    id?: string;
}
/** What the font layer looks like right now (readiness and shaping), independent of any one Text. */
export declare function getFontReadiness(font?: any): FontReadiness;
/** Everything `measureText` accepts. */
export type MeasurableText = Text | RasterText | Mobject;
/**
 * Invalidation key of a text mobject (Text, MarkupText, RasterText, Paragraph,
 * Code, MathTex): changes whenever a held measurement could stop being true,
 * i.e. content, font identity, size, weight, slant, line spacing, wrap width,
 * ligatures, the shaping backend that built it, vector vs raster mode, and the
 * current transform (moving or scaling the text changes the key).
 */
export declare function textMeasurementKey(text: MeasurableText): string;
/** True when a held measurement no longer matches the text it was taken from. */
export declare function isTextMeasurementStale(metrics: TextMetrics, text: MeasurableText): boolean;
/**
 * Measure a Text, MarkupText, RasterText, Paragraph, Code or MathTex. Pure
 * read: nothing on the mobject changes, and the returned object is deeply
 * frozen.
 */
export declare function measureText(text: MeasurableText, opts?: MeasureTextOptions): TextMetrics;
//# sourceMappingURL=text_metrics.d.ts.map