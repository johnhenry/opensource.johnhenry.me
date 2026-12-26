/** What `VMobject.setDash()` stores. Treat it as read-only: set another one instead of changing it. */
export interface StrokeDash {
    /** Dash, gap, dash, gap, ... as parts of the length of the whole outline. An even number of entries. */
    readonly pattern: readonly number[];
    /** Where in the pattern the outline starts, in the same measure. */
    readonly offset: number;
}
/** The most dashes one outline may have; more could not be told apart, and take long to draw. */
export declare const MAX_DASHES = 10000;
/** What is left of a frame's time for dashes. A renderer makes a new one for every frame. */
export interface DashBudget {
    left: number;
}
export declare const newDashBudget: () => DashBudget;
/** Length of all subpaths together, measured after `project`. `samples` straight pieces per curve; `count` can count a piece in part. */
export declare function outlineLength(subpaths: number[][][], samples?: number, project?: (p: number[]) => number[], count?: (from: number[], to: number[], length: number) => number): number;
/** Whether an SVG viewer would dash with these lengths: finite, none negative, not all 0. */
export declare function isDashPattern(lengths: readonly number[]): boolean;
/** `lengths` on an outline `total` long, or null for a solid line. An odd list is used twice over, as in SVG. */
export declare function makeStrokeDash(lengths: readonly number[], offset: number, total: number): StrokeDash | null;
/** How many dashes an outline has. */
export declare function dashCount(dash: StrokeDash): number;
/** Between two dashes of the same kind; between a dashed and a solid line, the first one until the end. */
export declare function lerpStrokeDash(a: StrokeDash | undefined, b: StrokeDash | undefined, alpha: number): StrokeDash | undefined;
/** Where and how a stroke is drawn, for `dashInPixels`. */
export interface DashView {
    /** From the scene to pixels. */
    project(p: number[]): number[];
    /** Size of the picture. */
    width: number;
    height: number;
    /** Size of what is drawn on, when that is not the whole picture. */
    canvas?: {
        width: number;
        height: number;
    };
    /** What this frame has left for dashes; lowered by what this stroke takes. */
    budget: DashBudget;
}
/**
 * The dash of `mob` in pixels, for a stroke `width` pixels wide that starts at
 * `start` (0 to 1, by curves) of the outline. Null for a solid line. Dashes
 * that are too fine to be seen, or that take too long to draw, are a solid line
 * too: `{ share }`, to be drawn that much fainter, as what they cover on average.
 */
export declare function dashInPixels(mob: {
    strokeDash?: StrokeDash;
    lineCap?: string;
    _straightPath?: boolean;
    getSubpaths(): number[][][];
}, view: DashView, width: number, start?: number): {
    lengths: number[];
    offset: number;
} | {
    share: number;
} | null;
/** The miter limit to draw with; undefined for the renderer's own. A limit below 1 means nothing. */
export declare function drawnMiterLimit(mob: {
    miterLimit?: number;
}): number | undefined;
/**
 * @internal Whether a stroke needs its subpaths closed where they come back to
 * their start, so that this corner is drawn like the others. Round caps and
 * joins look the same without it, and what is only partly drawn stays open.
 */
export declare function closesCorners(mob: {
    lineCap?: string;
    lineJoin?: string;
}, proportion: number, startProportion: number): boolean;
/**
 * @internal Whether subpath `i` of `count` is a closed one. Shapes read from a
 * file say so themselves (`_closed`); of others, one that ends where it began is.
 */
export declare function comesBack(mob: {
    _closed?: readonly boolean[];
}, subpath: number[][], i: number, count: number): boolean;
//# sourceMappingURL=stroke_dash.d.ts.map