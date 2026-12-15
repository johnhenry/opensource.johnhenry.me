/** A 2D point. Structurally identical to Constrain's and Window Algebra's `Point<T>`. */
export interface Point<T = number> {
    x: T;
    y: T;
}
/** A 2D size. */
export interface Size<T = number> {
    width: T;
    height: T;
}
/** A rectangle: minimum-coordinate corner plus size (see the module header). */
export interface Rect<T = number> extends Point<T>, Size<T> {
}
/** Per-side insets. Positive values shrink a region (or push content inward). */
export interface Insets<T = number> {
    top: T;
    right: T;
    bottom: T;
    left: T;
}
/**
 * Structural description of a coordinate space; the same label is exported by
 * Constrain and Window Algebra. A measurement's stamp carries one as `space`.
 */
export interface CoordinateSpace {
    name: string;
    units: string;
    /** `top-left`, `center`, or another named origin such as `anchor`. */
    origin: "top-left" | "center" | (string & {});
    yAxis: "down" | "up";
}
/**
 * The closed set of failure categories shared with Constrain and Window Algebra:
 * `invalid` (malformed input, wrong types, bad options), `missing` (unknown,
 * stale, removed or foreign target), `conflict` (refused by a rule, limit or
 * policy; infeasible; overlap), `failed` (internal: something threw, or a
 * dependency was unavailable).
 */
export type FailureCategory = "invalid" | "missing" | "conflict" | "failed";
/** Every failure result: `reason` is the stable code, `category` the closed set, `detail` may be structured. */
export interface Failure<D = string> {
    ok: false;
    reason: string;
    category: FailureCategory;
    detail?: D;
    message?: string;
}
/**
 * Which category each `reason` ecmanim emits belongs to (documented in
 * docs/measurement.md). A reason that is not listed (a custom solver's own
 * code, say) is `conflict` (the shared contract's default) unless the producer supplies its own category.
 */
export declare const REASON_CATEGORY: Readonly<Record<string, FailureCategory>>;
/** The category of a reason code (`conflict` when the code is not in {@link REASON_CATEGORY}). */
export declare function categoryOf(reason: string): FailureCategory;
/**
 * A rectangle that may be unavailable: `{ ok: true, rect }` or
 * `{ ok: false, reason, category, detail?, message? }` with a stable
 * machine-readable `reason`.
 */
export type RectResult = {
    ok: true;
    rect: Rect;
} | Failure;
/** `{ ok: true, rect }`. */
export declare function rectOk(rect: Rect): RectResult;
/** `{ ok: false, reason, category, detail? }`; the category comes from {@link REASON_CATEGORY}. */
export declare function rectFail(reason: string, detail?: string, message?: string): RectResult;
/** The rect of an ok result, else null. */
export declare function rectValue(r: RectResult | null | undefined): Rect | null;
/** Wrap a nullable rect, using `reason` when it is null. */
export declare function rectResult(rect: Rect | null, reason: string, detail?: string): RectResult;
/** Named coordinate spaces ecmanim converts between (see spaces.ts). */
export type SpaceName = "local" | "world" | "camera" | "frame";
/** Full description of one of ecmanim's coordinate spaces. */
export interface SpaceDescriptor extends CoordinateSpace {
    name: SpaceName;
    /** `scene` units or frame `px`. */
    units: "scene" | "px";
    /** Where (0, 0) is. `anchor` is the object's own anchor (local space only). */
    origin: "center" | "top-left" | "anchor";
    /** Direction of increasing y. */
    yAxis: "up" | "down";
    description: string;
}
export declare const SPACES: Readonly<Record<SpaceName, SpaceDescriptor>>;
/** Names of anchors a measurement can be taken at. */
export type AnchorName = "center" | "top" | "bottom" | "left" | "right" | "top-left" | "top-right" | "bottom-left" | "bottom-right" | "start" | "end" | "centroid" | "baseline-start" | "none";
/**
 * Everything needed to interpret a number: the coordinate space (name, units,
 * origin, axis direction), anchor and sample time. Attach it to any geometry
 * you hand to another system.
 */
