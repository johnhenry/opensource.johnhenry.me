import { Mobject } from "../Mobject.ts";
import type { MobjectConfig } from "../Mobject.ts";
import { VGroup } from "../VMobject.ts";
import { Color } from "../../core/color.ts";
import type { ColorLike } from "../../core/types.ts";
import type { CopyOptions } from "../Mobject.ts";
/** Configuration accepted by the raster Text mobject. */
export interface TextConfig extends MobjectConfig {
    fontSize?: number;
    font?: any;
    /** `Text` only: warn once when `font` is a name that was not given to `registerFont`. Default false. */
    warnMissingFont?: boolean;
    weight?: string;
    slant?: string;
    align?: string;
    fillColor?: ColorLike;
    fillOpacity?: number;
    strokeColor?: ColorLike;
    strokeWidth?: number;
    strokeOpacity?: number;
    lineSpacing?: number;
    /**
     * Wrap width in world units. When set, long lines are greedily word-wrapped
     * to fit (a single word wider than `width` still gets its own unbroken
     * line -- no hyphenation). Explicit `\n`s in `text` are preserved as hard
     * paragraph breaks and each paragraph is wrapped independently. Wrapping
     * normalizes runs of spaces within a paragraph to single spaces; this is a
     * simple greedy wrap (matching common practice elsewhere, e.g. Satori),
     * not full Unicode line-breaking (UAX#14) -- CJK/no-space scripts and
     * hyphenation are out of scope.
     */
    width?: number;
    /**
     * Suppress GSUB ligature substitution (liga/clig/calt). Only has an effect
     * when the optional HarfBuzz shaping backend is active
     * (`setTextShapingBackend("harfbuzz")`, see text_shaping.ts) -- the
     * default "opentype" backend never performs GSUB substitution at all, so
     * this flag is a no-op there (there's nothing to disable).
     */
    disableLigatures?: boolean;
    t2c?: Record<string, ColorLike>;
    t2w?: Record<string, string>;
    t2s?: Record<string, string>;
    t2g?: Record<string, ColorLike[]>;
    /** Font for each occurrence of a substring: a name given to `registerFont`, or a parsed font. Vector text only. */
    t2f?: Record<string, any>;
    gradient?: ColorLike[];
    point?: number[];
    at?: number[];
}
export declare const CHAR_ASPECT = 0.55;
/**
 * manim parity helper: convert a manim `font_size` (points; manim's default
 * Text size is 48) to ecmanim world units (default Text fontSize 0.7). So
 * `fontSizePt(48) === 0.7`, and a port of `Text("hi", font_size=96)` is
 * `new Text("hi", { fontSize: fontSizePt(96) })`.
 */
export declare function fontSizePt(points: number): number;
/**
 * Estimate a text block's rendered width/height without constructing a
 * mobject — the same formula `RasterText`/`Text` use internally to size
 * themselves before real glyph layout is available. A fast approximation,
 * not a guarantee: for anything close to a layout boundary, prefer measuring
 * a real, constructed mobject's `.getWidth()`/`.getHeight()` instead.
 *
 * Node caveat: `Text`/`getWidth()` only use this raster estimate until a
 * vector font has been loaded in the process (which `render()` does
 * automatically before running your scene's `construct()`). If you measure
 * a `Text` mobject constructed *outside* of `construct()` — e.g. in a
 * layout-planning step that runs before `render()` — call `loadVectorFont()`
 * (from `ecmanim/node`) once first, or the measurement can disagree with
 * what the same string renders as by ~10% (see issue #14).
 */
