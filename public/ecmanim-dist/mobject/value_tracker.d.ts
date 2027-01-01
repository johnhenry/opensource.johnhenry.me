import { Mobject } from "./Mobject.ts";
import { RasterText } from "./text/Text.ts";
import { VectorDecimalNumber } from "./vector_value_tracker.ts";
/** Config accepted by DecimalNumber/Integer (extends Text's config loosely). */
export interface DecimalNumberConfig {
    numDecimalPlaces?: number;
    unit?: string;
    includeSign?: boolean;
    groupWithCommas?: boolean;
    showEllipsis?: boolean;
    edgeToFix?: number[];
    point?: number[];
    at?: number[];
    [key: string]: any;
}
export declare class ValueTracker extends Mobject {
    constructor(value?: number);
    /** @internal There is nothing to draw: `play()` does not add it to the scene. */
    get _holdsOnlyAValue(): boolean;
    getValue(): number;
    setValue(v: number): this;
    increment(dv: number): this;
    /** manim parity alias (increment_value). */
    incrementValue(dv: number): this;
    interpolate(start: ValueTracker, target: ValueTracker, alpha: number): this;
}
/**
 * A live number drawn as canvas text: one mobject, with no outline per digit,
 * so it is the cheap choice for scenes with many changing numbers, and the one
 * that honours `weight`, `slant` and the name of a system font.
 * {@link DecimalNumber} draws glyph outlines instead.
 */
export declare class RasterDecimalNumber extends RasterText {
    numDecimalPlaces: number;
    unit: string;
    includeSign: boolean;
    groupWithCommas: boolean;
    showEllipsis: boolean;
    edgeToFix: number[];
    value: number;
    constructor(value?: number, config?: DecimalNumberConfig);
    _format(value: number): string;
    getValue(): number;
    /** The number as displayed, sign, commas and unit included (ManimGL's `get_tex()`). */
    getTex(): string;
    incrementValue(delta?: number): this;
    setValue(value: number): this;
}
/**
 * A live number, drawn as glyph outlines: one submobject per character, sharp
 * at any size, exported to SVG as paths, and drawn stroke by stroke by `Write`.
 * It is a {@link VectorDecimalNumber} that is centred where it is created and
 * that, when the value changes, keeps its digits' colours and opacities and
 * stays on its baseline. As with canvas text, `setValue()` lays the number out
 * at `fontSize` again, so an earlier `scale()` or `rotate()` is dropped; assign
 * `fontSize` to resize it for good. The digits have the size of canvas text, 5/7
 * of that of `Text` and `VectorDecimalNumber` at the same `fontSize`; in Manim CE
 * numbers are smaller than `Text` too, by about as much.
 *
 * Without a vector font (a page before `setDefaultFont()`) it is canvas text,
 * as `Text` is. Use {@link RasterDecimalNumber} to ask for canvas text.
 */
export declare class DecimalNumber extends VectorDecimalNumber {
    /** The number as displayed. */
    text: string;
    /** Set while there is no vector font: the renderers draw `text` themselves. */
    _isText?: boolean;
    revealFraction?: number;
    numLines?: number;
    font?: string;
    weight?: string;
    slant?: string;
    align?: string;
    /** The outlines' box as laid out at the origin, baseline at y = 0. */
    private _outline;
    /** Counts layouts, so that an animation can tell whether it made one itself. */
    _layouts: number;
    constructor(value?: number, config?: DecimalNumberConfig);
    /** @internal */
    protected get _emPerFontSize(): number;
    private _digits;
    protected _layout(text: string): void;
    private _layoutRaster;
    /** Canvas text only: the font height after any scaling, for the renderers. */
    currentFontHeight(): number;
    setValue(value: number): this;
    /** @internal Lay out `text` where the number is: `edgeToFix` pinned across, the baseline kept. */
    _show(text: string, keepScale: boolean): void;
    interpolate(start: any, target: any, alpha: number): this;
    /** @internal Scene cache key: digits can change without moving much. */
    _fingerprintExtra(): string;
}
/** {@link RasterDecimalNumber} without decimals: values are rounded. */
export declare class RasterInteger extends RasterDecimalNumber {
    constructor(value?: number, config?: DecimalNumberConfig);
    setValue(value: number): this;
}
/** {@link DecimalNumber} without decimals: values are rounded. */
export declare class Integer extends DecimalNumber {
    constructor(value?: number, config?: DecimalNumberConfig);
    setValue(value: number): this;
}
export declare function alwaysRedraw(fn: () => Mobject): Mobject;
//# sourceMappingURL=value_tracker.d.ts.map