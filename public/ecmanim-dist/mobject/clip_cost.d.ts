import { VMobject } from "./VMobject.ts";
/** The straight sides of an outline, as [x1, y1, x2, y2, ...]. */
export declare function sidesOf(mob: VMobject): Float64Array;
export declare function boxOf(sides: Float64Array): [number, number, number, number];
/** What may still be done for one file: work, counted in sides, and pairs of sides to look at. */
export interface ClipBudget {
    work: number;
    pairs: number;
}
/**
 * Take the cost of an intersection of two outlines from `budget`: their sides,
 * and the places where any two sides meet, as each of these splits both. False,
 * and nothing taken from `work`, when there is not enough left.
 */
export declare function payForClip(a: Float64Array, b: Float64Array, budget: ClipBudget): boolean;
//# sourceMappingURL=clip_cost.d.ts.map