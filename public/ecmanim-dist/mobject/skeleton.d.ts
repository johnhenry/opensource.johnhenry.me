import { VMobject, VGroup } from "./VMobject.ts";
import { SkeletonModel } from "./skeleton_model.ts";
import type { BoneSpec, Pose, PartialPose, Placement } from "./skeleton_model.ts";
import { ConstraintSet } from "./skeleton_constraints.ts";
import type { RigConstraint, ConstraintSetOptions } from "./skeleton_constraints.ts";
import { PoseLibrary } from "../animation/pose.ts";
import type { KeyframeTrack } from "../animation/keyframe_track.ts";
import type { ColorLike } from "../core/types.ts";
import type { CopyOptions } from "./Mobject.ts";
export interface HeadSpec {
    /** Joint id (a bone id or "root") the circle is centred on. */
    joint: string;
    radius: number;
    color?: ColorLike;
    fillColor?: ColorLike;
    fillOpacity?: number;
    strokeWidth?: number;
    /** z offset relative to the Skeleton's zIndex. Default 0. */
    zIndex?: number;
}
export interface FillSpec {
    /** Closed polygon over these joint ids, in order. */
    joints: string[];
    color?: ColorLike;
    opacity?: number;
    zIndex?: number;
}
export interface SkeletonConfig extends Placement {
    color?: ColorLike;
    /** Default stroke width for bones without their own `width`. Default 4. */
    strokeWidth?: number;
    /** Draw a dot on every joint (including the root). Default false. */
    joints?: boolean;
    jointRadius?: number;
    jointColor?: ColorLike;
    heads?: HeadSpec[];
    fills?: FillSpec[];
}
export declare class Skeleton extends VGroup {
    model: SkeletonModel;
    /** Named poses for this rig (cloned by copy()). */
    poses: PoseLibrary;
    /** Track evaluated by setTime(); shared by reference with copies. */
    poseTrack: KeyframeTrack<any> | null;
    private _constraints;
    private _cfg;
    private _parts;
    constructor(bones: BoneSpec[] | SkeletonModel, config?: SkeletonConfig);
    /** @internal The drawing options this rig was built with (a copy); read by `rigToJSON`. */
    _styleConfig(): SkeletonConfig;
    getPose(): Pose;
    /** Apply a (possibly partial) pose and rebuild geometry. */
    setPose(pose: PartialPose, opts?: {
        strict?: boolean;
    }): this;
    bindPoseTrack(track: KeyframeTrack<any> | null): this;
    /** Evaluate the bound pose track at absolute time `t` (seconds). */
    setTime(t: number): this;
    /** The constraint set, or null when none was ever added (the unconstrained fast path). */
    get constraints(): ConstraintSet | null;
    /**
     * The constraint set, creating an empty one on first use. `opts` (fixed-point
     * `iterations` / `tolerance`, see `ConstraintSet`) are applied when given.
     */
    ensureConstraints(opts?: ConstraintSetOptions): ConstraintSet;
    /** Add a rig constraint (validated; throws on cycles/conflicts) and apply it now. */
    addConstraint(c: RigConstraint): this;
    removeConstraint(id: string): boolean;
    /** Evaluate constraints into the model without rebuilding geometry (refresh() does both). */
    applyConstraints(): this;
    /**
     * Rebuild the drawn geometry from the model. Call after another module (IK,
     * pose ops) has driven `skeleton.model` directly. Rig constraints (if any)
     * are applied first, so they hold after every pose / IK write.
     */
    refresh(): this;
    getBoneMobject(id: string): VMobject;
    getHeadMobject(index: number): VMobject;
    getJointMobject(id: string): VMobject;
    get fillMobjects(): VMobject[];
    /**
     * Sets the Skeleton's zIndex; each part's own zIndex is this value PLUS its
     * per-bone offset (BoneSpec.zIndex / HeadSpec.zIndex / FillSpec.zIndex), so
     * a parent setZIndex() does not flatten the figure's internal draw order
     * (the base Mobject.setZIndex would overwrite every child with one value).
     */
    setZIndex(value: number): this;
    /** Change one bone's z offset (relative to the Skeleton's zIndex). */
    setBoneZIndex(id: string, offset: number): this;
    private _applyZ;
    applyToPoints(fn: (p: number[]) => number[]): this;
    applyPointsFunctionAboutPoint(fn: (points: number[][]) => number[][], aboutPoint?: number[]): this;
    private _foldPlacement;
    /** Deep copy: independent model, pose library and part list; the pose track is shared. */
    copy(options?: CopyOptions): this;
    /**
     * Blend POSES (shortest-arc angle, length, bend, placement), never joint
     * points, then rebuild geometry. Deliberately does not call
     * `super.interpolate`. Bones are matched by id; ids absent from this rig are
     * ignored. Colours/styles are not blended.
     */
    interpolate(start: any, target: any, alpha: number): this;
}
//# sourceMappingURL=skeleton.d.ts.map