import { Fingerprinter } from "../scene/fingerprint.ts";
import { Animation } from "./Animation.ts";
import type { AnimationConfig } from "./Animation.ts";
import { KeyframeTrack } from "./keyframe_track.ts";
import type { Keyframe, KeyframeTrackOptions } from "./keyframe_track.ts";
import type { Pose, PartialPose } from "../mobject/skeleton_model.ts";
export { lerpPose } from "../mobject/skeleton_model.ts";
export type { Pose, PartialPose, BonePose } from "../mobject/skeleton_model.ts";
/** Anything poseable: a `Skeleton`, or any object with this pair of methods. */
export interface PoseTarget {
    getPose(): Pose;
    setPose(pose: PartialPose): unknown;
}
/** Anything with a `solve()` that drives the posed object (an `IKChain`). */
export interface PoseTweenIK {
    solve(): unknown;
    ikFingerprint?(): string;
}
export interface PoseTweenConfig extends AnimationConfig {
    /**
     * IK chain(s) to re-solve after every pose write during the tween, so IK
     * stays live although `Scene.play` suspends the skeleton's updaters. Default:
     * none (unchanged behaviour).
     */
    ik?: PoseTweenIK | PoseTweenIK[];
}
/** A name -> pose map. Poses may be partial (e.g. "only the arms"). */
export declare class PoseLibrary {
    private _poses;
    constructor(poses?: Record<string, PartialPose>);
    set(name: string, pose: PartialPose): this;
    has(name: string): boolean;
    names(): string[];
    delete(name: string): boolean;
    /** A copy of the named pose (undefined if absent). */
    get(name: string): PartialPose | undefined;
    /** Store the target's CURRENT pose under `name`. */
    capture(name: string, target: PoseTarget): this;
    /** Apply the named pose immediately. */
    apply(target: PoseTarget, name: string): void;
    /** A PoseTween to the named pose. */
    tween(target: PoseTarget, name: string, config?: AnimationConfig): PoseTween;
    clone(): PoseLibrary;
    toJSON(): Record<string, PartialPose>;
    static fromJSON(json: Record<string, PartialPose>): PoseLibrary;
    private _require;
}
/**
 * Tween a poseable object from its CURRENT pose to `target` (a full or partial
 * Pose; absent fields hold their starting value). Blends with `lerpPose`
 * (shortest-arc angles; joint points are never lerped), so limb lengths hold.
 *
 * Modelled on PlayKeyframeTrack.begin(): it skips the default whole-mobject
 * `copy()` start-state snapshot, since only the pose is read.
 */
export declare class PoseTween extends Animation {
    target: PartialPose;
    /** IK chains re-solved after every pose write (see `PoseTweenConfig.ik`). */
    ik: PoseTweenIK[];
    startPose: Pose;
    endPose: Pose;
    constructor(mobject: PoseTarget, target: PartialPose, config?: PoseTweenConfig);
    /** Cache-key salt: the tween's target pose and any IK it drives. */
    _hashExtra(print?: Fingerprinter): string;
    begin(): this;
    interpolateMobject(alpha: number): void;
}
/**
 * A `KeyframeTrack<Pose>`: the track's existing `interpolate` option set to
 * `lerpPose`. Sample with `track.valueAt(t)`, bind with
 * `skeleton.bindPoseTrack(track)` + `setTime(t)`, or play it with
 * `PlayKeyframeTrack(skeleton, track, (m, p) => m.setPose(p))`.
 */
export declare function poseTrack<P extends PartialPose = Pose>(keyframes: Keyframe<P>[], options?: Omit<KeyframeTrackOptions<P>, "interpolate">): KeyframeTrack<P>;
//# sourceMappingURL=pose.d.ts.map