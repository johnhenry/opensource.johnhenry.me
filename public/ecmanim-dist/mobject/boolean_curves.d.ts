import type { VMobject } from "./VMobject.ts";
/** The four operations as polygon-clipping names them. */
export type BooleanOp = "union" | "intersection" | "difference" | "xor";
/**
 * Run a boolean operation on the outlines of `mobs` (z is dropped) and return
 * the result's closed subpaths as cubic point lists, plus whether all of them
 * are straight.
 */
export declare function booleanCurves(op: BooleanOp, mobs: VMobject[], clipper: any): {
    subpaths: number[][][];
    straight: boolean;
};
//# sourceMappingURL=boolean_curves.d.ts.map