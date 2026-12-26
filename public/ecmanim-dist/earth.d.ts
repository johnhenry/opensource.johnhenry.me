import { VGroup, VMobject } from "./mobject/VMobject.ts";
import type { VMobjectConfig } from "./mobject/VMobject.ts";
import { Circle } from "./mobject/geometry.ts";
import type { ColorLike } from "./core/types.ts";
/** Options of {@link VectorizedEarth}. */
export interface VectorizedEarthConfig {
    /** Diameter of the globe in scene units (default 2). */
    height?: number;
    /** Where the globe's center goes (default: the origin). */
    point?: number[];
    /** `[longitude, latitude]` in degrees of the place facing the viewer, east and north positive (default `[-40, 25]`, the North Atlantic). */
    view?: [number, number];
    /** Style of the land (default filled `GREEN`, no outline). */
    land?: VMobjectConfig;
    /** Style of the disc behind it (default `BLUE_C` with a `GREEN` rim 3 wide). */
    ocean?: VMobjectConfig;
    /** Short for `land: { color }`. */
    landColor?: ColorLike;
    /** Short for `ocean: { fillColor }`. */
    oceanColor?: ColorLike;
}
/**
 * The Earth as a flat drawing (ManimGL's `VectorizedEarth`): a disc and, over
 * it, the land of the hemisphere that faces the viewer, seen from far away
 * (an orthographic projection). `view` turns the globe.
 *
 * ```ts
 * import { VectorizedEarth } from "@johnhenry/ecmanim/earth";
 * const earth = new VectorizedEarth({ height: 4, view: [139.7, 35.7] }); // Tokyo in the middle
 * ```
 *
 * Coastlines: Natural Earth, 1:110m, public domain.
 */
export declare class VectorizedEarth extends VGroup {
    /** The disc. */
    ocean: Circle;
    /** The visible land: one mobject, one closed subpath per piece of coast. */
    land: VMobject;
    /** The place facing the viewer, `[longitude, latitude]` in degrees. */
    readonly view: readonly [number, number];
    constructor(config?: VectorizedEarthConfig);
    /** Partial-movie-cache fingerprint: two views can have equally many points. */
    _fingerprintExtra(): string;
}
//# sourceMappingURL=earth.d.ts.map