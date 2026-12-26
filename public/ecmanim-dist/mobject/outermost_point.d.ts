import { Mobject } from "./Mobject.ts";
/**
 * The point of `mobject` that is furthest in `direction` (a unit vector): on
 * the curves themselves, so it is on the outline of a circle too. CE takes the
 * furthest anchor, which its circles have eight of and the ones here four.
 *
 * A side that faces `direction` squarely gives its middle, and within a few
 * degrees of that the point moves on to the corner, so that the end of a line
 * does not jump when a square turns or slides past. In 3D, where the points
 * are not in one plane with `direction`, there is no such blend.
 *
 * With several parts, the point stays on the one that is furthest: it jumps to
 * the next when the direction passes the middle between them. Only when both are
 * equally far is it the middle, which can be in the gap.
 */
export declare function outermostPoint(mobject: Mobject, direction: number[]): number[];
//# sourceMappingURL=outermost_point.d.ts.map