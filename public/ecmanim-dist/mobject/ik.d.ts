import type { SkeletonModel } from "./skeleton_model.ts";
import type { Skeleton } from "./skeleton.ts";
import type { KeyframeTrack } from "../animation/keyframe_track.ts";
export type Vec2 = [number, number];
export type BendSide = "left" | "right" | "auto";
/** A local-angle range in radians; either end may be omitted (unbounded). */
export interface AngleRange {
    min?: number;
    max?: number;
}
export interface TwoBoneResult {
    /** Middle joint (knee/elbow). */
    mid: Vec2;
    /** Effector position (the target when `reached`). */
    end: Vec2;
    /** True when the effector landed on the target. */
    reached: boolean;
    /** Uniform length multiplier applied (1 unless stretched). */
    scale: number;
    /** Lengths actually used: [l1, l2] * scale. */
    lengths: [number, number];
    /**
     * Only present when `limits` was passed: true when the limits changed the
     * answer (the other bend branch was taken, or the angles were clamped).
     */
    limited?: boolean;
}
export interface TwoBoneLimits {
    /** World angle of the first bone's parent (the frame its limit is relative to). Default 0. */
    parentAngle?: number;
    /** Range of the first bone's angle relative to `parentAngle`. */
    a?: AngleRange | null;
    /** Range of the second bone's angle relative to the first bone. */
    b?: AngleRange | null;
}
export interface TwoBoneOptions {
    allowStretch?: boolean;
    /**
     * Joint limits. The preferred bend branch is kept if it satisfies them, else
     * the other branch is used; if neither does, the least-violating branch is
     * clamped (lengths kept, `reached` false unless it still lands on target).
     */
    limits?: TwoBoneLimits;
}
/**
 * Analytic two-bone solve (law of cosines). Out of reach: a straight, fully
 * extended limb pointing at the target (or, with `allowStretch`, both bones
 * scaled by the same factor so the effector reaches it). Inside the minimum
 * reach |l1 - l2|: folded, effector stops at the minimum reach. A target on
 * the root uses direction +x, so the result is always finite.
 */
export declare function solveTwoBone(root: ArrayLike<number>, l1: number, l2: number, target: ArrayLike<number>, bendSide?: "left" | "right", opts?: TwoBoneOptions): TwoBoneResult;
export interface FabrikOptions {
    iterations?: number;
    tolerance?: number;
    allowStretch?: boolean;
    /**
     * Per-link local-angle limits (`points.length - 1` entries; null/undefined =
     * free). Link i is relative to link i-1; link 0 is relative to `parentAngle`.
     * The seed pose is projected into the limits first, and every forward pass
     * clamps, so the returned pose always satisfies them; if the target cannot be
     * reached within them `reached` is false and `error` > 0.
     */
    limits?: (AngleRange | null | undefined)[];
    /** World angle of the root's parent (frame of link 0's limit). Default 0. */
    parentAngle?: number;
}
export interface FabrikResult {
    /** Solved joint positions (same count as the input; point 0 is the fixed root). */
    points: Vec2[];
    reached: boolean;
    /** Uniform length multiplier applied (1 unless stretched). */
    scale: number;
    /** FABRIK passes executed (0 for the out-of-reach straight-line case). */
    iterations: number;
    /** Final distance from the effector to the target. */
    error: number;
}
/**
 * FABRIK (forward and backward reaching IK) over joint `points` (root first)
 * and per-link `lengths` (points.length - 1). The root stays fixed. Up to
 * `iterations` (default 32) passes, stopping once the effector is within
 * `tolerance` (default 1e-4) of the target. Out of reach: a straight line
 * toward the target (stretched uniformly when `allowStretch`). Inputs are not
 * mutated; coincident points use direction +x so the result is deterministic.
 */
export declare function solveFABRIK(points: ArrayLike<number>[], lengths: number[], target: ArrayLike<number>, opts?: FabrikOptions): FabrikResult;
/** Anything `ikTarget` can turn into a `() => [x, y]` getter. */
export type IKTargetSource = ArrayLike<number> | (() => ArrayLike<number>) | {
    getCenter(): ArrayLike<number>;
} | {
    track: KeyframeTrack<number[]>;
    time: () => number;
};
export type IKTargetFn = () => Vec2;
/**
 * Normalise a target source to a getter. Accepts a fixed point, a function
 * returning a point, any Mobject (its center: `Dot`, `ComplexValueTracker`,
 * ...), or `{ track, time }` to sample a `KeyframeTrack<number[]>` at a
 * caller-supplied time (e.g. `() => scene.time`).
 */
