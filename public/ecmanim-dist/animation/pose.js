// Poses and pose tweening (epic #61, child #64). The `Pose` value type and the
// pure `lerpPose` live in mobject/skeleton_model.ts (so the pure model has no
// dependency on the animation layer) and are re-exported here.
import { Fingerprinter } from "../scene/fingerprint.js";
import { Animation } from "./Animation.js";
import { KeyframeTrack } from "./keyframe_track.js";
import { lerpPose } from "../mobject/skeleton_model.js";
export { lerpPose } from "../mobject/skeleton_model.js";
/** A name -> pose map. Poses may be partial (e.g. "only the arms"). */
export class PoseLibrary {
    _poses = new Map();
    constructor(poses = {}) {
        for (const [k, v] of Object.entries(poses))
            this.set(k, v);
    }
    set(name, pose) { this._poses.set(name, structuredClone(pose)); return this; }
    has(name) { return this._poses.has(name); }
    names() { return [...this._poses.keys()]; }
    delete(name) { return this._poses.delete(name); }
    /** A copy of the named pose (undefined if absent). */
    get(name) {
        const p = this._poses.get(name);
        return p ? structuredClone(p) : undefined;
    }
    /** Store the target's CURRENT pose under `name`. */
    capture(name, target) { return this.set(name, target.getPose()); }
    /** Apply the named pose immediately. */
    apply(target, name) { target.setPose(this._require(name)); }
    /** A PoseTween to the named pose. */
    tween(target, name, config = {}) {
        return new PoseTween(target, this._require(name), config);
    }
    clone() { return new PoseLibrary(Object.fromEntries(this._poses)); }
    toJSON() { return Object.fromEntries([...this._poses].map(([k, v]) => [k, structuredClone(v)])); }
    static fromJSON(json) { return new PoseLibrary(json); }
    _require(name) {
        const p = this._poses.get(name);
        if (!p)
            throw new Error(`PoseLibrary: unknown pose "${name}" (have: ${this.names().join(", ") || "none"})`);
        return p;
    }
}
/**
 * Tween a poseable object from its CURRENT pose to `target` (a full or partial
 * Pose; absent fields hold their starting value). Blends with `lerpPose`
 * (shortest-arc angles; joint points are never lerped), so limb lengths hold.
 *
 * Modelled on PlayKeyframeTrack.begin(): it skips the default whole-mobject
 * `copy()` start-state snapshot, since only the pose is read.
 */
export class PoseTween extends Animation {
    target;
    /** IK chains re-solved after every pose write (see `PoseTweenConfig.ik`). */
    ik;
    startPose;
    endPose;
    constructor(mobject, target, config = {}) {
        super(mobject, config);
        this.target = target;
        this.ik = config.ik === undefined ? [] : Array.isArray(config.ik) ? config.ik : [config.ik];
    }
    /** Cache-key salt: the tween's target pose and any IK it drives. */
    _hashExtra(print = new Fingerprinter()) {
        const cs = this.mobject?.constraints;
        const rig = cs && cs.size > 0 ? `rig[${cs.fingerprint(print)}]` : "";
        return JSON.stringify(this.target) + this.ik.map((c) => c.ikFingerprint?.() ?? "ik").join("|") + rig;
    }
    begin() {
        this.started = true;
        const m = this.mobject;
        this.startPose = m.getPose();
        // Resolve the (possibly partial) target against the start pose once.
        this.endPose = lerpPose(this.startPose, mergePose(this.startPose, this.target), 1);
        this.setup();
        this.interpolate(0);
        return this;
    }
    interpolateMobject(alpha) {
        this.mobject.setPose(lerpPose(this.startPose, this.endPose, alpha));
        // IK wins over the FK pose for the bones it drives, even though Scene.play
        // has suspended the skeleton's updaters (so an attached IKChain would freeze).
        for (const c of this.ik)
            c.solve();
    }
}
function mergePose(base, over) {
    const bones = {};
    for (const [id, b] of Object.entries(base.bones))
        bones[id] = { ...b, ...(over.bones?.[id] ?? {}) };
    return {
        root: over.root ? [over.root[0], over.root[1]] : [base.root[0], base.root[1]],
        rotation: over.rotation ?? base.rotation,
        scale: over.scale ?? base.scale,
        bones,
    };
}
/**
 * A `KeyframeTrack<Pose>`: the track's existing `interpolate` option set to
 * `lerpPose`. Sample with `track.valueAt(t)`, bind with
 * `skeleton.bindPoseTrack(track)` + `setTime(t)`, or play it with
 * `PlayKeyframeTrack(skeleton, track, (m, p) => m.setPose(p))`.
 */
export function poseTrack(keyframes, options = {}) {
    return new KeyframeTrack(keyframes, { ...options, interpolate: lerpPose });
}
//# sourceMappingURL=pose.js.map