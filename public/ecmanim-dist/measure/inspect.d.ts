import type { Mobject } from "../mobject/Mobject.ts";
import type { CoordinateSpace, Point, Rect, RectResult, Stamp } from "./geometry.ts";
import type { CameraLike } from "./spaces.ts";
export type InspectCheck = "cut" | "off-screen" | "text-overlap" | "small-text" | "crossing" | "covered";
export type InspectSeverity = "error" | "warning" | "note";
/** One painted member of a non-text object, flattened to polylines in camera space. */
export interface ShapePath {
    /** Draw order across the whole frame (text and shapes share one counter); later paints on top. */
    order: number;
    stroke: boolean;
    fill: boolean;
    /** Fill is (nearly) opaque, so it hides what is drawn before it. */
    fillOpaque: boolean;
    /** Part of a grid (NumberPlane and the like): ignored by `crossing`. */
    grid: boolean;
    /** Flattened subpaths, camera space (scene units, Y-up). Curves are sampled; points that cannot be projected split a subpath. */
    subpaths: Point[][];
}
export interface InspectItem {
    id: string;
    name: string;
    kind: string;
    isText: boolean;
    /** Painted footprint in camera space (visible-frame scene units, Y-up); `ok: false` with a reason when it cannot be placed (e.g. behind the camera). */
    rect: RectResult;
    /** Text only: ink (or estimated layout) in camera space. */
    textRect: RectResult;
    /** Text only: em size in px at 1080p reference height, measured through the camera (null when it cannot be). */
    emPx1080: number | null;
    /** Text measurement was provisional. */
    provisional: boolean;
    /** False when some sampled points could not be projected, so `rect` covers only part of the item. */
    complete: boolean;
    /** Optional author-facing location, e.g. `scene.ts:42`. */
    source: string | null;
    /** Draw order of the item's first painted node (later paints on top). */
    order: number;
    /** Painted paths for `crossing` / `covered` (non-text items only; null for text). */
    shape: {
        paths: ShapePath[];
        complete: boolean;
    } | null;
}
/** An object the snapshot could not measure, with the reason. */
export interface OmittedItem {
    id: string;
    name: string;
    reason: string;
    detail?: string;
}
export interface FrameSnapshot {
    version: 1;
    stamp: Stamp;
    /** Camera-space frame: the CURRENT visible frame, centered. */
    frame: Rect;
    /** The camera had been moved (pan, zoom, roll, tilt, effects or a frame mobject). */
    cameraMoved: boolean;
    pixelWidth: number;
    pixelHeight: number;
    items: InspectItem[];
    /** Objects that were not measured (invisible, transparent, empty), with reasons. */
    omitted: OmittedItem[];
}
export interface InspectOptions {
    /** Camera to project through (synced like the renderer; never written). Default: a plain 1920x1080 camera. */
    camera?: CameraLike | null;
    time?: number | null;
    frameIndex?: number | null;
    /**
     * Overshoot allowed past a frame edge, in scene units of a DEFAULT (8-high)
     * frame. It is scaled by visible-frame height / 8, so it means the same number
     * of pixels at any camera or frame zoom. Default 0.02.
     */
    cutTolerance?: number;
    /** Overlap threshold as a fraction of the smaller text box. Default 0.05. */
    overlapFraction?: number;
    /** Minimum em size in px at 1080p. Default 20. */
    minTextPx?: number;
    /**
     * `crossing`: the text box is shrunk by this much on every side before a line
     * counts as crossing it (scene units of an 8-high frame, scaled with the
     * frame like `cutTolerance`), so an underline or a box edge that only touches
     * the ink is not reported. Default 0.02.
     */
    crossingTolerance?: number;
    /** `covered`: fraction of a text's 7x7 sample points a later opaque fill may hide. Default 0.3. */
    coveredFraction?: number;
    /** Pairs of ids that overlap on purpose (reported under `suppressed`). `"*"` matches any id. */
    intentionalOverlaps?: ReadonlyArray<readonly [string, string]>;
    /** Scoped suppressions: skip a check for these ids (reported under `suppressed`). */
    suppress?: ReadonlyArray<{
        check: InspectCheck;
        ids?: ReadonlyArray<string>;
        reason?: string;
    }>;
    /** Map id -> `file:line`, e.g. captured at construction. Falls back to `mob._source`. */
    locations?: ReadonlyMap<string, string> | Record<string, string>;
    /** Override how object IDs are derived (default: `mobjectId`, `ClassName#n`). Used for every reported id. */
    ids?: (m: Mobject) => string;
}
export interface InspectProblem {
    /** Stable key: check + sorted object IDs. Same problem -> same key across frames. */
    key: string;
    check: InspectCheck;
    severity: InspectSeverity;
    message: string;
    objects: Array<{
        id: string;
        name: string;
        source: string | null;
    }>;
    /** Space the bounds are in (always camera space for now). */
    space: CoordinateSpace;
    time: number | null;
    frame: number | null;
    bounds: Rect[];
    threshold: number;
    evidence: Record<string, number | string | boolean | null>;
}
/** An item (or a check on it) that was not evaluated, with the reason. */
export interface SkippedItem {
    id: string;
    name: string;
    /** The check that could not run, or `all` when the item was not measured at all. */
    check: InspectCheck | "all";
    reason: string;
    detail?: string;
}
export interface InspectReport {
    version: 1;
    stamp: Stamp;
    space: CoordinateSpace;
    frameRect: Rect;
    problems: InspectProblem[];
    suppressed: Array<{
        key: string;
        check: InspectCheck;
        reason: string;
        objects: string[];
    }>;
    /** Checks that are not implemented at all. */
    skipped: Array<{
        check: InspectCheck;
        reason: string;
    }>;
    /** Objects or per-object checks that could not be evaluated (invisible, behind the camera, partly unprojectable...). */
    skippedItems: SkippedItem[];
    /** Report-level remarks, e.g. that the camera had been moved. */
    notes: string[];
    /** True when no `error` problems remain. */
    ok: boolean;
    counts: {
        error: number;
        warning: number;
        note: number;
    };
}
/** Measure a frame's contents once, into an immutable snapshot (camera space, Y-up). */
export declare function snapshotFrame(mobjects: ReadonlyArray<Mobject>, opts?: InspectOptions): FrameSnapshot;
/** Evaluate the layout checks over a snapshot. Pure. */
export declare function runChecks(snap: FrameSnapshot, opts?: InspectOptions): InspectReport;
/** Snapshot then check, in one call. */
export declare function inspectFrame(mobjects: ReadonlyArray<Mobject>, opts?: InspectOptions): InspectReport;
/** Inspect a scene's current state (live mobjects, camera, time, frame count). */
export declare function inspectScene(scene: {
    mobjects: Mobject[];
    camera?: CameraLike | null;
    time?: number;
    frameCount?: number;
}, opts?: InspectOptions): InspectReport;
/** A proposed correction: move the object by (dx, dy) camera-space scene units. Nothing in the scene is touched. */
export interface ProposedCorrection {
    id: string;
    dx?: number;
    dy?: number;
}
/**
 * Re-run the checks on the same snapshot as if `corrections` had been applied.
 * Items are translated in the measurements only, so the scene is untouched.
 */
export declare function reinspect(snap: FrameSnapshot, corrections: ReadonlyArray<ProposedCorrection>, opts?: InspectOptions): InspectReport;
//# sourceMappingURL=inspect.d.ts.map