export declare function ikTarget(src: IKTargetSource): IKTargetFn;
/** Target from two scalar `ValueTracker`s (anything with `getValue()`). */
export declare function ikTargetXY(x: {
    getValue(): number;
}, y: {
    getValue(): number;
}): IKTargetFn;
export interface IKChainConfig {
    /** Bone ids from the chain root to the effector; each must be the child of the previous. */
    bones: string[];
    /** Where the effector (end of the last bone) should go (world space). */
    target: IKTargetSource;
    /** Which side the middle joint bends toward. Default "auto" (keep the current branch). */
    bendSide?: BendSide;
    /** Out of reach: uniformly stretch the chain instead of stopping at full extension. Default false. */
    allowStretch?: boolean;
    /** Authored (rest) bone lengths used by stretch; restored when back in reach. Default: lengths at construction. */
    restLengths?: Record<string, number>;
    /** FABRIK passes for chains longer than two bones. Default 32. */
    iterations?: number;
    /** FABRIK stop distance. Default 1e-4. */
    tolerance?: number;
    /** Side "auto" uses when the limb is straight and nothing has been seen yet. Default "left". */
    autoFallback?: "left" | "right";
    /**
     * Effector orientation lock: the WORLD angle (radians, or a getter) the
     * effector bone keeps while the chain reaches. The effector bone is a CHILD of
     * the last chain bone (the hand/foot hanging off the chain); the chain's last
     * bone ends at the target and this bone is re-aimed after every solve, so it
     * also holds while pinned. Clamped by that bone's own joint limits. Default:
     * unset (the effector bone just follows its parent, as before).
     */
    effectorAngle?: number | (() => number);
    /** The bone `effectorAngle` drives. Default: the single child of the last chain bone. */
    effectorBone?: string;
    /**
     * Pole target: a world point (any `IKTargetSource`) that picks the side the
     * chain bends toward -- interior joints end up on the pole's side of the
     * root -> target line. For 3+ bones the seed pose is mirrored to that side (a
     * straight chain is nudged toward it) and a converged result on the wrong side
     * is mirrored across the root -> effector line (skipped when joint limits are
     * active: limits win). For 2 bones it overrides `bendSide`. A pole on the
     * root -> target line has no side and is ignored. Default: none.
     */
    pole?: IKTargetSource;
}
export interface IKSolveResult {
    reached: boolean;
    /** Stretch factor applied (1 unless stretching). */
    scale: number;
    /** Distance from the effector to the target after solving. */
    error: number;
    /** Final effector world position. */
    effector: Vec2;
}
/** Anything a `PoseTween` can re-solve after each pose write. */
export interface IKSolver {
    solve(): unknown;
    ikFingerprint?(): string;
}
export declare class IKChain implements IKSolver {
    readonly bones: readonly string[];
    target: IKTargetFn;
    bendSide: BendSide;
    allowStretch: boolean;
    iterations: number;
    tolerance: number;
    autoFallback: "left" | "right";
    /** Last side seen while the limb was bent; used by "auto" when it is straight. */
    autoSide: "left" | "right";
    /** Pole point getter, or null. */
    pole: IKTargetFn | null;
    /** Effector orientation lock (world angle), or null. */
    effectorAngle: number | (() => number) | null;
    /** The bone driven by `effectorAngle`, or null. */
    readonly effectorBone: string | null;
    private _skeleton;
    private _model;
    private _rest;
    private _pin;
    private _updater;
    /** `owner` is a `Skeleton` (geometry is refreshed after each solve) or a bare `SkeletonModel`. */
    constructor(owner: Skeleton | SkeletonModel, config: IKChainConfig);
    /** Current world position of the effector (end of the last bone). */
    get effector(): Vec2;
    get pinned(): boolean;
    /**
     * Plant the effector at a fixed WORLD position (default: where it is now).
     * While pinned the chain ignores `target` and keeps reaching for the pin as
     * the rest of the skeleton moves.
     */
    pin(position?: ArrayLike<number>): this;
    unpin(): this;
    /** The point currently being reached for (the pin, else the target). */
    currentTarget(): Vec2;
    /** Solve once against the model's current pose and write the result back. */
    solve(): IKSolveResult;
    /** Install an updater that re-solves every frame (see the PoseTween note in the header). */
    attach(): this;
    detach(): this;
    /** Hidden state for cache keys (partial-movie / wait fingerprints). */
    ikFingerprint(): string;
    private _resolveSide;
    /** FABRIK cannot leave a perfectly straight line on its own; nudge interior joints to the requested side. */
    private _seedCollinear;
}
//# sourceMappingURL=ik.d.ts.map