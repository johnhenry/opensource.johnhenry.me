import { VMobject, VGroup } from "./VMobject.ts";
import { Line, Arrow, Polygon } from "./geometry.ts";
import type { ArrowConfig } from "./geometry.ts";
import { Text } from "./text/Text.ts";
import { ParametricFunction } from "./functions.ts";
import { MathTex } from "./mathtex.ts";
import type { Mobject } from "./Mobject.ts";
import type { _ScaleBase } from "./graphing_scale.ts";
import type { Vec3, ColorLike } from "../core/types.ts";
/** Config for NumberLine. */
export interface NumberLineConfig {
    xRange?: number[];
    range?: number[];
    length?: number;
    color?: ColorLike;
    tickSize?: number;
    includeNumbers?: boolean;
    /** Show numbers ONLY at these values (implies includeNumbers). */
    numbersToInclude?: number[];
    /** Draw these values' ticks twice as long (manim parity). */
    numbersWithElongatedTicks?: number[];
    includeTip?: boolean;
    fontSize?: number;
    scaling?: _ScaleBase;
    /** CE `numbers_to_exclude`: values never labelled by addNumbers (Axes default `[0]`). */
    numbersToExclude?: number[];
    /** CE `exclude_origin_tick`: drop the tick at 0 from the tick range (Axes sets this for linear axes). */
    excludeOriginTick?: boolean;
    /** CE `include_ticks`: build the tick marks. Default true. */
    includeTicks?: boolean;
    /** CE `longer_tick_multiple`: how many times longer the `numbersWithElongatedTicks` ticks are. Default 2. */
    longerTickMultiple?: number;
    /** CE `unit_size`: world units per unit of the range, used when `length` is not given. Default 1. */
    unitSize?: number;
    /**
     * CE `label_direction`: the side of the line that number labels (and `addLabels`
     * labels) go on, placed with `nextTo`. Default DOWN; LEFT for the y-axis of
     * `Axes`, and down to the right for both axes of a `NumberPlane`.
     */
    labelDirection?: number[];
    /** CE `line_to_number_buff`: the gap between the line and a label. Default 0.25, and 0.1 on a `NumberPlane`. */
    lineToNumberBuff?: number;
    /** CE `rotation`: turn the line by this angle in radians around its middle, before the numbers are added, so they stay upright. Not read by the axes classes, which turn their own lines. */
    rotation?: number;
    /**
     * CE `label_constructor`: builds the label of a number (and of an
     * `addLabels` value that is not a mobject) from its text, in which a minus is
     * the "-" of the keyboard, e.g.
     * `(text, { color }) => new MathTex(text, { color })`. `style` is what the
     * default label, a `Text`, gets. CE takes a class; this is a function.
     */
    labelConstructor?: NumberLabelConstructor;
    /**
     * CE `decimal_number_config`: how numbers are written. Without
     * `numDecimalPlaces` a number keeps the decimals it has (CE: 2).
     */
    decimalNumberConfig?: NumberFormat;
    [key: string]: any;
}
/** See {@link NumberLineConfig.labelConstructor}. */
export type NumberLabelConstructor = (text: string, style: {
    fontSize: number;
    color: ColorLike;
}) => Mobject;
/** The options of `DecimalNumber` that decide its text, for {@link NumberLineConfig.decimalNumberConfig}. */
export interface NumberFormat {
    numDecimalPlaces?: number;
    /** `+` before positive numbers. Default false. */
    includeSign?: boolean;
    /** Default true. */
    groupWithCommas?: boolean;
    showEllipsis?: boolean;
    /** Text after the number, e.g. `"%"`. */
    unit?: string;
}
/** Config for Axes. */
export interface AxesConfig {
    xRange?: number[];
    yRange?: number[];
    xLength?: number;
    yLength?: number;
    color?: ColorLike;
    axisConfig?: NumberLineConfig;
    xAxisConfig?: NumberLineConfig;
    yAxisConfig?: NumberLineConfig;
    [key: string]: any;
}
/** Config for plot / graph helpers. */
export interface PlotConfig {
    xRange?: number[];
    color?: ColorLike;
    [key: string]: any;
}
/** Options of the Axes helpers that draw a line from an axis to a point. */
export interface AxisLineOptions {
    color?: ColorLike;
    /** The line class to build (CE `line_func`), e.g. `DashedLine`. */
    lineFunc?: new (start: any, end: any, config?: any) => Line;
    /** Extra options for the line's constructor (CE `line_config`). */
    lineConfig?: Record<string, any>;
}
/** Options of `getXAxisLabel` / `getYAxisLabel`. */
export interface AxisLabelOptions {
    direction?: number[];
    buff?: number;
    /** Place the label beside this edge of the axis (CE `edge`), e.g. `UR`. */
    edge?: number[];
    /** Turn the label by this angle in radians before placing it. */
    rotation?: number;
    /** Axis of `rotation`; default out of the screen. */
    rotationAxis?: number[];
}
/** Config for NumberPlane. */
export interface NumberPlaneConfig extends AxesConfig {
    backgroundLineStyle?: {
        color?: ColorLike;
        /** manim spelling (stroke_color); same as `color`. */
        strokeColor?: ColorLike;
        strokeWidth?: number;
        strokeOpacity?: number;
        [key: string]: any;
    };
    /** Boxes per grid cell and direction (CE `faded_line_ratio`): 2 adds one
     *  faded line between two grid lines, 3 adds two. Default 1, no faded lines. */
    fadedLineRatio?: number;
    /** Style of the faded lines (CE `faded_line_style`). Default: the grid
     *  lines' colour at half their stroke width and half their opacity. */
    fadedLineStyle?: {
        color?: ColorLike;
        strokeColor?: ColorLike;
        strokeWidth?: number;
        strokeOpacity?: number;
        [key: string]: any;
    };
}
export declare function makeTickRange([start, stop, step]: number[]): number[];
/**
 * Manim CE `NumberLine.get_tick_range` (number_line.py): ticks are anchored at
 * 0 (so a range such as [-7.11, 7.11, 1] ticks at the integers), `x_max` is
 * only included when there is no tip, and `excludeOriginTick` drops 0.
 */