export interface Stamp {
    /** Stable object ID (same object -> same ID across samples). */
    id: string;
    space: CoordinateSpace;
    /** Which anchor a point refers to (`none` for pure rectangles). */
    anchor: AnchorName;
    /** Scene time in seconds at sampling, or null when sampled outside a scene. */
    time: number | null;
    /** Rendered frame index at sampling, when known. */
    frameIndex: number | null;
}
/** An immutable value plus the stamp that says what its numbers mean. */
export interface Measured<T> extends Stamp {
    value: T;
}
/** Build a stamp for `space`. */
export declare function makeStamp(id: string, space: SpaceName, extra?: {
    anchor?: AnchorName;
    time?: number | null;
    frameIndex?: number | null;
}): Stamp;
/** Recursively freeze plain data so measurements cannot be mutated by a consumer. */
export declare function freezeDeep<T>(value: T): T;
/** Rect from min/max corners. Tolerates swapped corners. */
export declare function rectFromMinMax(minX: number, minY: number, maxX: number, maxY: number): Rect;
export declare function rectRight(r: Rect): number;
/** Largest y (top edge in a Y-up space, bottom edge in a Y-down space). */
export declare function rectMaxY(r: Rect): number;
export declare function rectCenter(r: Rect): Point;
export declare function rectArea(r: Rect): number;
/** True when the rect has no positive area (zero or negative size, or non-finite). */
export declare function rectIsEmpty(r: Rect): boolean;
/** Smallest rect containing every input. Returns null for no (finite) input. */
export declare function unionRects(rects: ReadonlyArray<Rect | null | undefined>): Rect | null;
/** Intersection, or null when the rects do not overlap (touching edges give a zero-size rect). */
export declare function intersectRects(a: Rect, b: Rect): Rect | null;
/** Overlap area of two rects. */
export declare function overlapArea(a: Rect, b: Rect): number;
/** True when `inner` lies entirely inside `outer` (shared edges count as inside). */
export declare function rectContains(outer: Rect, inner: Rect, eps?: number): boolean;
/** Grow a rect by the same amount on every side (negative shrinks; never below zero size). */
export declare function expandRect(r: Rect, by: number): Rect;
/**
 * Shrink a rect by per-side insets in PHYSICAL terms. `top`/`bottom` mean the
 * visually upper and lower edge, so the result depends on the axis direction:
 * pass `yAxis: "up"` (world/camera) or `"down"` (output). Negative insets
 * expand. The result's size is clamped at zero (an over-inset region becomes
 * empty at its center-ward collapse point).
 */
export declare function insetRect(r: Rect, insets: Partial<Insets>, yAxis: "up" | "down"): Rect;
/** The four corners of a rect, counter-clockwise from the min corner. */
export declare function rectCorners(r: Rect): Point[];
/** Bounding rect of points. Null for no finite points. */
export declare function rectFromPoints(points: ReadonlyArray<Point>): Rect | null;
/**
 * Convert a Y-up, center-or-any-origin rect to a top-left, Y-down rect (the
 * convention of Constrain and Window Algebra). `frame` is the Y-up rect that
 * becomes the new origin region: its top-left corner becomes (0, 0).
 * Example: for the default 14.222 x 8 scene, pass
 * `{ x: -7.111, y: -4, width: 14.222, height: 8 }`.
 */
export declare function toTopLeftYDown(rect: Rect, frame: Rect): Rect;
/** Inverse of {@link toTopLeftYDown}. */
export declare function fromTopLeftYDown(rect: Rect, frame: Rect): Rect;
/** Point flavor of {@link toTopLeftYDown}. */
export declare function pointToTopLeftYDown(p: Point, frame: Rect): Point;
/**
 * Stable ID for a mobject: `ClassName#numericId`. Built from the class name
 * and the mobject's own numeric ID, never from the mutable `name` property, so
 * renaming an object cannot change its ID.
 */
export declare function mobjectId(mob: {
    id?: number;
    constructor?: {
        name?: string;
    };
}): string;
//# sourceMappingURL=geometry.d.ts.map