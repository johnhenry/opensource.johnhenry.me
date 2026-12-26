import { VMobject } from "./VMobject.ts";
import type { VMobjectConfig } from "./VMobject.ts";
import type { Mobject } from "./Mobject.ts";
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
export declare class Arc extends VMobject {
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
export declare class Line extends VMobject {
    start: number[];
    end: number[];
    pathArc: number;
    constructor(start?: number[] | LineConfig, end?: number[], config?: LineConfig);
    /** manim: `ArcBetweenPoints(start, end, angle=path_arc)`. */
    private _bend;
    /** manim `Line._account_for_buff`. */
    private _accountForBuff;
    getStart(): number[];
    getEnd(): number[];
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
    putStartAndEndOn(start: number[], end: number[]): this;
}
export interface DashedLineConfig extends LineConfig {
    /** How many dashes, at most 100,000. Default 15. */
    numDashes?: number;
    dashedRatio?: number;
    dashRatio?: number;
}
export declare class DashedLine extends Line {
    numDashes: number;
    dashedRatio: number;
    _dashed: boolean;
    constructor(start: number[] | LineConfig, end: number[], config?: DashedLineConfig);
    _dashify(n: number, ratio: number): this;
    getStart(): number[];
    getEnd(): number[];
    putStartAndEndOn(start: number[], end: number[]): this;
    /** As on `Line`, with the dashes laid again. `pathArc` does not bend them, as in the constructor. */
    setPointsByEnds(start: number[] | Mobject, end: number[] | Mobject, { buff }?: {
        buff?: number;
        pathArc?: number;
    }): this;
    /** Current [start, end] derived from the points, or undefined when the
     *  points are exactly where `_dashify` put them (the fields are right). */
    private _dashEnds;
}
/**
 * Turn `tip` (whose sharp point is `tipPoint` and whose back is centred on
 * `base`) to point along `direction` and put its point on `at`, keeping its
 * size. With a zero `direction` it is only moved. Returns false, and does
 * nothing, for a tip without a length: it has no direction to turn and would
 * stay invisible, so the caller builds a new one.
 */
export declare function placeTip(tip: VMobject, tipPoint: number[], base: number[], at: number[], direction: number[]): boolean;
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
    constructor(start?: number[] | LineConfig, end?: number[], config?: ArrowConfig);
    private _applyBuff;
    private _scaleForShortArrows;
    /**
     * CE `put_start_and_end_on` on an arrow: the shaft runs exactly from `start`
     * to `end`, and the tip moves with it, its point on `end`. The tip keeps its
     * size and `buff` is not applied again (it only shapes a new arrow).
     */
    putStartAndEndOn(start: number[], end: number[]): this;
    /** Build the tip for the current shaft. Replaces the tip the arrow has, if any. */
    buildTip(): this;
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