import { Mobject } from "./Mobject.ts";
import type { MobjectConfig, BoundingBox } from "./Mobject.ts";
import { Color } from "../core/color.ts";
import type { ColorLike } from "../core/types.ts";
/** Configuration for {@link DotCloud}. */
export interface DotCloudConfig extends MobjectConfig {
    /** Radius of every dot, in scene units. Default 0.05 (ManimGL's default). */
    radius?: number;
    /** One radius per dot; see {@link DotCloud.setRadii}. Overrides `radius`. */
    radii?: number[];
    /** One colour per dot; see {@link DotCloud.setColors}. Overrides `color`. */
    colors?: ColorLike[];
    /** Above 0 the dots fade out towards their rim, as ManimGL's `glow_factor`: opacity times (1 - r)^glowFactor. Default 0. */
    glowFactor?: number;
}
/** Options for {@link DotCloud.toGrid}. */
export interface DotCloudGridOptions {
    /** Layers along z. Default 1. */
    nLayers?: number;
    /** Gap between neighbouring dots as a multiple of the dot diameter, for all three directions. */
    buffRatio?: number;
    /** As `buffRatio`, horizontal only. Default 1. */
    hBuffRatio?: number;
    /** As `buffRatio`, vertical only. Default 1. */
    vBuffRatio?: number;
    /** As `buffRatio`, between layers only. Default 1. */
    dBuffRatio?: number;
    /** Height the finished grid is scaled to (dots included), or `null` to keep the dot size. Default 6. */
    height?: number | null;
}
/** One dot as a renderer draws it: pixel centre, pixel radius, colour and alpha. */
export interface ProjectedDot {
    x: number;
    y: number;
    r: number;
    color: Color;
    alpha: number;
}
/**
 * @internal How a glowing or shaded dot is filled: circles around
 * `at` (from the center, y down) that grow to `radius`. Both are in radii of
 * the dot, and the dot's outline cuts the circles off.
 */
export interface DotGradient {
    at: [number, number];
    radius: number;
    stops: Array<{
        offset: number;
        color: Color;
        alpha: number;
    }>;
}
/**
 * Many dots as one mobject (ManimGL's `DotCloud`).
 *
 * ```ts
 * const cloud = new DotCloud(points, { radius: 0.04, color: BLUE });
 * cloud.setColors([BLUE, RED]);              // a gradient along the points
 * const grid = new DotCloud().toGrid(20, 30); // 600 dots
 * ```
 *
 * `points` holds the centres, so `shift`, `rotate`, `applyFunction` and
 * `.animate` move the dots as they move any mobject's points. The radius is in
 * scene units: under a 3D camera a dot further away is drawn smaller.
 */
