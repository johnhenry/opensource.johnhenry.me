import type { FailureCategory, Point, Rect, Size } from "./geometry.ts";
import type { PlacementProblem, PlacementSolver } from "./placement.ts";
export interface TopLeftItem {
    id: string;
    name: string;
    /** Top-left corner, Y-down, in container units. */
    rect: Rect;
    movable: boolean;
}
/** Authoring-side rules, in camera space. */
export interface ConstrainedRules {
    /** Minimum space between neighbouring items. */
    gap?: number;
    /** id -> min corner the item must have (camera space). */
    pins?: Record<string, Point>;
    /** id -> the point (camera space) an item prefers to stay near. */
    anchors?: Record<string, Point>;
    /** Anything else a solver understands; passed through untouched. */
    [extra: string]: unknown;
}
/** The same rules after conversion to the container's top-left, Y-down space. */
export interface TopLeftRules {
    gap?: number;
    /** id -> top-left corner of the pinned item. */
    pins: Record<string, Point>;
    anchors: Record<string, Point>;
    [extra: string]: unknown;
}
export interface TopLeftProblem {
    version: 1;
    /** The container: the visible frame, origin at its top-left. */
    container: Size;
    /** Optional safe region inside the container (top-left, Y-down). */
    safe: Rect | null;
    items: TopLeftItem[];
    rules: TopLeftRules;
}
export type TopLeftSolver = ((problem: TopLeftProblem) => {
    ok: true;
    placements: ReadonlyArray<{
        id: string;
        rect: Rect;
    }>;
} | {
    ok: false;
    reason: string;
    category?: FailureCategory;
    detail?: unknown;
    message?: string;
}) & {
    /** The solver's identity (and options) for cache keys. Without one the adapter uses the solver's source text. */
    fingerprint?: string | (() => string);
};
export interface AdaptOptions {
    /** Rules, or a function of the camera-space problem (read at every solve, so pins can change between frames). */
    rules?: ConstrainedRules | ((problem: PlacementProblem) => ConstrainedRules);
    /**
     * Names this adapter in cache keys. Default: `top-left-adapter`. The key always includes the wrapped solver's
     * own identity (its `fingerprint`, else its source text) and the rules (their value, or a rules function's
     * source text), so swapping the solver or editing the rules cannot reuse a stale cached plan.
     */
    fingerprint?: string;
}
/** Wrap a top-left, Y-down solver as a `PlacementSolver`. */
export declare function adaptTopLeftSolver(solve: TopLeftSolver, opts?: AdaptOptions): PlacementSolver;
//# sourceMappingURL=constrained.d.ts.map