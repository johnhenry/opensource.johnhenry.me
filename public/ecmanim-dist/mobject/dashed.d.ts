import { VMobject, VGroup } from "./VMobject.ts";
import type { VMobjectConfig } from "./VMobject.ts";
export interface DashedVMobjectConfig extends VMobjectConfig {
    /** How many dashes, at most 10,000. Default 15. */
    numDashes?: number;
    /** How much of the outline is drawn, 0 to 1. Default 0.5. */
    dashedRatio?: number;
    /** Move the dashes along the outline; 1 is one dash and the gap after it. Default 0. */
    dashOffset?: number;
    /**
     * Default true: the dashes are equally long. False: they cover equal parts of
     * the outline's parameter, so a long curve has longer dashes than a short one.
     */
    equalLengths?: boolean;
}
/**
 * Any outline as dashes (CE `DashedVMobject`). Each dash is a submobject with
 * the stroke of `vmobject`, which is not changed.
 *
 * On a closed outline the last gap comes before the first dash; an open one
 * starts and ends with a dash. A style in `config` wins over `vmobject`'s.
 */
export declare class DashedVMobject extends VMobject {
    numDashes: number;
    dashedRatio: number;
    constructor(vmobject: VMobject, config?: DashedVMobjectConfig);
}
/**
 * The curves of an outline as separate submobjects (CE `CurvesAsSubmobjects`),
 * for example to colour a graph along its length:
 * `new CurvesAsSubmobjects(graph).setSubmobjectColorsByGradient(BLUE, RED)`.
 */
export declare class CurvesAsSubmobjects extends VGroup {
    constructor(vmobject: VMobject);
    /** The point at proportion `alpha` of the total length of the curves. */
    pointFromProportion(alpha: number): number[];
}
//# sourceMappingURL=dashed.d.ts.map