export declare class DotCloud extends Mobject {
    /** @internal Renderer dispatch flag. */
    _isDotCloud: boolean;
    /** One radius for every dot (length 1), or one per dot. */
    radii: number[];
    /** One colour per dot, or `null` when every dot has the mobject's colour. */
    dotColors: Color[] | null;
    /** See {@link DotCloudConfig.glowFactor}. */
    glowFactor: number;
    /** Reflectiveness, gloss and shadow of {@link DotCloud.make3d}, or `null` for flat dots. */
    shading: [number, number, number] | null;
    constructor(points?: number[][], config?: DotCloudConfig);
    /** How many dots there are. */
    getNumPoints(): number;
    /** Replace the centres (ManimGL `set_points`). Per-dot radii and colours are stretched to the new count. */
    setPoints(points: number[][]): this;
    /** The radius of dot `i`. */
    radiusAt(i: number): number;
    /**
     * Give each dot its own radius (ManimGL `set_radii`). A list shorter or
     * longer than the dots is stretched over them, blending between
     * neighbours, so `[0.02, 0.1]` grows along the cloud.
     */
    setRadii(radii: number[]): this;
    /** The radii, one per dot (ManimGL `get_radii`). */
    getRadii(): number[];
    /** One radius for every dot (ManimGL `set_radius`). */
    setRadius(radius: number): this;
    /** The largest radius (ManimGL `get_radius`). */
    getRadius(): number;
    /** Multiply every radius (ManimGL `scale_radii`). */
    scaleRadii(factor: number): this;
    /** ManimGL `set_glow_factor`: 0 for plain dots; the larger, the smaller the bright core. */
    setGlowFactor(glowFactor: number): this;
    /** ManimGL `get_glow_factor`. */
    getGlowFactor(): number;
    /**
     * ManimGL `make_3d(reflectiveness, gloss, shadow)`: draw the dots as balls lit
     * from the upper left. It is a gradient that imitates ManimGL's light, and it
     * does not show on dots that glow. The light stays at the upper left of the
     * picture; it does not follow a 3D camera. The dots do not hide what is behind them
     * by depth; draw order decides, as for every mobject that is not a surface.
     */
    make3d({ reflectiveness, gloss, shadow }?: {
        reflectiveness?: number;
        gloss?: number;
        shadow?: number;
    }): this;
    /** @internal The fill of a dot, or `null` when it is one flat color. */
    _dotGradient(color: Color, alpha: number): DotGradient | null;
    /** The colour of dot `i`. */
    colorAt(i: number): Color;
    /**
     * Give each dot its own colour. A list shorter or longer than the dots is
     * stretched over them, blending between neighbours, so two colours make a
     * gradient along the cloud (as a colour list does in ManimGL's `set_color`).
     */
    setColors(colors: ColorLike[]): this;
    /** The colours, one per dot. */
    getColors(): Color[];
    /** One colour for every dot; drops any per-dot colours. */
    setColor(color: ColorLike): this;
    /**
     * Replace the dots with an `nRows` by `nCols` (by `nLayers`) grid, centred
     * on the origin (ManimGL `to_grid`). Dot 0 is bottom-left; the index runs
     * along a row, then up the rows, then through the layers. Neighbours are
     * `diameter * (1 + buffRatio)` apart, then the whole grid, dots included, is
     * scaled to `height`.
     */
    toGrid(nRows: number, nCols: number, options?: DotCloudGridOptions): this;
    /** The box around the dots, radii included (as ManimGL's does). */
    getBoundingBox(): BoundingBox;
    /**
     * Scale the centres and, unless `scaleRadii` is false, the radii with them
     * (ManimGL `scale(scale_factor, scale_radii=True)`). A per-axis factor
     * stretches the centres only.
     */
    scale(factor: number | number[] | {
        scaleFactor: number | number[];
        aboutPoint?: number[];
        scaleRadii?: boolean;
    }, opts?: {
        aboutPoint?: number[];
        scaleRadii?: boolean;
    }): this;
    /** @internal Called by the `scale()` of this cloud, and of a group it is in. */
    _scaleRadii(factor: number): void;
    copy(): this;
    interpolate(start: Mobject, target: Mobject, alpha: number): this;
    /** @internal What the scene's content fingerprint cannot see from the points alone. */
    _fingerprintExtra(): string;
    /**
     * @internal The dots as a renderer draws them, in draw order: projected by
     * `camera`, with the radius in pixels at each dot's own depth. Under a 3D
     * camera the far dots come first.
     */
    _projectDots(camera: {
        toPixel(p: number[]): [number, number];
        projectionDepth?: (p: number[]) => number;
    }): ProjectedDot[];
}
/** ManimGL `TrueDot`: a {@link DotCloud} of one dot. `new TrueDot(p, { radius: 0.5 }).make3d()` is a ball. */
export declare class TrueDot extends DotCloud {
    constructor(center?: number[], config?: DotCloudConfig);
}
/** ManimGL `GlowDots`: a {@link DotCloud} that glows. Yellow, radius 0.2 and `glowFactor` 2 by default. */
export declare class GlowDots extends DotCloud {
    constructor(points?: number[][], config?: DotCloudConfig);
}
/** ManimGL `GlowDot`: one dot of {@link GlowDots}. */
export declare class GlowDot extends GlowDots {
    constructor(center?: number[], config?: DotCloudConfig);
}
//# sourceMappingURL=dot_cloud.d.ts.map