export declare function estimateTextSize(text: string, fontSize: number, opts?: {
    lineHeight?: number;
    width?: number;
}): {
    width: number;
    height: number;
};
export declare class RasterText extends Mobject {
    _isText: boolean;
    text: string;
    fontSize: number;
    font: string;
    weight: string;
    slant: string;
    align: string;
    fillColor: Color;
    fillOpacity: number;
    strokeOpacity: number;
    revealFraction: number;
    numLines: number;
    constructor(text?: string, config?: TextConfig);
    _buildBox(): void;
    setColor(color: ColorLike): this;
    setOpacity(o: number): this;
    currentFontHeight(): number;
    interpolate(start: any, target: any, alpha: number): this;
    copy(options?: CopyOptions): this;
}
export declare class Text extends VGroup {
    text: string;
    /** Backing value of {@link Text.fontSize}. */
    private _fontSizeValue;
    fontFamily: string;
    weight: string;
    slant: string;
    align: string;
    lineSpacing: number;
    /** See {@link TextConfig.disableLigatures}. */
    disableLigatures: boolean;
    /** Vector mode only: first-line baseline Y relative to the mobject center
     *  AT CONSTRUCTION (world units; not maintained through later scaling).
     *  Lets token-row layouts align mixed-height tokens on a real baseline. */
    baselineOffset?: number;
    /** Font object the glyphs were built from (vector mode), kept so
     *  `measureText()` can read ascent/descent/cap height later. */
    _font?: any;
    /** Wrap width requested at construction, if any (measurement invalidation). */
    _wrapWidth?: number;
    /** Construction-time layout record used by `measureText()` (vector mode),
     *  finalized at the end of the constructor (after per-substring styling and
     *  placement). `box` is the glyph bounding box then, `origin` the pen origin
     *  (line start on the first baseline) in the mobject's coordinates, `probe`
     *  first/last glyph points to detect later rotation or edits. */
    _layoutRecord?: {
        advances?: number[];
        box: {
            min: number[];
            max: number[];
        };
        origin: number[];
        probe: number[][];
        lineHeight: number;
        scaleToWorld: number;
    };
    /** Shaping backend that actually built the glyphs (vector mode). */
    _shapingBackend?: "opentype" | "harfbuzz";
    chars: VGroup;
    _charSource: number[];
    _plainText: string;
    _isText?: boolean;
    fillColor: Color;
    fillOpacity: number;
    strokeOpacity: number;
    revealFraction?: number;
    numLines?: number;
    private _rasterFontSize?;
    private _rasterFont?;
    /**
     * Size of one line, in scene units (the `fontSize` option; default 0.7,
     * which is `fontSizePt(48)`). Assigning a new size scales the built text
     * about its centre by `new / old`, so `text.fontSize = fontSizePt(96)`
     * doubles a default-size text. The value is the size last given (by the
     * constructor or an assignment): `scale()` does not change it. A size that
     * is not a positive finite number throws a `RangeError`.
     */
    get fontSize(): number;
    set fontSize(size: number);
    /** The font names that `font` can take: those given to `registerFont`. Fonts of the system are not listed. */
    static fontList(): string[];
    /** The string this text was built from (manim's `text` / `get_text()`). */
    getText(): string;
    constructor(text?: string, config?: TextConfig);
    /** Move the layout record onto the geometry as constructed (see `_layoutRecord`). */
    private _finalizeLayoutRecord;
    private _buildAsRaster;
    private _buildRasterBox;
    get font(): string;
    set font(v: string);
    currentFontHeight(): number;
    /** The runs of the markup, moved to where wrapping left their text, and those of `t2f`. */
    private _runsOf;
    /** Colour, weight and slant of the runs, on the glyphs. An inner run comes after the one around it. */
    private _applyRuns;
    /** The lines of `<u>` and `<s>`, as mobjects after the glyphs. They are not in `chars`. */
    private _drawTextLines;
    /** The parts of a line of text that are laid out alike, from left to right. */
    private _piecesOf;
    private _buildGlyphs;
    private _matchRanges;
    private _glyphsForRange;
    getPartsByText(substr: string): VGroup[];
    getPartByText(substr: string): VGroup;
    private _originalToPlainIndex;
    /**
     * Group `this.chars` into per-word VGroups, splitting on runs of
     * whitespace (including "\n") in the original source text -- a "word" is
     * a maximal run of non-whitespace characters. Whitespace itself produces
     * no word group (runs collapse; multiple spaces between words still
     * yield exactly one boundary). Returned VGroups are NEW wrapper objects
     * whose submobjects are the SAME `chars`/glyph mobject instances (shared
     * identity), so animating a word doesn't disturb `this.chars`' own
     * structure but stays visually consistent with it.
     */
    words(): VGroup[];
    /**
     * Group `this.chars` into per-line VGroups, splitting on "\n" in the
     * original source text. Unlike `words()`, whitespace WITHIN a line
     * (including its invisible space glyphs) is kept. A single line with no
     * newlines returns one VGroup containing everything. Same
     * identity-sharing behavior as `words()`.
     */
    lines(): VGroup[];
    setColorByT2c(t2c?: Record<string, ColorLike>): this;
    /**
     * Colour every occurrence of `substr` after construction (ManimGL's
     * `set_color_by_text`): the post-construction form of the `t2c` option.
     * A substring that does not occur changes nothing. Vector text only: a
     * `Text` built without a font has no glyphs to colour.
     */
    setColorByText(substr: string, color: ColorLike): this;
    /** `setColorByText` for each entry of a `{ substring: colour }` map, in order (ManimGL's `set_color_by_text_to_color_map`). */
    setColorByTextToColorMap(map: Record<string, ColorLike>): this;
    setColorByT2g(t2g?: Record<string, ColorLike[]>): this;
    private _applyT2w;
    private _embolden;
    private _applyT2s;
    setColorByGradientText(colors: ColorLike[]): this;
    private _gradientAcross;
    setColor(color: ColorLike): this;
    copy(options?: CopyOptions): this;
}
/** What one pair of tags, or one entry of `t2f`, does to the characters [start, end), counted without line breaks. */
interface TextRun {
    start: number;
    end: number;
    bold?: boolean;
    italic?: boolean;
    color?: string;
    gradient?: [string, string];
    /** A name given to `registerFont`, or a parsed font. */
    font?: any;
    /** Times the size around it, a size of its own in points, or times that of the whole text (a name such as "large"). */
    size?: {
        times: number;
    } | {
        points: number;
    } | {
        named: number;
    };
    /** How far the text is moved up, in ems of the text around it. */
    rise?: number;
    underline?: boolean;
    strike?: boolean;
}
export declare class MarkupText extends Text {
    /**
     * Text with tags, as Manim CE's `MarkupText`: `<b>`, `<i>`, `<u>`, `<s>`, `<sub>`, `<sup>`, `<big>`, `<small>`,
     * `<tt>`, `<color col="...">`, `<gradient from="..." to="...">` and `<span foreground="..." font_size="...">`.
     * Write `&lt;` for `<` and `&amp;` for `&`. The maps of `config`, such as `t2c`, come on top of the tags.
     */
    constructor(markup?: string, config?: TextConfig);
    /** The text without its tags, and what each pair of tags does. In the order in which they open: the inner one counts. */
    static _parse(markup: string): {
        plain: string;
        runs: TextRun[];
    };
}
export {};
//# sourceMappingURL=Text.d.ts.map