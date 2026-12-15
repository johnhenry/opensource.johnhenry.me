import type { Mobject } from "../mobject/Mobject.ts";
import type { Scene } from "../scene/Scene.ts";
import type { CoordinateSpace, FailureCategory, Rect, Stamp } from "./geometry.ts";
import type { CameraLike } from "./spaces.ts";
import type { InspectReport } from "./inspect.ts";
/** One measured object handed to a solver. `rect` is in camera space (Y-up, min corner). */
export interface PlacementItem {
    id: string;
    name: string;
    rect: Rect;
    /** False for obstacles: the solver may read them but not move them. */
    movable: boolean;
}
/** Immutable input of a solver. */
export interface PlacementProblem {
    version: 1;
    stamp: Stamp;
    space: CoordinateSpace;
    /** The visible frame in camera space (centered, Y-up). */
    frame: Rect;
    /** Optional region every placed rect must stay inside (camera space). */
    safe: Rect | null;
    items: PlacementItem[];
}
export type PlacementProposal = {
    ok: true;
    placements: ReadonlyArray<{
        id: string;
        rect: Rect;
    }>;
}
/** A solver failure keeps its own `reason`, optional `category` (default `conflict`) and structured `detail`. */
 | {
    ok: false;
    reason: string;
    category?: FailureCategory;
    detail?: unknown;
    message?: string;
};
/** A placement solver: a plain, synchronous function over the structural Rect contract. */
export type PlacementSolver = ((problem: PlacementProblem) => PlacementProposal) & {
    /**
     * What identifies this solver and its options in the partial-movie cache key
     * (a string, or a function returning one). Without it the solver's source
     * text is used, which does not see closed-over options: give a solver with
     * options a fingerprint.
     */
    fingerprint?: string | (() => string);
};
export type PlacementDiagnosticReason = "unmeasurable" | "nested-targets" | "unprojectable" | "solver-failed" | "solver-threw" | "malformed-proposal" | "proposal-uncloneable" | "validation-failed" | "unknown-id" | "duplicate-id" | "fixed-item-moved" | "size-changed" | "non-finite" | "outside-frame" | "outside-safe-area" | "overlap" | "target-not-in-scene" | (string & {});
export interface PlacementDiagnostic {
    severity: "error" | "warning" | "note";
    reason: PlacementDiagnosticReason;
    category: FailureCategory;
    ids: string[];
    /** A string, or the solver's own structured detail kept as the object it sent. */
    detail?: unknown;
    message?: string;
    /** For `solver-failed`: the reason code the solver gave. */
    solverReason?: string;
}
export interface PlacementOptions {
    /** Default: `stackingSolver()`. */
    solver?: PlacementSolver;
    /** Objects measured as obstacles that the solver must not move. */
    fixed?: ReadonlyArray<Mobject>;
    camera?: CameraLike | null;
    time?: number | null;
    frameIndex?: number | null;
    /** Reject placements that leave the visible frame. Default true. */
    keepInFrame?: boolean;
    /** Camera-space region placements must stay inside. */
    safeArea?: Rect;
    /** `true` allows any overlap; a list of id pairs (`"*"` matches any id) allows those. Allowed overlaps are reported as notes. */
    allowOverlap?: boolean | ReadonlyArray<readonly [string, string]>;
    /** Override how IDs are derived. */
    ids?: (m: Mobject) => string;
}
export interface AcceptedPlacement {
    id: string;
    /** Measured camera-space rect before placement. */
    from: Rect;
    /** Accepted camera-space rect. */
    to: Rect;
    delta: {
        dx: number;
        dy: number;
    };
}
export interface PlacementPlanBody {
    version: 1;
    stamp: Stamp;
    space: CoordinateSpace;
    problem: PlacementProblem;
    /** The solver's proposal as received (null when it failed or threw). */
    proposal: PlacementProposal | null;
    /** Empty unless `ok`. */
    accepted: AcceptedPlacement[];
    /** Final camera-space rect of every movable target when `ok` (unplaced ones stay where they are). */
    layout: Array<{
        id: string;
        rect: Rect;
    }>;
    diagnostics: PlacementDiagnostic[];
    /** Layout checks of the measured scene. */
    before: InspectReport;
    /** The same checks as if the accepted placement had been applied (null unless `ok`). */
    after: InspectReport | null;
}
/**
 * A plan: `ok: true` when nothing was rejected (`accepted` may be applied), else
 * `ok: false` with the `reason` and `category` of the first error (the full list
 * is in `diagnostics`).
 */