export declare function ceTickRange([xMin, xMaxIn, xStep]: number[], opts?: {
    includeTip?: boolean;
    excludeOriginTick?: boolean;
}): number[];
export declare class NumberLine extends VGroup {
    xMin: number;
    xMax: number;
    xStep: number;
    length: number;
    tickSize: number;
    includeNumbers: boolean;
    includeTip: boolean;
    fontSize: number;
    /** manim parity: show numbers ONLY at these values (implies numbers on). */
    numbersToInclude: number[] | null;
    /** manim parity: draw these values' ticks 2x long. */
    numbersWithElongatedTicks: number[] | null;
    /** CE `numbers_to_exclude`. */
    numbersToExclude: number[];
    /** CE `exclude_origin_tick`. */
    excludeOriginTick: boolean;
    /** CE `include_ticks`. */
    includeTicks: boolean;
    /** CE `longer_tick_multiple`. */
    longerTickMultiple: number;
    /** CE `label_direction`. */
    labelDirection: number[];
    /** CE `line_to_number_buff`. */
    lineToNumberBuff: number;
    /** CE `label_constructor`; null builds a `Text`. */
    labelConstructor: NumberLabelConstructor | null;
    /** CE `decimal_number_config`; null writes numbers as short as they are. */
    decimalNumberConfig: NumberFormat | null;
    /** Custom-label group built by addLabels() or Axes.addCoordinates({value: label}). */
    labels?: VGroup;
    unit: number;
    _leftX: number;
    scaling: _ScaleBase;
    /** Position-space (post-scaling) range endpoints used for the affine map. */
    _sMin: number;
    _sMax: number;
    axisLine: Line | Arrow;
    ticks: VGroup;
    numbers: VGroup;
    constructor(config?: NumberLineConfig);
    _build(rotation?: number): void;
    /**
     * @internal CE `get_number_mobject`: the label of the number `x` beside its
     * point on the line as it is now. `unit` is written after the number.
     */
    _numberLabel(x: number, { fontSize, color, direction, buff, unit }?: {
        fontSize?: number;
        color?: any;
        direction?: number[];
        buff?: number;
        unit?: string;
    }): Text;
    /** Each tick's value and half-length: the tick range plus any off-grid elongated values. */
    private _tickSpecs;
    /**
     * CE `add_ticks()`: (re)build the tick marks for the line as it is now and
     * add them, replacing the current ones in place. Use it after changing
     * `tickSize`, `numbersWithElongatedTicks` or `longerTickMultiple`, or on a
     * line built with `includeTicks: false`. The ticks are then `this.ticks`.
     */
    addTicks(): this;
    /** @internal Put a label beside the point for `x` (CE label_direction / line_to_number_buff). */
    _placeLabel(label: any, x: number, direction?: number[], buff?: number): void;
    /**
     * CE `add_labels(dict_values, direction, buff, font_size, label_constructor)`:
     * put a custom label beside the line at each value and add them as
     * `this.labels`, replacing earlier ones. `dictValues` is `{ value: label }`
     * (or a `Map`, for keys that are not plain numbers in source). A label that
     * is already a mobject is used as it is; otherwise `labelConstructor(label)`
     * (or else the line's own `labelConstructor`) builds it, which by default makes a string a `MathTex` and a number a
     * `Text` in this line's number format. `direction` defaults to
     * `labelDirection`, `buff` to `lineToNumberBuff`.
     * `fontSize` applies to the labels built here, not to mobjects passed in.
     */
    addLabels(dictValues: Record<string | number, any> | Map<number, any>, opts?: {
        direction?: number[];
        buff?: number;
        fontSize?: number;
        color?: ColorLike;
        labelConstructor?: (label: any) => any;
    }): this;
    _addNumbers(explicit?: number[]): void;
    /** CE `get_tick_marks()`: the group of tick marks built at construction. */
    getTickMarks(): VGroup;
    /**
     * CE `get_tick(x, size)`: a new tick mark at `x`, perpendicular to the line
     * as it is now (so it is right after a rotate/shift), `2 * size` long. Not
     * added to the line.
     */
    getTick(x: number, size?: number): Line;
    /**
     * CE `get_number_mobject(x)`: the label for `x`, built and placed exactly as
     * `includeNumbers` does. Not added to the line. `direction` defaults to the
     * line's `labelDirection`, `buff` to its `lineToNumberBuff`. The label of a
     * number below 0 has a real minus sign, and its digits are under the tick.
     */
    getNumberMobject(x: number, opts?: {
        fontSize?: number;
        color?: ColorLike;
        direction?: number[];
        buff?: number;
    }): Text;
    /** GL `get_number_mobjects(*numbers)`: labels for the given values (default: the tick range minus `numbersToExclude`). Not added. */
    getNumberMobjects(...numbers: number[]): VGroup;
    /**
     * CE `add_numbers(x_values=None, excluding=None)`: (re)build the number
     * labels and add them, replacing any existing ones. `xValues` defaults to
     * `numbersToInclude` or the tick range; `excluding` defaults to
     * `numbersToExclude`. The labels are then `this.numbers`.
     */
    addNumbers(xValues?: number[] | null, opts?: {
        excluding?: number[];
    }): this;
    /** CE `NumberLine.get_unit_vector()`: the world-space step for one unit along the line as it is now. */
    getUnitVector(): Vec3;
    /** CE `rotate_about_number(number, angle, axis=OUT)`: rotate the whole line about the point for `number`. */
    rotateAboutNumber(number: number, angle: number, axis?: number[]): this;
    /** CE `rotate_about_zero(angle, axis=OUT)`. */
    rotateAboutZero(angle: number, axis?: number[]): this;
    _formatNumber(x: number): string;
    getTickRange(): number[];
    numberToPoint(x: number): Vec3;
    n2p(x: number): Vec3;
    pointToNumber(p: number[]): number;
    p2n(p: number[]): number;
    getUnitSize(): number;
}
/** The label the axes classes build: a mobject as it is, a string as `MathTex`, anything else as `Text`. */
export declare function makeAxesLabel(label: any, color?: ColorLike): VMobject;
/** The parts of `Axes.getSecantSlopeGroup()`; those that were not asked for are missing. */
export interface SecantSlopeParts {
    dxLine: Line;
    dfLine: Line;
    secantLine?: Line;
    dxLabel?: VMobject;
    dfLabel?: VMobject;
}
export declare class Axes extends VGroup {
    xRange: number[];
    yRange: number[];
    xLength: number;
    yLength: number;
    xAxis: NumberLine;
    yAxis: NumberLine;
    /** Per-axis custom labels / number labels added by addCoordinates() (CE `coordinate_labels`). */
    coordinateLabels: VGroup;
    constructor(config?: AxesConfig);
    _xRef(): number;
    _yRef(): number;
    coordsToPoint(x: number, y: number): Vec3;
    c2p(x: number, y: number): Vec3;
    _xWorld(x: number): number;
    _yWorld(y: number): number;
    pointToCoords(p: number[]): number[];
    p2c(p: number[]): number[];
    /**
     * CE `plot(function, x_range, use_smoothing, discontinuities)`: the graph
     * y = `fn(x)`, a smooth curve through samples over `xRange`, both ends
     * included. `useSmoothing: false` joins the samples with straight lines, for a
     * function with corners or jumps; `discontinuities` leaves a gap at these x.
     * The other options are those of a mobject, such as `strokeWidth`.
     */
    plot(fn: (x: number) => number, config?: PlotConfig): ParametricFunction;
    getGraph(fn: (x: number) => number, config?: PlotConfig): VMobject;
    plotLine([x1, y1]: number[], [x2, y2]: number[], config?: PlotConfig): Line;
    getVerticalLine(xOrPoint: number | number[], graphOrY?: number | ((x: number) => number) | any, config?: PlotConfig): Line;
    getAxes(): VGroup;
    getXAxis(): NumberLine;
    getYAxis(): NumberLine;
    getOrigin(): Vec3;
    getXUnitSize(): number;
    getYUnitSize(): number;
    polarToPoint(radius: number, azimuth: number): Vec3;
    pr2pt(radius: number, azimuth: number): Vec3;
    pointToPolar(point: number[]): [number, number];
    pt2pr(point: number[]): [number, number];
    /** Resolve the underlying y=f(x) for a graph mobject (or a bare function). */
    _funcOf(graph: any): (x: number) => number;
    inputToGraphCoords(x: number, graph: any): [number, number];
    i2gc(x: number, graph: any): [number, number];
    inputToGraphPoint(x: number, graph: any): Vec3;
    i2gp(x: number, graph: any): Vec3;
    slopeOfTangent(x: number, graph: any, dx?: number): number;
    angleOfTangent(x: number, graph: any, dx?: number): number;
    /**
     * CE `plot_derivative_graph(graph, color=GREEN)`: plot the derivative of
     * `graph` (a plot or a function). The derivative is taken in data space
     * (`slopeOfTangent`), so it is the true dy/dx whatever the axes' unit sizes.
     * `config` goes to `plot()`.
     */
    plotDerivativeGraph(graph: any, config?: PlotConfig): VMobject;
    /**
     * CE `plot_antiderivative_graph(graph, y_intercept=0, samples=50)`: plot
     * `yIntercept` plus the integral of `graph` from 0 to x, by the trapezoid
     * rule over `samples` points. The rest of `config` goes to `plot()`.
     */
    plotAntiderivativeGraph(graph: any, config?: PlotConfig & {
        yIntercept?: number;
        samples?: number;
    }): VMobject;
    /**
     * GL `get_tangent_line(x, graph, length=5)`: a line of world length `length`
     * centred on the graph at `x`, at the tangent's on-screen angle.
     */
    getTangentLine(x: number, graph: any, opts?: {
        length?: number;
        color?: ColorLike;
    }): Line;
    /**
     * GL `get_scatterplot(x_values, y_values, **dot_config)`: one `Dot` per pair
     * of data values, in order, in a `VGroup`. `dotConfig` goes to each `Dot`
     * (`radius`, `color`, ...). GL returns a `DotCloud`; here the dots are
     * separate mobjects. A pair with a non-finite value gets no dot.
     */
    getScatterplot(xValues: ArrayLike<number>, yValues: ArrayLike<number>, dotConfig?: Record<string, any>): VGroup;
    /**
     * GL `bind_graph_to_func(graph, func, jagged=False)`: redraw `graph` from
     * `func` now and on every frame, so a function that reads a `ValueTracker`
     * (or anything else that changes) keeps its graph up to date. The x values
     * are the ones the graph was sampled at when it was bound. Points are
     * joined by a smooth curve, or by straight segments with `jagged: true`;
     * the graph becomes one path. Returns `graph`; its `underlyingFunction` is
     * set to `func`, so `inputToGraphPoint` and the label helpers follow it.
     */
    bindGraphToFunc<T extends VMobject>(graph: T, func: (x: number) => number, opts?: {
        jagged?: boolean;
    }): T;
    private _mkLabel;
    getGraphLabel(graph: any, label: any, opts?: {
        x?: number;
        xVal?: number;
        direction?: number[];
        buff?: number;
        color?: ColorLike;
        dotColor?: ColorLike;
        /** CE `dot=True`: add a `Dot` on the graph where the label points; it is `label.dot`. */
        dot?: boolean;
        /** CE `dot_config`: options for that dot. */
        dotConfig?: Record<string, any>;
    }): VMobject;
    getAxisLabels(xLabel?: any, yLabel?: any): VGroup;
    /**
     * `edge` (CE `get_x_axis_label(edge=...)`) places the label beside that edge
     * of the axis's bounding box instead of the end of the axis line;
     * `rotation` (radians, about `rotationAxis`, default out of the screen)
     * turns the label before it is placed. With neither, the label is built as
     * before.
     */
    getXAxisLabel(label: any, opts?: AxisLabelOptions): VMobject;
    getYAxisLabel(label: any, opts?: AxisLabelOptions): VMobject;
    private _axisLabel;
    /**
     * Attach number labels to the axes. Manim CE `Axes.add_coordinates(*axes_numbers)`
     * (coordinate_systems.py): one argument per axis (x, then y); an array of
     * values labels exactly those values, `null`/`undefined` keeps the axis's
     * default labels (its tick range minus `numbersToExclude`), and a plain
     * object `{value: label}` places custom labels (strings render as MathTex).
     * With no arguments both axes get default labels. Calling it again replaces
     * the previous labels. The labels are also collected in `coordinateLabels`.
     */
    addCoordinates(...axesNumbers: any[]): this;
    getArea(graph: any, opts?: {
        xRange?: number[];
        color?: ColorLike | ColorLike[];
        opacity?: number;
        boundedGraph?: any;
    }): Polygon;
    /**
     * CE `get_riemann_rectangles`. The defaults are not CE's: `dx` is the step
     * of the x-axis, the color is blue, and several colors take turns unless
     * `gradient` is on.
     */
    getRiemannRectangles(graph: any, opts?: {
        /** Default: the range of the graph, or of the x-axis for a function. */
        xRange?: number[];
        /** The width of a rectangle, in units of the x-axis. Default 0.1. */
        dx?: number;
        inputSampleType?: "left" | "right" | "center";
        stroke?: number;
        strokeWidth?: number;
        fillOpacity?: number;
        /** Default: from blue to green. */
        color?: ColorLike | ColorLike[];
        /** Invert the color of rectangles that go down. Default true. */
        showSignedArea?: boolean;
        /** Spread the colors of an array evenly over the rectangles. With false they take turns. Default true. */
        gradient?: boolean;
        /** The color of the borders. Default black. */
        strokeColor?: ColorLike;
        /** Borders in the color of the rectangle, whatever `strokeColor` says. */
        blend?: boolean;
        /** Measure from this graph (or function) instead of the x-axis: the area between two curves. */
        boundedGraph?: any;
        /** Make each rectangle this much wider, to the right. Default 1.001, which hides the gaps between them. */
        widthScaleFactor?: number;
    }): VGroup;
    /**
     * CE `get_secant_slope_group`: the dx and dy lines, the secant and the
     * labels, which are also `group.dxLine`, `dfLine`, `secantLine`, `dxLabel`
     * and `dfLabel`.
     */
    getSecantSlopeGroup(x: number, graph: any, opts?: {
        /** Default: a tenth of the x-axis. */
        dx?: number;
        /** Default 10. */
        secantLineLength?: number;
        /** Default green. */
        secantLineColor?: ColorLike;
        /** Default yellow. */
        dxLineColor?: ColorLike;
        /** Default: the color of the graph. */
        dfLineColor?: ColorLike;
        /** CE's name for `dfLineColor`. */
        dyLineColor?: ColorLike;
        dxLabel?: any;
        dfLabel?: any;
        /** CE's name for `dfLabel`. */
        dyLabel?: any;
        /** Default true. */
        includeSecantLine?: boolean;
    }): VGroup & SecantSlopeParts;
    getVerticalLinesToGraph(graph: any, opts?: {
        xRange?: number[];
        numLines?: number;
        color?: ColorLike;
    }): VGroup;
    getHorizontalLine(point: number[], opts?: AxisLineOptions): Line;
    getVerticalLineToPoint(point: number[], opts?: AxisLineOptions): Line;
    getLinesToPoint(point: number[], opts?: AxisLineOptions): VGroup;
    /**
     * Manim CE `get_line_from_axis_to_point(index, point, line_config, line_func,
     * color, stroke_width)`: a line from the foot of `point` on an axis (0 for
     * the x-axis, 1 for the y-axis) to `point`. As in CE it is a `DashedLine`,
     * white, stroke width 2, unless the options say otherwise; `lineConfig` is
     * passed to the line's constructor. `getHorizontalLine` and
     * `getVerticalLineToPoint` are the older helpers for the same two lines
     * and stay solid and axis-coloured by default.
     */
    getLineFromAxisToPoint(index: number, point: number[], opts?: AxisLineOptions & {
        strokeWidth?: number;
    }): Line;
    getTLabel(x: number, graph: any, label: any): VMobject;
    plotParametricCurve(fn: (t: number) => number[], opts?: {
        tRange?: number[];
        color?: ColorLike;
    }): VMobject;
    plotPolarGraph(rFn: (theta: number) => number, opts?: {
        thetaRange?: number[];
        color?: ColorLike;
    }): VMobject;
    plotImplicitCurve(fn: (x: number, y: number) => number, opts?: {
        color?: ColorLike;
        n?: number;
        useSmoothing?: boolean;
        strokeWidth?: number;
    }): VMobject;
    plotLineGraph(xValues: number[], yValues: number[], opts?: {
        addVertexDots?: boolean;
        vertexDotStyle?: {
            color?: ColorLike;
            radius?: number;
        };
        lineColor?: ColorLike;
        /** Catmull-Rom smoothing through the data points (ECharts `smooth:
         *  true`) instead of straight corner-to-corner segments. */
        smooth?: boolean;
    }): VGroup;
}
export declare class NumberPlane extends Axes {
    bgColor: ColorLike;
    bgStrokeWidth: number;
    bgStrokeOpacity: number;
    backgroundLines: VGroup;
    /** The faded lines between the grid lines; empty unless `fadedLineRatio` is above 1. */
    fadedLines: VGroup;
    fadedLineRatio: number;
    constructor(config?: NumberPlaneConfig);
    /** CE `get_vector(coords)`: an arrow from the origin of the plane to `coords`, without a gap. It is not added to the plane. */
    getVector(coords: number[], config?: ArrowConfig): Arrow;
    /**
     * GL `get_lines_parallel_to_axis(axis1, axis2)`: a new set of lines along
     * `axis1`, one for each step of `axis2` but 0, and the lines between them
     * (none unless `fadedLineRatio` is above 1). They have the style of the grid
     * and are not added to the plane.
     */
    getLinesParallelToAxis(axis1: NumberLine, axis2: NumberLine): [VGroup, VGroup];
    /** CE `_get_lines_parallel_to_axis`: `ratio - 1` lines inside every grid step. */
    private _buildFadedLines;
    _buildGrid(): void;
    _faintLine(start: number[], end: number[]): Line;
}
/** Config for PolarPlane. */
export interface PolarPlaneConfig {
    /** The width of the plane. Default: twice `radiusMax`, so that radius 1 is 1 unit long. */
    size?: number;
    /** Default 4, half the height of the frame. */
    radiusMax?: number;
    radius_max?: number;
    radiusStep?: number;
    azimuthUnits?: "PI radians" | "TAU radians" | "degrees" | "gradians" | null;
    azimuth_units?: "PI radians" | "TAU radians" | "degrees" | "gradians" | null;
    /** Lines in a full turn: 20 with radians, 36 with degrees, 40 with gradians, 1 without units. Need not be whole: with 2.5 there is a line at 0, 0.4 and 0.8 of the turn. */
    azimuthStep?: number;
    azimuth_step?: number;
    color?: ColorLike;
    faintColor?: ColorLike;
    includeAzimuthLabels?: boolean;
    fontSize?: number;
    /**
     * CE `azimuth_offset`: turn the lines and the azimuth labels by this angle in
     * radians. As in CE the coordinates do not turn: `polarToPoint(r, 0)` is on
     * the right.
     */
    azimuthOffset?: number;
    /** CE `azimuth_direction`: `"CW"` counts the azimuth labels clockwise. Default `"CCW"`. The coordinates stay as they are. */
    azimuthDirection?: "CW" | "CCW" | (string & {});
    /** CE `azimuth_compact_fraction`: with radians, write π above the bar of a fraction (default) or, with false, behind it. For `addCoordinates()`. */
    azimuthCompactFraction?: boolean;
    /** CE `azimuth_label_buff`: the gap between the circle and the azimuth labels. Without it the labels of the constructor are where they always were; `addCoordinates()` uses 0.1. */
    azimuthLabelBuff?: number;
    /** CE `radius_config`: `NumberLine` options for the radius labels of `addCoordinates()`, e.g. `fontSize`, `color`, `labelDirection`. */
    radiusConfig?: NumberLineConfig;
    [key: string]: any;
}
/**
 * A polar coordinate grid: concentric circles at each radius step and radial
 * spokes at each azimuth step, plus optional azimuth labels. `c2p` interprets
 * (radius, azimuth) pairs.
 */
