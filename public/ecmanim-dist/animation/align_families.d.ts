import type { VMobject } from "../mobject/VMobject.ts";
/**
 * Give `live`, its copy `start` and `target` families of one shape. Members
 * that one side lacks are added to it, invisible. Families that have the same
 * shape already, and ones with members that are not vector outlines (raster
 * text, images), are left alone. `live` keeps the members it gets, as in CE.
 * Returns whether the families were changed; `blendRest` is needed then.
 */
export declare function alignFamilies(live: VMobject, start: VMobject, target: VMobject): boolean;
/** What `interpolate()` leaves out, for families that were aligned: at the end every member has the look of its counterpart. */
export declare function blendRest(live: VMobject, start: VMobject, target: VMobject, alpha: number): void;
//# sourceMappingURL=align_families.d.ts.map