import type { CoordinateSpace, Insets, Rect, RectResult } from "./geometry.ts";
import type { CameraLike } from "./spaces.ts";
export type LengthUnit = "fraction" | "scene" | "px";
export type RegionName = "frame" | "title" | "action" | "caption";
/** Size of the frame the regions are laid over. `pixelWidth/Height` are only needed for `px` units. */
export interface FrameSpec {
    /** Visible frame size in scene units (a default camera shows 14.2222 x 8; see {@link frameSpecOf}). */
    width: number;
    height: number;
    pixelWidth?: number;
    pixelHeight?: number;
}
/** A region defined by per-side insets from the frame, or by an explicit rect in frame-relative units. */
export interface RegionSpec {
    units: LengthUnit;
    /** Inset from each frame edge (physical sides, positive = inward). Missing sides are 0. */
    insets?: Partial<Insets>;
    /** Explicit rect, top-left origin, Y-down, in `units` (fractions of the frame for `fraction`). Wins over `insets`. */
    rect?: Rect;
}
export interface SafeAreaSpec {
    /** Spec/preset identifier, e.g. `broadcast-90-93@1`. */
    id?: string;
    title?: RegionSpec;
    action?: RegionSpec;
    caption?: RegionSpec;
    /** Defaults to the whole frame; an inset frame models bleed or a letterbox. */
    frame?: RegionSpec;
}
/** How content overlapping an exclusion is judged. */
export interface ExclusionZone {
    id: string;
    /** Camera-space rectangle (scene units). Ignored when `keyframes` is given. */
    rect?: Rect;
    /** Moving obstacle: rect at time t is linearly interpolated between keyframes (held outside the range). */
    keyframes?: ReadonlyArray<{
        t: number;
        rect: Rect;
    }>;
    /** `exclude` removes the area from usable space; `include` restricts usable space to the union of include zones. Default `exclude`. */
    mode?: "exclude" | "include";
    /** Grow (positive) or shrink (negative) the zone by this many scene units on every side. */
    expand?: number;
    /** Active from this time (reservation). Default: always. */
    from?: number;
    /** Inactive from this time (release). Default: never. */
    to?: number;
    /** Content ids that may overlap this zone on purpose. `"*"` allows all. */
    allowOverlap?: ReadonlyArray<string>;
}
export interface SafeAreaDiagnostic {
    /** Stable machine code (same field name as every failure result). */
    reason: "invalid-region" | "empty-region" | "missing-pixel-size" | "exclusion-invalid" | "exclusion-outside-region" | "exclusions-overlap" | "region-outside-frame" | "usable-empty";
    severity: "error" | "warning" | "info";
    message: string;
    region?: RegionName;
    exclusion?: string;
}
export interface ResolvedExclusion {
    id: string;
    mode: "exclude" | "include";
    active: boolean;
    /** Rect after expansion at the resolved time, or null when inactive or invalid. */
    rect: Rect | null;
    /** Content ids allowed to overlap on purpose (`"*"` = all). */
    allowOverlap: string[];
}
export interface ResolvedSafeAreas {
    version: 1;
    /** Always camera space: centered on the visible frame, Y-up, scene units of the visible frame. */
    space: CoordinateSpace;
    time: number;
    /** The whole visible frame, centered on the camera-space origin. */
    frame: Rect;
    /** Each region, or `ok: false` with a reason (`not-specified`, or the diagnostic reason that rejected it). */
    regions: Record<RegionName, RectResult>;
    exclusions: ResolvedExclusion[];
    /** Pieces of the action region left after exclusions/includes (disjoint rectangles). */
    usable: Rect[];
    diagnostics: SafeAreaDiagnostic[];
}
/** Versioned presets. Add new versions; never change an existing one. */
export declare const SAFE_AREA_PRESETS: Readonly<Record<string, SafeAreaSpec>>;
/**
 * The frame size a camera shows right now (camera zoom and MovingCamera frame
 * zoom included), with its pixel size. Use it, or pass the camera itself to
 * {@link resolveSafeAreas}, instead of hard-coding 14.222 x 8.
 */
export declare function frameSpecOf(camera: CameraLike): FrameSpec;
/** Frame rect centered on the camera-space origin. */
export declare function frameRect(frame: FrameSpec): Rect;
/** Rect of an exclusion at time `t`, or null if inactive/invalid. */
export declare function exclusionAt(ex: ExclusionZone, t: number): ResolvedExclusion;
/** Rectangles covering `base` minus `holes` (disjoint, axis-aligned, sorted by y then x). */
export declare function subtractRects(base: Rect, holes: ReadonlyArray<Rect>): Rect[];
/**
 * Resolve named regions and exclusion zones at time `time` for a frame. Inputs are
 * never mutated; the result is frozen and independent of any solver.
 */
export declare function resolveSafeAreas(frameOrCamera: FrameSpec | CameraLike, spec: SafeAreaSpec, exclusions?: ReadonlyArray<ExclusionZone>, time?: number): ResolvedSafeAreas;
/** Result of testing a content rectangle against resolved areas. */
export interface PlacementCheck {
    /** Fully inside the frame region (the picture area; the whole frame unless `frame` is inset). */
    inFrame: boolean;
    /** Fraction of the rect's area inside the frame region (partially off-screen -> < 1). */
    frameVisibleFraction: number;
    /** `inside`: fully within region; `overflow`: crosses it (visible overflow allowed); `outside`: no overlap; `unavailable`: region undefined. */
    regions: Partial<Record<RegionName, "inside" | "overflow" | "outside" | "unavailable">>;
    /** Exclusions the rect overlaps with positive area (shared edges do not count). */
    collisions: Array<{
        id: string;
        area: number;
        intentional: boolean;
    }>;
    /**
     * Area of the rect NOT covered by the active `include` zones, or null when no
     * include zone is active. Content must lie inside the union of the include
     * zones to be ok.
     */
    outsideInclude: number | null;
    /** True when there are no unintentional collisions, the rect lies inside every active include zone and is fully inside `region`. */
    ok: boolean;
}
/**
 * Test a camera-space rect (optionally a content id for intentional-overlap exceptions)
 * against resolved areas. `region` selects which named region must contain the rect (default `action`).
 * Active `include` zones restrict where content may go; `exclude` zones collide.
 */
export declare function checkPlacement(rect: Rect, areas: ResolvedSafeAreas, opts?: {
    contentId?: string;
    region?: RegionName;
}): PlacementCheck;
//# sourceMappingURL=safe_areas.d.ts.map