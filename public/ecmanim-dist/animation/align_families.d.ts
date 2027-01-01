import type { VMobject } from "../mobject/VMobject.ts";
/** Whether every member can be copied and morphed by its points. */
export declare function isVectorFamily(root: any): boolean;
/** `m` itself, without its family. */
export declare function invisible(m: any): void;
/** The children of `a`, each with the child of `b` that it turns into, if there is one. With `grow` as `alignFamilies` pairs them. */
export declare function counterparts(a: any, b: any, grow: boolean): Array<[part: any, target: any]>;
/**
 * Give `live`, its copy `start` and `target` families of one shape. Members
 * that one side lacks are added to it, invisible. Families that have the same
 * shape already, and ones with members that are not vector outlines (raster
 * text, images), are left alone. `live` keeps the members it gets, as in CE.
 * Returns whether the families were changed; `blendRest` is needed then.
 */
export declare function alignFamilies(live: VMobject, start: VMobject, target: VMobject): boolean;
/** What `interpolate()` leaves out, for families that were aligned: at the end every member has the look of its counterpart. */
export declare function blendRest(live: VMobject, start: VMobject, target: VMobject, alphaOf: (member: any) => number): void;
//# sourceMappingURL=align_families.d.ts.map