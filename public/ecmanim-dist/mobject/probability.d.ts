import { VGroup } from "./VMobject.ts";
import { Rectangle } from "./geometry.ts";
import { Axes } from "./coordinate_systems.ts";
import type { AxesConfig } from "./coordinate_systems.ts";
import { Text } from "./text/Text.ts";
import type { ColorLike } from "../core/types.ts";
import type { CopyOptions, Mobject } from "./Mobject.ts";
export interface BarChartConfig extends AxesConfig {
    barNames?: string[];
    yRange?: number[];
    xLength?: number;
    yLength?: number;
    barColors?: ColorLike[];
    barWidthRatio?: number;
    /** CE's name for `barWidthRatio`: the width of a bar, where 1 is the distance between two bars. */
    barWidth?: number;
    barFillOpacity?: number;
    barStrokeWidth?: number;
    /** Write the `barNames` at the x axis, as CE does: above it for a negative bar. Off by default. */
    includeBarNames?: boolean;
    /** Makes the names and the numbers from a string. Default: a `Text`. */
    labelConstructor?: (text: string) => Mobject;
    [key: string]: any;
}
export interface BarValueLabelConfig {
    /** Default: the color of the bar. */
    color?: ColorLike;
    /** Only for the default `Text` labels. */
    fontSize?: number;
    buff?: number;
    labelConstructor?: (text: string) => Mobject;
}
export declare class BarChart extends Axes {
    values: number[];
    barNames: string[];
    barColors: ColorLike[];
    barWidthRatio: number;
    barFillOpacity: number;
    barStrokeWidth: number;
    bars: VGroup;
    /** The names at the x axis, with `includeBarNames`. */
    barNameLabels?: VGroup;
    private _labelConstructor?;
    constructor(values: number[], config?: BarChartConfig);
    private _label;
    /** The value of each bar, above it, or below a negative one: CE's `get_bar_labels()`. They have the color of their bar. Add them to the scene yourself. */
    getBarValueLabels(config?: BarValueLabelConfig): VGroup;
    /** Give every bar the color of `barColors` again. */
    updateColors(): this;
    private _unitWidth;
    private _colorFor;
    private _makeBar;
    private _addBars;
    copy(options?: CopyOptions): this;
    getBars(): VGroup;
    getBarLabels(config?: {
        fontSize?: number;
        color?: ColorLike;
        buff?: number;
    }): VGroup;
    /**
     * CE `change_bar_values(values, update_colors=True)`: give the bars new
     * values. With the same number of values the existing bar mobjects are
     * reshaped in place (so references to them stay valid and
     * `chart.animate.changeBarValues(...)` interpolates the heights);
     * `updateColors` (default true) re-applies `barColors`. A different number
     * of values rebuilds the bar group.
     */
    changeBarValues(values: number[], opts?: {
        updateColors?: boolean;
    }): this;
}
export interface SampleSpaceConfig {
    height?: number;
    width?: number;
    fillColor?: ColorLike;
    fillOpacity?: number;
    strokeWidth?: number;
    strokeColor?: ColorLike;
    [key: string]: any;
}
export interface SampleSpaceDivideConfig {
    colors?: ColorLike[];
    vect?: number[];
    strokeWidth?: number;
    [key: string]: any;
}
export interface SampleSpaceBraceConfig {
    /** The space between a part, its brace and its label. */
    buff?: number;
    /** Makes a label from a string. Default: a `MathTex`, which needs `await initMathTex()` before. */
    labelConstructor?: (text: string) => Mobject;
}
export declare class SampleSpace extends Rectangle {
    horizontalParts?: VGroup;
    verticalParts?: VGroup;
    title?: Text;
    labels?: VGroup;
    /** The braces and labels that the `get...BracesAndLabels()` methods made last, by what they are for. */
    private _bracesAndLabels;
    constructor(config?: SampleSpaceConfig);
    private _defaultColors;
    private _getSubdivision;
    divideHorizontally(pList: number[], config?: SampleSpaceDivideConfig): VGroup;
    divideVertically(pList: number[], config?: SampleSpaceDivideConfig): VGroup;
    getSubdivisionBraces(parts: VGroup, direction?: number[], config?: {
        buff?: number;
    }): VGroup;
    /** The probabilities with the one that is missing to 1 at the end: `completePList(0.3)` is `[0.3, 0.7]`. */
    completePList(pList: number | number[]): number[];
    /** A brace at each part, and a label at each brace. A string is set as a formula. There can be fewer labels than parts: the others get no brace. */
    getSubdivisionBracesAndLabels(parts: VGroup, labels: Array<string | Mobject>, direction: number[], config?: SampleSpaceBraceConfig): VGroup;
    private _partsOf;
    /** Braces and labels at the side of the parts of `divideHorizontally()`, by default the left one. Returns a group of the braces and the labels. */
    getSideBracesAndLabels(labels: Array<string | Mobject>, direction?: number[], config?: SampleSpaceBraceConfig): VGroup;
    /** Braces and labels above the parts of `divideVertically()`. */
    getTopBracesAndLabels(labels: Array<string | Mobject>, config?: SampleSpaceBraceConfig): VGroup;
    /** Braces and labels below the parts of `divideVertically()`. */
    getBottomBracesAndLabels(labels: Array<string | Mobject>, config?: SampleSpaceBraceConfig): VGroup;
    /** Add the braces and labels that were made last for the horizontal and the vertical parts. */
    addBracesAndLabels(): this;
    addTitle(title: string, scaleFactor?: number): Text;
    addLabel(label: Text | string, position?: number[], buff?: number): Text;
}
//# sourceMappingURL=probability.d.ts.map