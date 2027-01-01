import { VGroup } from "./VMobject.ts";
import type { Mobject } from "./Mobject.ts";
import type { ColorLike } from "../core/types.ts";
interface DigitStyle {
    fillOpacity?: number;
    strokeWidth?: number;
    strokeOpacity?: number;
}
export interface VectorDecimalNumberConfig {
    numDecimalPlaces?: number;
    unit?: string;
    includeSign?: boolean;
    groupWithCommas?: boolean;
    showEllipsis?: boolean;
    fontSize?: number;
    font?: any;
    color?: ColorLike;
    fillColor?: ColorLike;
    strokeColor?: ColorLike;
    fillOpacity?: number;
    strokeWidth?: number;
    strokeOpacity?: number;
    point?: number[];
    /** Which edge stays pinned as the number's width changes (default LEFT). */
    edgeToFix?: number[];
}
export declare class VectorDecimalNumber extends VGroup {
    value: number;
    numDecimalPlaces: number;
    unit: string;
    includeSign: boolean;
    groupWithCommas: boolean;
    showEllipsis: boolean;
    edgeToFix: number[];
    /** Backing value of {@link VectorDecimalNumber.fontSize}. */
    protected _fontSizeValue: number;
    protected _font: any;
    protected _cfg: VectorDecimalNumberConfig;
    /** What the style methods set since the number was built; setValue() makes new digits, which need it. */
    protected _digitStyle?: DigitStyle;
    constructor(value?: number, config?: VectorDecimalNumberConfig);
    /**
     * Size of the digits in scene units (the `fontSize` option; default 0.7).
     * Assigning scales the built number by `new / old` about the `edgeToFix`
     * edge, the point `setValue()` keeps in place too. The value is the size last
     * given: `scale()` does not change it. A size that is negative or not finite
     * throws a `RangeError`.
     */
    get fontSize(): number;
    set fontSize(size: number);
    /** The number as displayed, sign, commas and unit included (ManimGL's `get_tex()`). */
    getTex(): string;
    /** @internal The em of the font at `fontSize` 1, in scene units: that of `Text`. */
    protected get _emPerFontSize(): number;
    /** Mirror DecimalNumber._format. */
    _format(value: number): string;
    /** The sign as it is drawn: a real minus, "−", where the font has one. `getTex()` keeps the "-" of TeX. */
    private _drawn;
    protected _layout(text: string): void;
    private _noteStyle;
    setOpacity(o: number): this;
    setFill(...args: Parameters<VGroup["setFill"]>): this;
    setStroke(...args: Parameters<VGroup["setStroke"]>): this;
    setStyle(style?: Parameters<VGroup["setStyle"]>[0]): this;
    matchStyle(vmobject: Mobject, family?: boolean): this;
    getValue(): number;
    incrementValue(delta?: number): this;
    /** Update the displayed number, keeping `edgeToFix` pinned across width changes. */
    setValue(value: number): this;
    /** @internal Tells Transform that `interpolate()` handles numbers with different digit counts. */
    get _pairsOwnChildren(): boolean;
    /**
     * Blend towards `target`. Between two numbers `value` and `fontSize` are
     * blended as well (ManimGL blends the font size), so after
     * `play(num.animate.setValue(100))` the number holds 100. Digits are paired
     * from the left; where one number has more of them, the extra ones fade in
     * or out in place.
     */
    interpolate(start: any, target: any, alpha: number): this;
}
export declare function vectorDecimalNumber(value?: number, config?: VectorDecimalNumberConfig): VectorDecimalNumber;
export {};
//# sourceMappingURL=vector_value_tracker.d.ts.map