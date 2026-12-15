import type { Pose } from "../mobject/skeleton_model.ts";
import type { KeyframeTrack } from "./keyframe_track.ts";
/** Breakdown: `t` = 0 is `prev`, 1 is `next` (unclamped beyond that). */
export declare function breakdown(prev: Pose, next: Pose, t: number): Pose;
/**
 * Blend to Neighbour: `amount` -1 is `prev`, 0 is `cur`, +1 is `next`
 * (clamped to [-1, 1]).
 */
export declare function blendToNeighbor(prev: Pose, cur: Pose, next: Pose, amount: number): Pose;
/**
 * Relax: move `cur` toward the in-between of `prev`/`next` at `cur`'s
 * proportional time. `factor` 0 = unchanged, 1 = exactly the in-between.
 */
export declare function relax(prev: Pose, cur: Pose, next: Pose, tPrev: number, tCur: number, tNext: number, factor: number): Pose;
/**
 * Push: reflect Relax's displacement to exaggerate `cur` away from the
 * in-between. `scale` and bone `length` stop at zero.
 */
export declare function push(prev: Pose, cur: Pose, next: Pose, tPrev: number, tCur: number, tNext: number, factor: number): Pose;
export type PoseOpSpec = {
    op: "blend";
    amount: number;
} | {
    op: "relax";
    amount: number;
} | {
    op: "push";
    amount: number;
};
/**
 * Apply an operator to keyframe `index` of a pose track, using the strict
 * previous/next keys as neighbours. Replaces that key's value and returns it.
 */
export declare function applyPoseOp(track: KeyframeTrack<Pose>, index: number, spec: PoseOpSpec): Pose;
/** Insert a new key at time `t` as a Breakdown (`amount` 0 = prev, 1 = next) of the surrounding keys. */
export declare function insertBreakdown(track: KeyframeTrack<Pose>, t: number, amount?: number): Pose;
//# sourceMappingURL=pose_ops.d.ts.map