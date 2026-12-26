import type { Fingerprinter } from "../scene/fingerprint.ts";
import type { SkeletonModel } from "./skeleton_model.ts";
export declare const MAX_WEIGHTED_ANCHORS = 16;
interface Base {
    id?: string;
    enabled?: boolean;
}
export interface ConnectorConstraint extends Base {
    type: "connector";
    bone: string;
    a: string;
    b: string;
    slide: number | (() => number);
}
export interface WeightedAnchor {
    joint: string;
    weight: number;
}
export interface WeightedJointConstraint extends Base {
    type: "weighted";
    bone: string;
    origin: string;
    anchors: WeightedAnchor[];
}
export interface AngleLockConstraint extends Base {
    type: "angleLock";
    bone: string;
    reference?: "parent" | "world";
    multiplier?: number;
    offset?: number;
}
export interface StretchConstraint extends Base {
    type: "stretch";
    driver: string;
    targets?: string[];
    exclude?: string[];
    restLength?: number;
    min?: number;
    max?: number;
    /**
     * Per-target multiplier on the stretch AMOUNT: length = authored * (1 +
     * (ratio - 1) * k). Default k = 1 (plain `authored * ratio`); k = 0 leaves a
     * target unstretched; k > 1 exaggerates. Keys must be targets.
     */
    multipliers?: Record<string, number>;
    /**
     * Width response: each `widthBones` bone's drawn stroke width is scaled by
     * `ratio ** -widthResponse` (1 = area-preserving thinning when stretched,
     * 0 / omitted = no width change; negative widens). Written to the model's
     * per-bone width scale (`getWidthScale`), applied by `Skeleton.refresh()`.
     */
    widthResponse?: number;
    /** Bones that get the width response (each must be a target). Default: all targets. */
    widthBones?: string[];
}
export interface ConstraintSetOptions {
    /** Max evaluation passes per `apply()` (>= 1). Default 1 = a single pass (the original behaviour). */
    iterations?: number;
    /** Stop early once the largest angle/length change in a pass is <= this. Default 1e-9. */
    tolerance?: number;
}
export interface ConstraintApplyResult {
    /** Passes executed (1 with the default settings). */
    passes: number;
    /** Largest bone angle/length change in the last pass (0 for a single, un-measured pass). */
    residual: number;
}
export type RigConstraint = ConnectorConstraint | WeightedJointConstraint | AngleLockConstraint | StretchConstraint;
/** A constraint after `add()`: `id` is always set and `enabled` defaults to true. */
export type BoundConstraint = RigConstraint & {
    id: string;
    enabled: boolean;
};
export declare class ConstraintSet {
    private _nodes;
    private _order;
    private _counter;
    readonly model: SkeletonModel;
    /** Max passes per `apply()`. Default 1 (single pass, the original behaviour). */
    iterations: number;
    /** Fixed-point stop threshold (only used when `iterations > 1`). Default 1e-9. */
    tolerance: number;
    constructor(model: SkeletonModel, opts?: ConstraintSetOptions);
    /** Set the fixed-point options (validated). */
    configure(opts: ConstraintSetOptions): this;
    /** Constraint ids in insertion order. */
    ids(): string[];
    get size(): number;
    /** The live bound constraint (mutate value fields only), or undefined. */
    get(id: string): BoundConstraint | undefined;
    /** Ids in evaluation (topological) order. */
    order(): string[];
    /** Validate and add a constraint (a shallow copy is stored). Throws on bad input, conflicts or cycles. */
    add(spec: RigConstraint): this;
    remove(id: string): boolean;
    /**
     * Evaluate every enabled constraint in dependency order, writing into the
     * model. With the default `iterations = 1` this is exactly one pass. With
     * `iterations > 1` the pass repeats until the largest bone angle/length
     * change is <= `tolerance` (or the pass budget runs out; the last pass wins).
     * The declared graph is acyclic, so extra passes only matter for state the
     * graph cannot see, e.g. a `slide` callback that reads the rig it drives.
     */
    apply(): ConstraintApplyResult;
    /** Copy of this set bound to another model with the same bones (used by `Skeleton.copy()`). */
    cloneFor(model: SkeletonModel): ConstraintSet;
    /** Hidden state for cache keys (updater / wait fingerprints). A `slide` function can change during a segment: `print` reads it, or notes that it cannot. */
    fingerprint(print?: Pick<Fingerprinter, "value">): string;
    private _bind;
    private _depends;
    /** Stable topological order (Kahn; insertion order among ready nodes). */
    private _sort;
    private _eval;
    /** Aim `bone` from its start at world point `p` and give it the length that lands its end there. */
    private _place;
}
export {};
//# sourceMappingURL=skeleton_constraints.d.ts.map