export type PlacementPlan = PlacementPlanBody & ({
    ok: true;
} | {
    ok: false;
    reason: PlacementDiagnosticReason;
    category: FailureCategory;
    detail?: unknown;
    message?: string;
});
export type PlacementApplication = {
    ok: true;
    ids: string[];
} | {
    ok: false;
    reason: "plan-rejected" | "stale-measurement" | "unprojectable" | "apply-failed";
    category: FailureCategory;
    ids: string[];
    detail?: unknown;
    message?: string;
};
export interface StackingOptions {
    /** `vertical` stacks top to bottom (Y-up: the first item is highest); `horizontal` left to right. Default `vertical`. */
    axis?: "vertical" | "horizontal";
    /** Space between neighbours, scene units of the camera space. Default 0.2. */
    gap?: number;
    /** Cross-axis alignment. Default `center`. */
    align?: "start" | "center" | "end";
    /** Explicit order by id; movable items not listed keep their problem order after the listed ones. */
    order?: ReadonlyArray<string>;
}
/**
 * Ordered stacking: lay the movable items out in a line, in order, with a fixed
 * gap, keeping the stack centered on the centre of the items' current union.
 * Obstacles are ignored (validation reports any overlap with them). It is the
 * default, solver-free way to separate clustered labels.
 */
export declare function stackingSolver(opts?: StackingOptions): PlacementSolver;
/**
 * Measure the targets, ask the solver, validate, and return the accepted
 * geometry with diagnostics. Never mutates the scene. Deterministic: the same
 * scene state and options give the same plan.
 *
 * A target or obstacle that cannot be measured this frame (fully transparent,
 * a FadeOut at its last frame, an object behind the camera) drops out of the
 * problem with a `note`; it never rejects the others. Failures carry `reason`
 * and `category` (the table is in docs/measurement.md).
 */
export declare function planPlacement(targets: ReadonlyArray<Mobject>, opts?: PlacementOptions): PlacementPlan;
/**
 * Apply an accepted plan: all targets move or none do. Refuses a rejected plan,
 * and a stale one (any measured object, target or obstacle, moved since it was
 * measured). The camera used to convert camera-space moves defaults to the one
 * the plan was measured with.
 */
export declare function applyPlacement(plan: PlacementPlan, opts?: {
    camera?: CameraLike | null;
}): PlacementApplication;
export interface PlacementHookBase {
    time: number;
    frame: number;
    /** `applied` (new placement), `retained` (failed; last valid geometry restored), `unplaced` (failed, nothing valid yet), `empty`. */
    outcome: "applied" | "retained" | "unplaced" | "empty";
    /** IDs of the targets that were in the problem. */
    problemIds: string[];
    /** IDs implicated in the failure (empty when ok). */
    affected: string[];
    diagnostics: PlacementDiagnostic[];
    application?: PlacementApplication;
}
export type PlacementHookResult = PlacementHookBase & ({
    ok: true;
} | {
    ok: false;
    reason: PlacementDiagnosticReason;
    category: FailureCategory;
    detail?: unknown;
    message?: string;
});
export interface PlacementHookOptions extends PlacementOptions {
    /** The objects to place, or a function returning them each frame (supports replace / reparent). */
    targets: ReadonlyArray<Mobject> | (() => ReadonlyArray<Mobject>);
    fixed?: ReadonlyArray<Mobject>;
    /** Called with every result. A throw here is caught and reported as a `failed` result (`on-result-threw`); it never aborts the render. */
    onResult?: (result: PlacementHookResult) => void;
}
export type PlacementHookState = "active" | "paused" | "frozen" | "detached";
export interface PlacementHook {
    readonly state: PlacementHookState;
    /** Number of solves performed (a paused, frozen or detached hook does not count). */
    readonly evaluations: number;
    readonly lastResult: PlacementHookResult | null;
    /** Stop touching the scene; resume with {@link resume}. */
    pause(): void;
    resume(): void;
    /** Stop solving but keep holding the last accepted geometry every frame. */
    freeze(): void;
    unfreeze(): void;
    /** Evaluate now (outside the frame loop). Idempotent for an unchanged scene. */
    evaluate(): PlacementHookResult;
    /** Remove the hook. Safe to call repeatedly; later calls on the handle are no-ops. */
    detach(): void;
}
/**
 * Attach a placement hook to a scene. Each frame, after updaters, camera
 * effects and function tracks and before the `after-placement` updaters,
 * recorders and drawing, it measures the targets, solves, validates and applies
 * atomically. It settles once more after each play() segment, so the state
 * between segments is placed too. When the plan is rejected it restores the
 * last valid geometry (in WORLD space, so a camera pan does not move it) and
 * reports the affected objects. Targets that left the scene, and targets that
 * cannot be measured this frame, are dropped from that frame's problem.
 *
 * The hook writes absolute geometry each evaluation, so animations that
 * assign state each frame (play, function tracks) are unaffected; an updater
 * that integrates motion incrementally sees the placed position as its input.
 * Nothing the hook, its solver or `onResult` throws can abort the render: it
 * is reported as `ok: false` with category `failed`.
 */
export declare function attachPlacementHook(scene: Scene, opts: PlacementHookOptions): PlacementHook;
//# sourceMappingURL=placement.d.ts.map