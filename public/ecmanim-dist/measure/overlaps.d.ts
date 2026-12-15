import type { Point, Rect } from "./geometry.ts";
/**
 * Liang-Barsky: the part of the segment a->b inside the closed box, as
 * parameters [t0, t1] along the segment, or null when it misses the box.
 */
export declare function clipSegmentToRect(a: Point, b: Point, r: Rect): [number, number] | null;
/** Even-odd point-in-polygon over several (implicitly closed) subpaths. */
export declare function pointInSubpathsEvenOdd(pt: Point, subpaths: ReadonlyArray<ReadonlyArray<Point>>): boolean;
/** Axis-aligned bounds of subpaths (null when empty). */
export declare function subpathsBounds(subpaths: ReadonlyArray<ReadonlyArray<Point>>): Rect | null;
//# sourceMappingURL=overlaps.d.ts.map