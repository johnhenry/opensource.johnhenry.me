import type { Mobject } from "../mobject/Mobject.ts";
import type { AnchorName, CoordinateSpace, FailureCategory, Point, Rect, RectResult, Stamp } from "./geometry.ts";
import type { CameraLike } from "./spaces.ts";
export type VisibilityReason = "empty" | "transparent" | "no-paint" | "zero-size";
export interface BoundsOptions {
    /** Camera for the `projected` footprint. Omit for world-space bounds only. Synced like the renderer (detached copy). */
    camera?: CameraLike | null;
    /** Collision clearance added around the painted footprint, in scene units. Default 0. */
    clearance?: number;
    /** Include members that would not paint (opacity 0 / no fill and stroke) in ink. They still never make `visible` true. Default false. */
    includeHidden?: boolean;
    /** World-space clip rectangle (e.g. the visible window of an image or mask). Ink is intersected with it. */
    clip?: Rect | null;
    time?: number | null;
    frameIndex?: number | null;
    id?: string;
}
/** Where the object lands in frame pixels (top-left origin, Y-down), or why it cannot be placed. */
export type ProjectedBounds = {
    ok: true;
    space: CoordinateSpace;
    /** Painted envelope in px (ink + stroke + effects). Enclosing, not precise. */
    envelope: Rect;
    /** Ink-only envelope in px. */
    inkEnvelope: Rect;
    /** Part of the envelope inside the frame (`ok: false`, `off-screen`, when none of it is). */
    onScreen: RectResult;
    /** Fraction of the envelope's area that is inside the frame (1 for point-like envelopes inside). */
    visibleFraction: number;
    /** Count of sampled points that could not be projected (behind camera / near plane / non-finite). */
    unprojectable: number;
    /** True when every sampled point projected. */
    complete: boolean;
} | {
    ok: false;
    reason: "no-camera" | "nothing-painted" | "unprojectable";
    category: FailureCategory;
    detail?: string;
    message?: string;
};
export interface BoundsReport {
    version: 1;
    id: string;
    name: string;
    kind: string;
    /** World space, centered, Y-up, scene units; `time`/`frameIndex` as sampled. */
    stamp: Stamp;
    geometry: RectResult;
    ink: RectResult;
    stroke: RectResult;
    effects: RectResult;
    collision: RectResult;
    projected: ProjectedBounds;
    visible: boolean;
    visibilityReasons: VisibilityReason[];
    /** Count of family members counted / skipped as non-painting. */
    members: {
        counted: number;
        hidden: number;
    };
    /** Human-readable list of places where a number is an approximation. */
    approximations: string[];
}
/** Measure every footprint of a mobject (and its family) at the current scene state. */
export declare function measureBounds(mob: Mobject, opts?: BoundsOptions): BoundsReport;
export interface AnchorOptions {
    /** Which footprint edges/corners come from. Default `ink`. */
    basis?: "ink" | "geometry" | "stroke" | "collision";
    /** Clearance (scene units) added for the `collision` basis. Default 0. */
    clearance?: number;
    /** Number of evenly spaced sampled path anchors to return (0 = none). */
    samples?: number;
    time?: number | null;
    frameIndex?: number | null;
    id?: string;
}
export interface AnchorReport {
    version: 1;
    id: string;
    /** World space; each anchor is a world-space Point. */
    stamp: Stamp;
    /** The basis that was requested. */
    basis: "ink" | "geometry" | "stroke" | "collision";
    /** The basis actually used: differs from `basis` when the requested footprint is unavailable (see `notes`). */
    basisUsed: "ink" | "geometry" | "stroke" | "collision";
    /** Explains any fallback, and what `centroid` means. */
    notes: string[];
    anchors: Partial<Record<Exclude<AnchorName, "none">, Point>>;
    /** Anchors that could not be defined, with the reason. */
    undefinedAnchors: Array<{
        anchor: Exclude<AnchorName, "none">;
        reason: string;
    }>;
    /** Evenly spaced points along the first drawn path (by parameter), when requested. */
    pathSamples: Point[];
    degenerate: boolean;
}
/**
 * Center, edge midpoints, corners, path start/end, centroid and optional sampled
 * path anchors, each in world space. Undefined anchors (empty mobject, no path)
 * are listed with reasons instead of being invented.
 */
export declare function measureAnchors(mob: Mobject, opts?: AnchorOptions): AnchorReport;
//# sourceMappingURL=bounds.d.ts.map