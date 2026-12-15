export declare const ROOT_JOINT = "root";
export interface BoneSpec {
    id: string;
    /** Parent bone id, or null/undefined for a bone attached to the root. */
    parent?: string | null;
    length: number;
    /** Angle relative to the parent's world angle (rest value). Default 0. */
    angle?: number;
    /** Arc sweep of the drawn link, radians (rest value). Default 0 = straight. */
    bend?: number;
    /** Stroke width used when drawing this bone (view hint; not part of a Pose). */
    width?: number;
    /** z offset of this bone's mobject relative to the Skeleton's zIndex (view hint). */
    zIndex?: number;
    /**
     * Optional joint limits on this bone's local angle (radians, relative to the
     * parent's world angle). Not enforced by `setAngle` / poses (FK stays
     * unconstrained); honoured by IK solves (`IKChain`). Default: none.
     */
    limits?: AngleLimits;
}
/** Allowed range of a bone's LOCAL (parent-relative) angle, radians. Either end may be omitted. */
export interface AngleLimits {
    min?: number;
    max?: number;
}
export interface BonePose {
    angle: number;
    length: number;
    bend: number;
}
/** A complete pose: placement plus every bone's angle/length/bend. */
export interface Pose {
    root: [number, number];
    rotation: number;
    scale: number;
    bones: Record<string, BonePose>;
}
/** A pose where any field may be absent; absent fields are left unchanged. */
export interface PartialPose {
    root?: [number, number];
    rotation?: number;
    scale?: number;
    bones?: Record<string, Partial<BonePose>>;
}
export interface Placement {
    root?: [number, number];
    rotation?: number;
    scale?: number;
}
/** Wrap an angle difference into (-PI, PI]. */
export declare function wrapAngle(a: number): number;
export declare class SkeletonModel {
    /** Bone ids, parents before children. Stable for a given input. */
    readonly ids: readonly string[];
    /** Incremented by every write; use to invalidate caches. */
    version: number;
    private _bones;
    private _root;
    private _rotation;
    private _scale;
    private _widthTouched;
    private _fk;
    constructor(bones: BoneSpec[], placement?: Placement);
    has(id: string): boolean;
    /** True for a bone id or the reserved root joint id. */
    hasJoint(id: string): boolean;
    parentOf(id: string): string | null;
    childrenOf(id: string): string[];
    rootBones(): string[];
    /** Ancestor bone ids, nearest first (parent, grandparent, ...). */
    ancestorsOf(id: string): string[];
    /** Descendant bone ids in topological order. */
    descendantsOf(id: string): string[];
    /** The build-time (rest) spec of a bone, including view hints `width`/`zIndex`. */
    specOf(id: string): Readonly<BoneSpec>;
    /** Joint limits of a bone's local angle, or undefined when it has none. */
    limitsOf(id: string): AngleLimits | undefined;
    /** Set (or clear with `null`) the joint limits of a bone. Does not move the pose. */
    setLimits(id: string, limits: AngleLimits | null): this;
    /** Runtime stroke-width multiplier of a bone (1 unless a constraint set it). */
    getWidthScale(id: string): number;
    /** True once any bone width scale was written (lets views skip width work otherwise). */
    get widthScaled(): boolean;
    setWidthScale(id: string, scale: number): this;
    getAngle(id: string): number;
    getLength(id: string): number;
    getBend(id: string): number;
    get root(): [number, number];
    get rotation(): number;
    get scale(): number;
    setAngle(id: string, angle: number): this;
    /** Set a bone's local angle so its WORLD angle becomes `worldAngle`. */
    setWorldAngle(id: string, worldAngle: number): this;
    setLength(id: string, length: number): this;
    setBend(id: string, bend: number): this;
    setPlacement(p: Placement): this;
    /** Start (proximal) point of a bone: its parent's end, or the root. */
    boneStart(id: string): [number, number];
    /** World position of a joint: a bone id (that bone's end) or "root". */
    jointPosition(id: string): [number, number];
    /** Every joint position keyed by id, "root" first, then `ids` order. */
    jointPositions(): Record<string, [number, number]>;
    /** World angle (radians) of a bone's chord direction. */
    boneWorldAngle(id: string): number;
    boneWorldAngles(): Record<string, number>;
    /** The current pose (a deep copy; mutating it does not affect the model). */
    getPose(): Pose;
    /** The rest pose given at construction (placement is the identity placement). */
    restPose(): Pose;
    /**
     * Apply a (possibly partial) pose; absent fields are untouched. Unknown bone
     * ids are ignored (so a pose captured on a richer rig still applies) unless
     * `strict` is set, which throws.
     */
    setPose(pose: PartialPose, opts?: {
        strict?: boolean;
    }): this;
    clone(): SkeletonModel;
    private _get;
    private _solve;
}
/**
 * Blend two poses. Bone angles and placement rotation take the SHORTEST arc
 * (so 170deg -> -170deg passes through 180deg); lengths, bends, root and scale
 * are linear. Joint points are never interpolated, so limb lengths never
 * shrink mid-tween. For partial poses a field present on only one side is
 * taken as-is from that side; `lerpPose(a, b, 0)` / `(a, b, 1)` return `a` / `b`
 * values exactly.
 */
export declare function lerpPose(a: Pose, b: Pose, t: number): Pose;
export declare function lerpPose(a: PartialPose, b: PartialPose, t: number): PartialPose;
//# sourceMappingURL=skeleton_model.d.ts.map