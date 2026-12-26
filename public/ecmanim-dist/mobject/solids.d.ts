import { VMobject, VGroup } from "./VMobject.ts";
import type { VMobjectConfig } from "./VMobject.ts";
import { Surface } from "./surface.ts";
import type { SurfaceConfig } from "./surface.ts";
/** Options of {@link SurfaceMesh}. */
export interface SurfaceMeshConfig extends VMobjectConfig {
    /** Lines along u and along v: `[21, 11]` is 21 lines of constant u and 11 of constant v (the default). */
    resolution?: [number, number];
    /** How far the lines are lifted off the surface, in scene units (default 0.01). */
    normalNudge?: number;
}
/**
 * A wireframe over any `Surface` (ManimGL's `SurfaceMesh`): smooth curves of
 * constant u, then of constant v. It is built from the surface as it is now
 * (moved, scaled, turned); it does not follow later changes.
 */
export declare class SurfaceMesh extends VGroup {
    uvSurface: Surface;
    resolution: [number, number];
    normalNudge: number;
    constructor(surface: Surface, config?: SurfaceMeshConfig);
    private _grid;
}
/** A flat disk in the xy-plane as a `Surface` (ManimGL's `Disk3D`): u is the radius, v the angle. No face strokes unless given. */
export declare class Disk3D extends Surface {
    constructor(config?: SurfaceConfig);
}
/** A flat square in the xy-plane as a `Surface` (ManimGL's `Square3D`). */
export declare class Square3D extends Surface {
    constructor(config?: SurfaceConfig);
}
/** Options of {@link VGroup3D}. */
export interface VGroup3DConfig {
    /** Shade each flat face by its direction to the light (default true). */
    shade?: boolean;
    /** Direction to the light (default: the same upper-left light as `Surface`). */
    lightDirection?: number[];
}
/**
 * A `VGroup` of flat faces that belong to one solid (ManimGL's `VGroup3D`): each
 * filled face is shaded by its direction, like a `Box`. The last argument may be
 * a `VGroup3DConfig`.
 */
export declare class VGroup3D extends VGroup {
    shade: boolean;
    lightDirection: number[];
    constructor(...args: Array<VMobject | VMobject[] | VGroup3DConfig>);
    /** Shade the faces again, after changing them or the light. A face recolored since is shaded from its new color. */
    applyShading(lightDirection?: number[]): this;
}
/** Options of {@link VCube}. */
export interface VCubeConfig extends VMobjectConfig, VGroup3DConfig {
    sideLength?: number;
}
/** A cube of six square VMobject faces (ManimGL's `VCube`): opaque, no stroke, `BLUE_D`. */
export declare class VCube extends VGroup3D {
    constructor(config?: VCubeConfig);
}
/** Options of {@link VPrism}. */
export interface VPrismConfig extends VCubeConfig {
    width?: number;
    height?: number;
    depth?: number;
}
/** A box of six VMobject faces, `width` x `height` x `depth` (default 3 x 2 x 1; ManimGL's `VPrism`). */
export declare class VPrism extends VCube {
    constructor(config?: VPrismConfig);
}
/** Options of {@link Prismify}. */
export interface PrismifyConfig extends VGroup3DConfig {
    /** How far to extrude (default 1). */
    depth?: number;
    /** Which way to extrude (default `IN`, away from the viewer). */
    direction?: number[];
    /** Straight pieces per curved segment of the outline (default 8). */
    curveSegments?: number;
}
/**
 * A flat shape extruded into a solid (ManimGL's `Prismify`): the shape, a copy of
 * it `depth` away along `direction`, and one wall per straight piece of its
 * outline. Works on a shape with holes, on curves (cut into `curveSegments`
 * pieces) and on a whole group such as an `SVGMobject` or `VText`. Walls and
 * ends take the style of the part they come from.
 */
export declare class Prismify extends VGroup3D {
    constructor(shape: VMobject, config?: PrismifyConfig);
}
//# sourceMappingURL=solids.d.ts.map