export declare class PolarPlane extends VGroup {
    size: number;
    radiusMax: number;
    radiusStep: number;
    azimuthUnits: string | null;
    azimuthStep: number;
    lineColor: ColorLike;
    faintColor: ColorLike;
    fontSize: number;
    circles: VGroup;
    radialLines: VGroup;
    azimuthLabels: VGroup;
    azimuthOffset: number;
    azimuthDirection: string;
    azimuthCompactFraction: boolean;
    azimuthLabelBuff: number | null;
    radiusConfig: NumberLineConfig;
    /** What `getCoordinateLabels()` built last: the radius labels and the azimuth labels. */
    coordinateLabels?: VGroup;
    constructor(config?: PolarPlaneConfig);
    _unit: number;
    /**
     * (radius, azimuth) -> the point on the plane as it is now, also after it was
     * moved, scaled or turned, as in CE. Also `pr2pt`, `coordsToPoint` and `c2p`.
     */
    polarToPoint(radius: number, azimuth: number): Vec3;
    pr2pt(radius: number, azimuth: number): Vec3;
    coordsToPoint(radius: number, azimuth: number): Vec3;
    c2p(radius: number, azimuth: number): Vec3;
    /**
     * A point -> its [radius, azimuth] on the plane as it is now, the azimuth from
     * -π to π. For a point that is not on the plane, those of the point nearest to
     * it. Also `pt2pr`.
     */
    pointToPolar(point: number[]): [number, number];
    pt2pr(point: number[]): [number, number];
    /** (radius, azimuth) -> the point on the plane as it was built: around the origin, at its first size. */
    private _builtPoint;
    /**
     * The plane as it is now, read from its azimuth lines and circles: its origin,
     * and the way from there to radius 1 at azimuth 0 and at a quarter turn. Null
     * for a plane that is where it was built.
     */
    private _axesNow;
    /**
     * An arrow from the origin of the plane to `[radius, azimuth]`, without a gap. It is not
     * added to the plane. Differs from CE: its `get_vector` takes x and y on a
     * `PolarPlane` too.
     */
    getVector(coords: number[], config?: ArrowConfig): Arrow;
    _build(includeLabels: boolean): void;
    /** Where on the circle the label for azimuth `theta` goes. */
    private _labelAngle;
    private _besideCircle;
    /**
     * CE `get_coordinate_labels(r_values, a_values)`: a group of the radius labels
     * and the azimuth labels, not added to the plane. The defaults are every
     * radius step from 0, and every azimuth line; `aValues` are parts of a full
     * turn, 0 to 1. The azimuth labels are TeX, in the units of the plane. They
     * are upright and at the plane as it is now, also when it was moved, scaled or
     * turned, and keep their size.
     */
    getCoordinateLabels(rValues?: number[] | null, aValues?: number[] | null): VGroup;
    /** CE `add_coordinates(r_values, a_values)`: add {@link getCoordinateLabels}, in place of the azimuth labels there are. */
    addCoordinates(rValues?: number[] | null, aValues?: number[] | null): this;
    /** CE `get_radian_label(number)`: `number` turns as a multiple of π, or of τ for a plane in `"TAU radians"`. */
    getRadianLabel(number: number, { fontSize }?: {
        fontSize?: number;
    }): MathTex;
    /** TeX in which a digit is as tall as one of a `Text` of `fontSize`. (The `fontSize` of `MathTex` is the height of the whole formula.) */
    private _tex;
    /** The curve r = `rFn(azimuth)`. `thetaRange` is `[min, max, step]`, by default a full turn. */
    plotPolarGraph(rFn: (theta: number) => number, { thetaRange, color }?: {
        thetaRange?: number[];
        color?: ColorLike;
    }): VMobject;
    /** The area between the origin and a graph of {@link plotPolarGraph} (or a function r(azimuth)) for the azimuths of `thetaRange`, by default a full turn. */
    getArea(graph: any, { thetaRange, color, opacity }?: {
        thetaRange?: number[];
        color?: ColorLike;
        opacity?: number;
    }): Polygon;
    /** The point at azimuth `theta` of a graph of {@link plotPolarGraph}, or of a function r(azimuth). */
    inputToGraphPoint(theta: number, graph: any): Vec3;
    i2gp(theta: number, graph: any): Vec3;
    _azimuthLabel(theta: number, n: number, i: number): string;
}
/** Config for ComplexPlane (same shape as NumberPlane). */
export type ComplexNumber = {
    re: number;
    im: number;
} | [number, number];
/**
 * A NumberPlane whose points are complex numbers. `numberToPoint` maps a
 * complex value to a world point; `pointToNumber` recovers it.
 */
