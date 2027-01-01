import { Mobject } from "./Mobject.ts";
import type { MobjectConfig } from "./Mobject.ts";
import { Color } from "../core/color.ts";
import type { StrokeDash } from "../core/stroke_dash.ts";
import type { Vec3, ColorLike } from "../core/types.ts";
import type { CopyOptions } from "./Mobject.ts";
/** Anchor-handling mode used by changeAnchorMode. */
export type AnchorMode = "jagged" | "smooth";
/** Configuration accepted by VMobject (extends the base Mobject config). */
export interface VMobjectConfig extends MobjectConfig {
    strokeColor?: ColorLike;
    strokeWidth?: number;
    strokeOpacity?: number;
    fillColor?: ColorLike;
    fillOpacity?: number;
    lineJoin?: CanvasLineJoin;
    lineCap?: CanvasLineCap;
    /** Which parts of a self-overlapping or compound path are filled. See {@link VMobject.fillRule}. */
    fillRule?: CanvasFillRule;
    /** How far a miter join may stick out. See {@link VMobject.miterLimit}. */
    miterLimit?: number;
    backgroundStrokeColor?: ColorLike;
    backgroundStrokeWidth?: number;
    backgroundStrokeOpacity?: number;
    sheenFactor?: number;
    sheenDirection?: number[];
}
/** How a radial gradient lies on a mobject. Not changed once made, so copies share it. */
export interface RadialGradientShape {
    /**
     * `[a, b, c, d, e, f]`: takes the unit circle, `(x, y)` to
     * `(a x + c y + e, b x + d y + f)`, to the rim. In parts of the mobject's
     * bounding box, with `(0, 0)` its lower left corner.
     */
    readonly matrix: readonly number[];
    /** Where the first color is, in the unit circle. */
    readonly focus: readonly [number, number];
    /** One for each of `gradientColors`, from 0 to 1, never decreasing. */
    readonly offsets: readonly number[];
}
/** @internal Checked and put in order: a focus on or outside the rim moves just inside, as in SVG 1.1. */
export declare function radialGradientShape(matrix: number[], focus: number[], offsets: number[]): RadialGradientShape;
/** @internal The matrix of `shape` in pixels, on a bounding box in pixels (y down). */
export declare function radialGradientMatrix(shape: RadialGradientShape, minX: number, minY: number, maxX: number, maxY: number): [number, number, number, number, number, number];
export declare class VMobject extends Mobject {
    subpathStarts: number[];
    strokeColor: Color;
    strokeWidth: number;
    strokeOpacity: number;
    fillColor: Color;
    fillOpacity: number;
    lineJoin: CanvasLineJoin;
    lineCap: CanvasLineCap;
    /**
     * Fill rule for a path that overlaps itself or has several subpaths. Unset
     * by default: the Canvas renderer then fills `evenodd` and the SVG renderer
     * writes `nonzero`. Set, both use it. Fills through the 3D camera's depth
     * buffer and the Three.js renderer do not read it.
     */
    fillRule?: CanvasFillRule;
    /** @internal Which subpaths are closed, one for each, on shapes read from a file. Not changed once made. */
    _closed?: readonly boolean[];
    /**
     * With `lineJoin: "miter"`: a corner whose point would be longer than this
     * many stroke widths is cut off. Unset by default, which is 10 on Canvas and
     * the viewer's 4 in SVG output.
     */
    miterLimit?: number;
    /** The dashes of the stroke; unset for a solid line. Set it with {@link VMobject.setDash}. */
    strokeDash?: StrokeDash;
    strokeStart: number;
    strokeEnd: number;
    _straightPath?: boolean;
    backgroundStrokeColor: Color;
    backgroundStrokeWidth: number;
    backgroundStrokeOpacity: number;
    sheenFactor: number;
    sheenDirection: number[];
    gradientColors?: Color[];
    /** Set by {@link VMobject.setRadialGradient}: `gradientColors` spread out from a point instead of along `sheenDirection`. */
    gradientShape?: RadialGradientShape;
    constructor(config?: VMobjectConfig);
    startNewPath(point: number[]): this;
    addCubicBezier(handle1: number[], handle2: number[], anchor: number[]): this;
    addLineTo(point: number[]): this;
    /** manim parity (add_points_as_corners): APPEND straight segments through
     *  `corners` to the existing path — the primitive behind incrementally
     *  growing traces (PointWithTrace). Starts a path if none exists. */
    addPointsAsCorners(corners: number[][]): this;
    setPointsAsCorners(corners: number[][]): this;
    appendBezierPoints(pts: number[][], newSubpath?: boolean): this;
    close(): this;
    setPointsSmoothly(anchors: number[][]): this;
    makeSmooth(): this;
    makeJagged(): this;
    changeAnchorMode(mode: AnchorMode): this;
    /**
     * Round this mobject's own corners with circular arcs of the given radius,
     * tangent to both edges (Manim CE `Polygram.round_corners`, on any path). A
     * corner is an anchor between two straight segments; curved segments and the
     * ends of an open path are left alone. The arc is cut back so it uses at most
     * half of each edge.
     *
     * An array gives one radius per corner, repeated as needed. As in CE the
     * first entry of a closed path goes to its second vertex, so for a
     * `Rectangle` the order is upper left, lower left, lower right, upper right.
     * 0 leaves a corner sharp and a negative radius bends it inwards.
     */
    roundCorners(radius?: number | number[] | {
        radius: number | number[];
    }): this;
    addSmoothCurveTo(point: number[]): this;
    addQuadraticBezierCurveTo(handle: number[], anchor: number[]): this;
    getAnchors(): number[][];
    getStartAnchors(): number[][];
    getEndAnchors(): number[][];
    getAnchorsAndHandles(): [number[][], number[][], number[][], number[][]];
    getDirection(): "CW" | "CCW";
    reversePoints(): this;
    reverseDirection(): this;
    private _allCurves;
    getNthCurvePoints(n: number): number[][];
    getNthCurveFunction(n: number): (t: number) => Vec3;
    getCurveFunctions(): Array<(t: number) => Vec3>;
    getNthCurveLength(n: number, samples?: number): number;
    private _curveLength;
    getArcLength(samples?: number): number;
    getCurveFunctionsWithLengths(samples?: number): Array<[(t: number) => Vec3, number]>;
    proportionFromPoint(point: number[], samples?: number): number;
    /**
     * Make this VMobject the part from `a` to `b` (0 to 1, counted in curves) of
     * the outline of `vmobject`. The contours of an outline that has several stay
     * apart, and the part from 0 to 1 is the outline as it is, both as in CE.
     */
    pointwiseBecomePartial(vmobject: VMobject, a: number, b: number): this;
    /**
     * Return a NEW VMobject that is the [a, b] slice of this one's outline. On an
     * outline that ends where it begins, `a > b` goes through that point: from `a`
     * to the end, and on from the start to `b`. On an open one it is a point.
     */
    getSubcurve(a: number, b: number): VMobject;
    /**
     * manim parity (prepare_for_nonlinear_transform): subdivide every curve in
     * the family so applyFunction() can BEND paths instead of just moving
     * their endpoints -- a 2-anchor Line stays straight under a nonlinear map
     * until it has interior anchors to displace. Call before
     * `mob.animate.applyFunction(...)` on grids/lines (OpeningManim's warped
     * NumberPlane is the canonical use).
     */
    prepareForNonlinearTransform(nCurves?: number): this;
    insertNCurves(n: number): this;
    getSubpaths(): number[][][];
    getNumCurves(): number;
    pointFromProportion(alpha: number): number[];
    /**
     * Unit tangent of the outline at proportion `alpha` (Motion Canvas's
     * `getPointAtPercentage().tangent`): the exact cubic-bezier derivative
     * B'(t) = 3(1-t)^2(b-a) + 6(1-t)t(c-b) + 3t^2(d-c), normalized.
     */
    tangentAtProportion(alpha: number): number[];
    setFill(color: ColorLike | null, opacity?: number | null | {
        opacity?: number;
        family?: boolean;
    }, family?: boolean): this;
    setStroke(color: ColorLike | null, width?: number | {
        width?: number;
        opacity?: number;
        family?: boolean;
    } | null, opacity?: number | null, family?: boolean): this;
    setColor(color: ColorLike): this;
    setStyle(style?: {
        fillColor?: ColorLike;
        fillOpacity?: number;
        strokeColor?: ColorLike;
        strokeWidth?: number;
        strokeOpacity?: number;
        family?: boolean;
    }): this;
    /** CE `get_fill_color()`. */
    getFillColor(): Color;
    /** CE `get_fill_opacity()`. */
    getFillOpacity(): number;
    /** CE `get_stroke_color(background=False)`. */
    getStrokeColor(background?: boolean): Color;
    /** CE `get_stroke_width(background=False)`: never negative. */
    getStrokeWidth(background?: boolean): number;
    /** CE `get_stroke_opacity(background=False)`. */
    getStrokeOpacity(background?: boolean): number;
    /**
     * CE `get_style()`: this mobject's own style as a plain object. The first
     * five keys are the ones `setStyle` takes, so
     * `b.setStyle({ ...a.getStyle(), family: false })` copies fill and stroke.
     */
    getStyle(): {
        fillColor: Color;
        fillOpacity: number;
        strokeColor: Color;
        strokeWidth: number;
        strokeOpacity: number;
        backgroundStrokeColor: Color;
        backgroundStrokeWidth: number;
        backgroundStrokeOpacity: number;
        sheenFactor: number;
        sheenDirection: number[];
    };
    setOpacity(o: number): this;
    setBackgroundStroke(opts?: {
        color?: ColorLike;
        width?: number;
        opacity?: number;
        family?: boolean;
    }): this;
    /** ManimGL `set_backstroke(color=BLACK, width=3)`: {@link setBackgroundStroke} with GL's defaults, on the whole family. */
    setBackstroke(color?: ColorLike, width?: number): this;
    /** CE `set_cap_style(cap_style)`: how this mobject's own stroke ends are drawn (`"butt"`, `"round"` or `"square"`; the default is `"round"`). */
    setCapStyle(capStyle: CanvasLineCap): this;
    /** CE `get_cap_style()` (`cap_style`). */
    getCapStyle(): CanvasLineCap;
    /**
     * Draw the stroke as dashes. `lengths` is what SVG's `stroke-dasharray`
     * takes: dash, gap, dash, gap and so on, in scene units (one number is used
     * for both). `offset` is how far into that pattern the outline starts, so
     * animating it makes the dashes run: `mob.animate.setDash([0.2], 1)`.
     *
     * The lengths are measured on the mobject as it is now and grow with it when
     * it is scaled. `null`, or lengths that are all 0, make the stroke solid.
     * Applies to the whole family unless `family` is false. Drawn by the Canvas
     * and SVG renderers, which draw dashes that are too fine to be seen, or take
     * too long to draw, as a fainter solid line;
     * the 3D camera's depth buffer and the Three.js renderer
     * draw a solid line. For dashes that are mobjects of their own, use
     * `DashedVMobject`.
     */
    setDash(lengths: number | number[] | null, offset?: number, family?: boolean): this;
    /**
     * CE `match_style(vmobject, family=True)`: copy `vmobject`'s fill, stroke,
     * background stroke and sheen onto this mobject. With `family`, the direct
     * submobjects are then paired up with `vmobject`'s (the shorter list is
     * stretched to the longer, CE's `make_even`; a `vmobject` without
     * submobjects pairs with every one) and matched the same way, recursively.
     */
    matchStyle(vmobject: Mobject, family?: boolean): this;
    setSheen(factor: number, direction?: number[], family?: boolean): this;
    setSheenDirection(dir: number[], family?: boolean): this;
    /**
     * On a shape: fill and stroke with one smooth gradient across it. On a group
     * (submobjects and no points of its own): colour the family members in
     * sequence along the gradient, one flat colour each, as CE does (see
     * {@link setSubmobjectColorsByGradient}).
     */
    setColorByGradient(...colors: ColorLike[]): this;
    /**
     * Fill this mobject with colors that spread out from a point, the first one
     * innermost. The numbers are parts of the bounding box, `[0, 0]` its lower
     * left corner, so in a box that is not square the rings are ellipses.
     * `offsets` places the colors between 0 (the focus) and 1 (the rim); without
     * it they are evenly spaced. The alpha of a color counts. The fill has to be
     * visible (`fillOpacity`). For Canvas and SVG output, not for Three.js.
     */
    setRadialGradient(colors: ColorLike[], { center, radius, focus, offsets }?: {
        center?: number[];
        radius?: number;
        focus?: number[];
        offsets?: number[];
    }): this;
    scale(factor: number | {
        scaleFactor: number;
        aboutPoint?: number[];
        scaleStroke?: boolean;
        scaleRadii?: boolean;
    }, opts?: {
        aboutPoint?: number[];
        scaleStroke?: boolean;
        scaleRadii?: boolean;
    }): this;
    static _resampleSubpath(sp: number[][], nCurves: number): number[][];
    alignPointsWith(other: VMobject): this;
    /**
     * @internal Give this and `other` the same outlines, curve for curve, for a morph
     * by index. Both sides use one order: that of the outlines here, with
     * the other's put in the order that fits them. (With `alignPointsWith` on each side in turn, each one
     * keeps its own order, and the wrong outlines would meet.)
     *
     * With `matchStarts`, the closed outlines of `other` also start where that
     * brings their points nearest to those here. Returned are then the points of
     * both, here and there, as they are without that: as many, and starting where
     * they did. Null when nothing was changed for it.
     */
    _alignBoth(other: VMobject, matchStarts?: boolean): [number[][], number[][]] | null;
    /**
     * `b` in the order in which its outlines should meet those of `a`: the order
     * they have, unless that lets a hole meet an outside. (A hole and the outside
     * around it share a centre and run in opposite directions, so a morph from
     * the one to the other passes through nothing.) The order turned by some
     * places is taken when it halves the way the outlines go.
     */
    static _pairOutlines(a: number[][][], b: number[][][]): number[][][];
    static _bestSubpathRotation(a: number[][][], b: number[][][]): number[][][];
    static _growSubpath(sp: number[][], nCurves: number): number[][];
    interpolate(start: any, target: any, alpha: number): this;
    _repeatOwnPoints(count: number): void;
    _makeGroup(mobs: Mobject[]): Mobject;
    copy(options?: CopyOptions): this;
}
export declare class VGroup extends VMobject {
    constructor(...mobs: (Mobject | Mobject[])[]);
    get(i: number): Mobject;
}
//# sourceMappingURL=VMobject.d.ts.map