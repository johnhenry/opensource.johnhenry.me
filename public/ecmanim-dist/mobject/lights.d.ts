import { Mobject } from "./Mobject.ts";
import type { CopyOptions, MobjectConfig } from "./Mobject.ts";
import type { ColorLike } from "../core/types.ts";
export type LightType = "ambient" | "sun" | "point" | "spot";
export interface LightConfig extends MobjectConfig {
    /** Light colour. Default white. */
    color?: ColorLike;
    /** Brightness, passed to Three.js as the light's `intensity`. */
    intensity?: number;
}
/** Base class of the light mobjects. Not drawn; read by the Three.js renderer. */
export declare class LightMobject extends Mobject {
    /** Marks a light for the renderers. */
    readonly _isLight = true;
    lightType: LightType;
    intensity: number;
    /** Where the light is, in world coordinates. Unused by `AmbientLight`. */
    position: [number, number, number];
    /** The point a `SunLight` / `SpotLight` shines toward. */
    lookAt: [number, number, number];
    constructor(lightType: LightType, config: LightConfig, defaults: {
        intensity: number;
        position: number[];
    });
    setIntensity(intensity: number): this;
    getPosition(): [number, number, number];
    setPosition(position: number[]): this;
    /** Aim the light at a point (`SunLight`, `SpotLight`). */
    pointAt(target: number[]): this;
    getBoundingBox(): {
        min: number[];
        max: number[];
    };
    applyToPoints(fn: (p: number[]) => number[]): this;
    applyPointsFunctionAboutPoint(fn: (points: number[][]) => number[][], aboutPoint?: number[]): this;
    copy(options?: CopyOptions): this;
    /** Blend colour (base class), intensity, position and aim, so `.animate` and `Transform` work on a light. */
    interpolate(start: any, target: any, alpha: number): this;
}
export interface AmbientLightConfig extends LightConfig {
}
/** Even light from every direction. Default intensity 0.35 (the renderer's default ambient level). */
export declare class AmbientLight extends LightMobject {
    constructor(config?: AmbientLightConfig);
}
export interface SunLightConfig extends LightConfig {
    /** Where the light comes from; it shines from here toward `lookAt`. Default `[-1, -1, 1]` normalised (the renderer's default light). */
    position?: number[];
    /** The direction the light travels. Sets `position` to the point 10 units back along it from `lookAt`. */
    direction?: number[];
    /** The point the light shines toward. Default the origin. */
    lookAt?: number[];
}
/** A directional light: parallel rays, like the sun (Three.js `DirectionalLight`). Default intensity 1. */
export declare class SunLight extends LightMobject {
    constructor(config?: SunLightConfig);
    /** Aim by direction of travel: the light sits 10 units back along it from `lookAt`. */
    setDirection(direction: number[]): this;
}
export interface PointLightConfig extends LightConfig {
    /** Where the light is. Default `[0, 0, 3]`. */
    position?: number[];
    /** Range of the light; 0 (default) means no limit. */
    distance?: number;
    /** How fast the light dims with distance. Default 2 (physically based). */
    decay?: number;
}
/** A light that shines in all directions from one point (Three.js `PointLight`). Default intensity 1. */
export declare class PointLight extends LightMobject {
    distance: number;
    decay: number;
    constructor(config?: PointLightConfig);
    interpolate(start: any, target: any, alpha: number): this;
}
export interface SpotLightConfig extends PointLightConfig {
    /** The point the cone is aimed at. Default the origin. */
    lookAt?: number[];
    /** Half-angle of the cone, radians, up to PI / 2. Default PI / 6. */
    angle?: number;
    /** Share of the cone that fades out at the edge, 0 to 1. Default 0. */
    penumbra?: number;
}
/** A cone of light from one point toward `lookAt` (Three.js `SpotLight`). Default intensity 1. */
export declare class SpotLight extends LightMobject {
    distance: number;
    decay: number;
    angle: number;
    penumbra: number;
    constructor(config?: SpotLightConfig);
    interpolate(start: any, target: any, alpha: number): this;
}
//# sourceMappingURL=lights.d.ts.map