export declare class ComplexPlane extends NumberPlane {
    constructor(config?: NumberPlaneConfig);
    private _reIm;
    numberToPoint(z: ComplexNumber): Vec3;
    n2p(z: ComplexNumber): Vec3;
    pointToNumber(point: number[]): {
        re: number;
        im: number;
    };
    p2n(point: number[]): {
        re: number;
        im: number;
    };
    /**
     * Manim CE `ComplexPlane.add_coordinates(*numbers)`: each argument is a real
     * number (labelled on the real axis) or a complex value (`{re, im}` or
     * `[re, im]`; labelled on the imaginary axis as `<im>i` when |im| > |re|,
     * else by its real part). With no arguments: the real axis's tick range,
     * then the imaginary axis's non-zero ticks. Labels are collected in
     * `coordinateLabels`; calling it again replaces them.
     */
    addCoordinates(...numbers: Array<number | ComplexNumber>): this;
    /**
     * CE `get_default_coordinate_values()`: the real axis's tick range, then the
     * imaginary axis's non-zero ticks as `{ re: 0, im }`.
     */
    getDefaultCoordinateValues(): Array<number | ComplexNumber>;
    /**
     * CE `get_coordinate_labels(*numbers)`: the labels `addCoordinates` would
     * add, in argument order, without adding them or touching the plane.
     */
    getCoordinateLabels(...numbers: Array<number | ComplexNumber>): VGroup;
    private _buildCoordinateLabels;
}
/** A NumberLine over [0, 1] with 0.1 ticks — manim's UnitInterval preset. */
export declare class UnitInterval extends NumberLine {
    constructor(config?: NumberLineConfig);
}
//# sourceMappingURL=coordinate_systems.d.ts.map