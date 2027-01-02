import { VMobject } from "./VMobject.ts";
import type { VMobjectConfig } from "./VMobject.ts";
import type { Mobject } from "./Mobject.ts";
import { TipableVMobject, placeTip } from "./tipable.ts";
import type { AddTipOptions } from "./tipable.ts";
export { TipableVMobject, placeTip };
export type { AddTipOptions };
export interface ArcConfig extends VMobjectConfig {
    radius?: number;
    startAngle?: number;
    angle?: number;
    arcCenter?: number[];
    /** Alias for `arcCenter` (issue #37): every other point-like mobject
     *  (Dot, Text, ...) positions via a `point` config key, so Arc/Circle
     *  accepting-but-silently-discarding it was a recurring trap --
     *  MobjectConfig's index signature means TypeScript can't catch the
     *  mismatch either. `arcCenter` wins when both are given. */
    point?: number[];
}
export declare class Arc extends TipableVMobject {
    radius: number;
    startAngle: number;
    angle: number;
    arcCenter: number[];
    constructor(config?: ArcConfig);
    /**
     * CE `get_arc_center()`: the centre of the circle this arc is on, read from
     * its points, so it is right after the arc was moved, turned or scaled. For
     * an arc without curvature it is the middle between the two ends (CE: the
     * origin, with a warning).
     */
    getArcCenter(): number[];
    /** GL `get_radius()`: the distance from the arc's centre to its start, as it is now (`radius` is the value it was built with). */
    getRadius(): number;
    /** GL `get_start_angle()`: where the arc starts, as an angle around its centre in [0, 2π). */
    getStartAngle(): number;
    /** CE `stop_angle()`, GL `get_stop_angle()`: where the arc ends, as an angle around its centre in [0, 2π). */
    getStopAngle(): number;
    /** CE `move_arc_center_to(point)`. */
    moveArcCenterTo(point: number[]): this;
    private _angleAt;
}
/** Options of {@link Circle.surround}. */
export interface CircleSurroundOptions {
    /** With `stretch`, the axis the mobject's own size is matched on first. Default 0. */
    dimToMatch?: number;
    /** Take the mobject's proportions, which makes an ellipse. Default false. */
    stretch?: boolean;
    /** The circle's size as a multiple of the smallest one around the mobject's bounding box (CE `buffer_factor`). Default 1.2. */
    bufferFactor?: number;
    /** Add this to the smallest circle's width instead of multiplying by `bufferFactor`. */
    buff?: number;
}
export declare class Circle extends Arc {
    constructor(config?: ArcConfig);
    /** CE `Circle.from_three_points(p1, p2, p3)`: the circle through three points. Throws a `RangeError` when they are on one line. */
    static fromThreePoints(p1: number[], p2: number[], p3: number[], config?: ArcConfig): Circle;
    /**
     * CE `point_at_angle(angle)`: the point of the circle in the direction
     * `angle` (radians, counterclockwise from the right) as seen from its centre.
     * That stays true when the circle was turned or flipped (as in ManimGL; CE
     * counts from the point the circle starts at), and when it was stretched.
     */
    pointAtAngle(angle: number): number[];
    /**
     * CE `Circle.surround(mobject, dim_to_match=0, stretch=False,
     * buffer_factor=1.2)`: move and resize the circle so it goes around the
     * mobject's bounding box, its width `bufferFactor` times the box's diagonal.
     */
    surround(mobject: Mobject, { dimToMatch, stretch, bufferFactor, buff }?: CircleSurroundOptions): this;
}
export interface DotConfig extends ArcConfig {
    point?: number[];
}
export declare class Dot extends Circle {
    constructor(config?: DotConfig);
}
/** A `Dot` of radius 0.04, half the usual size (ManimGL `SmallDot`). */
export declare class SmallDot extends Dot {
    constructor(config?: DotConfig);
}
export interface EllipseConfig extends VMobjectConfig {
    width?: number;
    height?: number;
}
export declare class Ellipse extends VMobject {
    constructor(config?: EllipseConfig);
}
export interface AnnulusConfig extends VMobjectConfig {
    outerRadius?: number;
    innerRadius?: number;
    arcCenter?: number[];
}
export declare class Annulus extends VMobject {
    constructor(config?: AnnulusConfig);
}
export interface LineConfig extends VMobjectConfig {
    start?: number[];
    end?: number[];
    /** Distance to trim from both ends (CE `Line(buff=0)`); ignored when the
     *  line is shorter than `2 * buff`. */
    buff?: number;
    /** If nonzero, bend the line into an arc spanning this angle in radians
     *  (CE `Line(path_arc=0)`, built as an `ArcBetweenPoints`). */
    pathArc?: number;
}
export declare class Line extends TipableVMobject {
    start: number[];
    end: number[];
    pathArc: number;
    constructor(start?: number[] | LineConfig, end?: number[], config?: LineConfig);
    /** manim: `ArcBetweenPoints(start, end, angle=path_arc)`. */
    private _bend;
    /** manim `Line._account_for_buff`. */
    protected _accountForBuff(buff: number): void;
    _shaftStart(): number[];
    _shaftEnd(): number[];
    getLength(): number;
    getAngle(): number;
    /** manim parity (get_unit_vector): normalized direction start -> end. */
    getUnitVector(): number[];
    /** CE `get_vector()`: from the start to the end. */
    getVector(): number[];
    /** CE `get_slope()`: rise over run in the plane of the screen. Very large for a vertical line, not infinite. */
    getSlope(): number;
    /** CE `get_projection(point)`: the point nearest to `point` on the endless line through the two ends. */
    getProjection(point: number[]): number[];
    /** CE `set_angle(angle, about_point=None)`: turn the line to `angle` radians, around its start unless `aboutPoint` is given. */
    setAngle(angle: number | {
        angle: number;
        aboutPoint?: number[];
    }, { aboutPoint }?: {
        aboutPoint?: number[];
    }): this;
    /**
     * CE `set_length(length)`: make the distance between the two ends `length`,
     * keeping the middle in place. The tips of a straight arrow keep their size.
     */
    setLength(length: number | {
        length: number;
    }): this;
    /**
     * CE `set_points_by_ends(start, end, buff=0, path_arc=0)`: lay the line again
     * between two points or mobjects. A mobject counts from the point of its
     * outline that is furthest towards the other end, or from the middle of a
     * side that faces it squarely. `buff` is cut off at both ends, and `pathArc`
     * bends the line as in the constructor.
     */
    setPointsByEnds(start: number[] | Mobject, end: number[] | Mobject, { buff, pathArc }?: {
        buff?: number;
        pathArc?: number;
    }): this;
    /**
     * CE `put_start_and_end_on(start, end)`: lay the line again between two
     * points. One built with `pathArc` keeps its curve, turned and scaled to fit.
     * Tips move along at their own size, their points on the two ends. Other
     * parts, such as labels, stay where they are.
     */
    putStartAndEndOn(start: number[], end: number[]): this;
    _setShaftEnds(start: number[], end: number[]): void;
}
export interface DashedLineConfig extends LineConfig {
    /**
     * How long a dash is at most (CE `dash_length`), default 0.05. There are
     * `length / dashLength * dashedRatio` of them, rounded up, and at least 2,
     * spread so that the first starts and the last ends with the line. Not used
     * with `numDashes`.
     */
    dashLength?: number;
    /** This many dashes instead, at most 100,000, each with a gap behind it. */
    numDashes?: number;
    dashedRatio?: number;
    dashRatio?: number;
}
export declare class DashedLine extends Line {
    numDashes: number;
    dashedRatio: number;
    /** CE `dash_length`: the dashes were counted from this. Undefined when `numDashes` was given. */
    dashLength?: number;
    _dashed: boolean;
    constructor(start: number[] | LineConfig, end: number[], config?: DashedLineConfig);
    _dashify(n: number, ratio: number): this;
    /** From the start of a dash to that of the next, as a part of the line. */
    private _period;
    /** Exactly 1 for the last of the dashes that reach the line's end. */
    private _lastEnd;
    _shaftStart(): number[];
    _shaftEnd(): number[];
    _setShaftEnds(start: number[], end: number[]): void;
    /** As on `Line`, with the dashes laid again. `pathArc` does not bend them, as in the constructor. */
    setPointsByEnds(start: number[] | Mobject, end: number[] | Mobject, { buff }?: {
        buff?: number;
        pathArc?: number;
    }): this;
    /** Current [start, end] derived from the points, or undefined when the
     *  points are exactly where `_dashify` put them (the fields are right). */
    private _dashEnds;
}
export interface ArrowConfig extends LineConfig {
    tipLength?: number;
    buff?: number;
    tipShape?: any;
    maxTipLengthToLengthRatio?: number;
    maxStrokeWidthToLengthRatio?: number;
}
export declare class Arrow extends Line {
    tipLength: number;
    buff: number;
    tipShape: any;
    maxTipLengthToLengthRatio: number;
    maxStrokeWidthToLengthRatio: number;
    _hasTip: boolean;
    tip: VMobject;
    _origStart: number[];
    _origEnd: number[];
    private _fullStroke?;
    private _fittedStroke?;
    constructor(start?: number[] | LineConfig, end?: number[], config?: ArrowConfig);
    /**
     * CE `put_start_and_end_on` on an arrow: it runs exactly from `start` to
     * `end`, the point of its tip, and the shaft stops at the tip's base. The tip
     * keeps its size and `buff` is not applied again (it only shapes a new arrow).
     */
    putStartAndEndOn(start: number[], end: number[]): this;
    addTip(options?: AddTipOptions): this;
    _defaultTipLength(): number;
    private _applyBuff;
    _fitStroke(): void;
    /**
     * Build the tip at the end of the arrow and stop the shaft at its base (CE
     * `add_tip`). Replaces the tip the arrow has, if any.
     */
    buildTip(): this;
    /** A new tip whose point is at the end of the full-length shaft; the shaft is then cut back to its base. */
    private _layTip;
}
export declare class Polygon extends VMobject {
    vertices: number[][];
    constructor(vertices?: number[][], config?: VMobjectConfig);
    getVertices(): number[][];
}
/**
 * An open path of straight segments through `vertices` (ManimGL `Polyline`).
 * Like `Polygon` it is not filled unless `fillOpacity` is given.
 */
export declare class Polyline extends VMobject {
    constructor(vertices?: number[][], config?: VMobjectConfig);
}
export interface RegularPolygonConfig extends VMobjectConfig {
    radius?: number;
    startAngle?: number;
}
export declare class RegularPolygon extends Polygon {
    constructor(n?: number, config?: RegularPolygonConfig);
}
export declare class Triangle extends RegularPolygon {
    constructor(config?: RegularPolygonConfig);
}
export interface RectangleConfig extends VMobjectConfig {
    width?: number;
    height?: number;
}
export declare class Rectangle extends Polygon {
    width: number;
    height: number;
    constructor(config?: RectangleConfig);
}
export interface SquareConfig extends RectangleConfig {
    sideLength?: number;
    side?: number;
}
export declare class Square extends Rectangle {
    sideLength: number;
    constructor(config?: SquareConfig);
}
/** Configuration for {@link VectorizedPoint}. */
export interface VectorizedPointConfig extends VMobjectConfig {
    /** Where the point is. Default the origin. */
    location?: number[];
    /** What `getWidth()` reports (CE `artificial_width`). Default 0.01. */
    artificialWidth?: number;
    /** What `getHeight()` reports (CE `artificial_height`). Default 0.01. */
    artificialHeight?: number;
}
/**
 * Manim CE's `VectorizedPoint`: a VMobject that is one location and draws
 * nothing (no fill, no stroke). Use it as an anchor to place, group or track
 * things by, or as the start or end of a `Transform`.
 *
 * ```ts
 * const p = new VectorizedPoint([1, 2, 0]);   // or { location: [1, 2, 0] }
 * p.getLocation();                            // [1, 2, 0]
 * p.setLocation([0, 0, 0]);
 * ```
 *
 * It holds a single point, as in CE, so `getCenter()` is the location and the
 * bounding box has no size; `getWidth()` and `getHeight()` report the
 * artificial sizes instead.
 */
export declare class VectorizedPoint extends VMobject {
    artificialWidth: number;
    artificialHeight: number;
    constructor(location?: number[] | VectorizedPointConfig, config?: VectorizedPointConfig);
    getWidth(): number;
    getHeight(): number;
    /** The point's position (CE `get_location`). */
    getLocation(): number[];
    /** Move the point to `location` (CE `set_location`). */
    setLocation(location: number[]): this;
}
//# sourceMappingURL=geometry.d.ts.map