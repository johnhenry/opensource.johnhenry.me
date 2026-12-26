// Inverse kinematics for skeletons (epic #61, child #66).
//
// TWO LAYERS
//  1. Pure solvers (`solveTwoBone`, `solveFABRIK`): points/lengths in, points
//     out. No Mobject, no model, no hidden state; deterministic.
//  2. `IKChain`: binds a run of bones (root -> effector) of a `SkeletonModel` /
//     `Skeleton` to a target. It reads the model's joints, calls a solver and
//     WRITES DERIVED ANGLES back (`setWorldAngle`, plus `setLength` only when
//     stretching), then `skeleton.refresh()`. Bone lengths are preserved
//     unless `allowStretch` is on.
//
// CONVENTIONS (see skeleton_model.ts): radians, CCW, y-up, 2D. "left" means
// the middle joint (knee/elbow) sits on the counter-clockwise side of the
// root -> target direction; "right" is the mirror. Solvers work in WORLD units
// (model length * model scale); IKChain converts.
//
// BEND "auto" (our own design): keep the branch the limb is currently on.
// The current side is read from the pose (sign of cross(effector - root,
// mid - root)). When the limb is (numerically) straight there is no current
// side, so the chain falls back to the last side it saw while bent (initially
// `autoFallback`, default "left"). That memory is the only hidden state, so
// "auto" is path-dependent: scrubbing to an arbitrary time is only
// reproducible with an explicit "left"/"right" (or by baking).
//
// PLAY() / POSETWEEN: see docs/skeletal.md "Inverse kinematics". Summary:
// `attach()` installs an updater; Scene.play suspends updaters on the animated
// mobject, so IK freezes under a PoseTween unless the tween gets `{ ik: chain }`
// (it re-solves after every pose write -- recommended) or
// `suspendMobjectUpdating: false`.
import { Fingerprinter } from "../scene/fingerprint.js";
import { wrapAngle } from "./skeleton_model.js";
const EPS = 1e-12;
const LIM_EPS = 1e-9;
function inRange(rel, r) {
    if (!r)
        return true;
    const ok = (x) => (r.min === undefined || x >= r.min - LIM_EPS) && (r.max === undefined || x <= r.max + LIM_EPS);
    if (ok(rel))
        return true;
    return r.min !== undefined && r.max !== undefined && (ok(rel + 2 * Math.PI) || ok(rel - 2 * Math.PI));
}
/** `rel` itself when allowed, else the nearest bound (by shortest arc). */
function clampRel(rel, r) {
    if (!r || inRange(rel, r))
        return rel;
    const c = [];
    if (r.min !== undefined)
        c.push(r.min);
    if (r.max !== undefined)
        c.push(r.max);
    return c.reduce((best, x) => (Math.abs(wrapAngle(rel - x)) < Math.abs(wrapAngle(rel - best)) ? x : best));
}
const violation = (rel, r) => Math.abs(wrapAngle(rel - clampRel(rel, r)));
/**
 * Analytic two-bone solve (law of cosines). Out of reach: a straight, fully
 * extended limb pointing at the target (or, with `allowStretch`, both bones
 * scaled by the same factor so the effector reaches it). Inside the minimum
 * reach |l1 - l2|: folded, effector stops at the minimum reach. A target on
 * the root uses direction +x, so the result is always finite.
 */
export function solveTwoBone(root, l1, l2, target, bendSide = "left", opts = {}) {
    const rx = root[0], ry = root[1];
    const dx = target[0] - rx, dy = target[1] - ry;
    const d = Math.hypot(dx, dy);
    const ux = d > EPS ? dx / d : 1, uy = d > EPS ? dy / d : 0;
    let a = Math.max(0, l1), b = Math.max(0, l2);
    let scale = 1;
    let reached = true;
    const reach = a + b;
    if (d > reach + 1e-12) {
        if (opts.allowStretch && reach > EPS) {
            scale = d / reach;
            a *= scale;
            b *= scale;
        }
        else
            reached = false;
    }
    const minReach = Math.abs(a - b);
    if (d < minReach - 1e-12)
        reached = false;
    const dc = Math.min(Math.max(d, Math.abs(a - b)), a + b);
    const along = dc > EPS ? (dc * dc + a * a - b * b) / (2 * dc) : 0;
    const h = Math.sqrt(Math.max(0, a * a - along * along));
    const sign = bendSide === "right" ? -1 : 1;
    const midFor = (sg) => [rx + ux * along - uy * h * sg, ry + uy * along + ux * h * sg];
    const mid = midFor(sign);
    const end = [rx + ux * dc, ry + uy * dc];
    const lim = opts.limits;
    if (!lim)
        return { mid, end, reached, scale, lengths: [a, b] };
    const pa = lim.parentAngle ?? 0;
    const rels = (m, e) => {
        const t1 = Math.atan2(m[1] - ry, m[0] - rx), t2 = Math.atan2(e[1] - m[1], e[0] - m[0]);
        return [wrapAngle(t1 - pa), wrapAngle(t2 - t1)];
    };
    const viol = (m) => { const [r1, r2] = rels(m, end); return violation(r1, lim.a) + violation(r2, lim.b); };
    const v0 = viol(mid);
    if (v0 <= LIM_EPS)
        return { mid, end, reached, scale, lengths: [a, b], limited: false };
    const other = midFor(-sign);
    const v1 = viol(other);
    if (v1 <= LIM_EPS)
        return { mid: other, end, reached, scale, lengths: [a, b], limited: true };
    // Neither branch satisfies the limits: clamp the less-violating one.
    const m0 = v1 < v0 ? other : mid;
    const [r1, r2] = rels(m0, end);
    const t1 = pa + clampRel(r1, lim.a);
    const t2 = t1 + clampRel(r2, lim.b);
    const cm = [rx + a * Math.cos(t1), ry + a * Math.sin(t1)];
    const ce = [cm[0] + b * Math.cos(t2), cm[1] + b * Math.sin(t2)];
    return { mid: cm, end: ce, reached: Math.hypot(ce[0] - target[0], ce[1] - target[1]) < 1e-9, scale, lengths: [a, b], limited: true };
}
/**
 * FABRIK (forward and backward reaching IK) over joint `points` (root first)
 * and per-link `lengths` (points.length - 1). The root stays fixed. Up to
 * `iterations` (default 32) passes, stopping once the effector is within
 * `tolerance` (default 1e-4) of the target. Out of reach: a straight line
 * toward the target (stretched uniformly when `allowStretch`). Inputs are not
 * mutated; coincident points use direction +x so the result is deterministic.
 */
export function solveFABRIK(points, lengths, target, opts = {}) {
    const n = points.length;
    if (n < 2 || lengths.length !== n - 1)
        throw new Error("solveFABRIK: need >= 2 points and points.length - 1 lengths");
    const iterations = opts.iterations ?? 32, tol = opts.tolerance ?? 1e-4;
    const root = [points[0][0], points[0][1]];
    const tx = target[0], ty = target[1];
    let lens = lengths.map((l) => Math.max(0, l));
    const total = lens.reduce((s, l) => s + l, 0);
    const d = Math.hypot(tx - root[0], ty - root[1]);
    let scale = 1;
    let p = points.map((q) => [q[0], q[1]]);
    const finish = (reached, it) => ({
        points: p, reached, scale, iterations: it, error: Math.hypot(p[n - 1][0] - tx, p[n - 1][1] - ty),
    });
    const lims = opts.limits && opts.limits.some(Boolean) ? opts.limits : null;
    const parentAngle = opts.parentAngle ?? 0;
    // Re-aim every link from the root outward, clamping each link's angle to its range.
    const forwardLimited = (pts, lengthsNow) => {
        let prev = parentAngle;
        for (let i = 1; i < n; i++) {
            const vx = pts[i][0] - pts[i - 1][0], vy = pts[i][1] - pts[i - 1][1];
            const ang = Math.hypot(vx, vy) > EPS ? Math.atan2(vy, vx) : prev;
            const a = prev + clampRel(wrapAngle(ang - prev), lims[i - 1]);
            pts[i] = [pts[i - 1][0] + lengthsNow[i - 1] * Math.cos(a), pts[i - 1][1] + lengthsNow[i - 1] * Math.sin(a)];
            prev = a;
        }
    };
    if (d > total + 1e-12) {
        let reached = false;
        if (opts.allowStretch && total > EPS) {
            scale = d / total;
            lens = lens.map((l) => l * scale);
            reached = true;
        }
        const ux = d > EPS ? (tx - root[0]) / d : 1, uy = d > EPS ? (ty - root[1]) / d : 0;
        let acc = 0;
        p = p.map((_, i) => { if (i > 0)
            acc += lens[i - 1]; return [root[0] + ux * acc, root[1] + uy * acc]; });
        if (lims) {
            forwardLimited(p, lens);
            reached = reached && Math.hypot(p[n - 1][0] - tx, p[n - 1][1] - ty) <= tol;
        }
        return finish(reached, 0);
    }
    const step = (from, toward, len) => {
        const vx = toward[0] - from[0], vy = toward[1] - from[1];
        const m = Math.hypot(vx, vy);
        const ux = m > EPS ? vx / m : 1, uy = m > EPS ? vy / m : 0;
        return [from[0] + ux * len, from[1] + uy * len];
    };
    if (lims)
        forwardLimited(p, lens);
    let it = 0;
    while (it < iterations && Math.hypot(p[n - 1][0] - tx, p[n - 1][1] - ty) > tol) {
        it++;
        p[n - 1] = [tx, ty];
        for (let i = n - 2; i >= 0; i--)
            p[i] = step(p[i + 1], p[i], lens[i]);
        p[0] = [root[0], root[1]];
        if (lims)
            forwardLimited(p, lens);
        else
            for (let i = 1; i < n; i++)
                p[i] = step(p[i - 1], p[i], lens[i - 1]);
    }
    return finish(Math.hypot(p[n - 1][0] - tx, p[n - 1][1] - ty) <= tol, it);
}
/**
 * Normalise a target source to a getter. Accepts a fixed point, a function
 * returning a point, any Mobject (its center: `Dot`, `ComplexValueTracker`,
 * ...), or `{ track, time }` to sample a `KeyframeTrack<number[]>` at a
 * caller-supplied time (e.g. `() => scene.time`).
 */
export function ikTarget(src) {
    const target = readTarget(src);
    sources.set(target, src);
    return target;
}
// What each getter of ikTarget() reads, for the cache key.
const sources = new WeakMap();
function readTarget(src) {
    const s = src;
    if (typeof s === "function")
        return () => pt2(s());
    if (s && typeof s.getCenter === "function")
        return () => pt2(s.getCenter());
    if (s && s.track && typeof s.track.valueAt === "function" && typeof s.time === "function") {
        return () => pt2(s.track.valueAt(s.time()));
    }
    if (s && typeof s.length === "number" && s.length >= 2 && typeof s !== "string") {
        const p = pt2(s);
        return () => [p[0], p[1]];
    }
    throw new TypeError("ikTarget: expected a point, a () => point function, a Mobject, or { track, time }");
}
/** Target from two scalar `ValueTracker`s (anything with `getValue()`). */
export function ikTargetXY(x, y) {
    const target = () => [x.getValue(), y.getValue()];
    sources.set(target, [x, y]);
    return target;
}
function pt2(p) {
    const x = p?.[0], y = p?.[1];
    if (!Number.isFinite(x) || !Number.isFinite(y))
        throw new TypeError(`IK target must be a finite [x, y] point (got ${String(p)})`);
    return [x, y];
}
export class IKChain {
    bones;
    target;
    bendSide;
    allowStretch;
    iterations;
    tolerance;
    autoFallback;
    /** Last side seen while the limb was bent; used by "auto" when it is straight. */
    autoSide;
    /** Pole point getter, or null. */
    pole;
    /** Effector orientation lock (world angle), or null. */
    effectorAngle;
    /** The bone driven by `effectorAngle`, or null. */
    effectorBone;
    _skeleton;
    _model;
    _rest;
    _pin = null;
    _updater = null;
    /** `owner` is a `Skeleton` (geometry is refreshed after each solve) or a bare `SkeletonModel`. */
    constructor(owner, config) {
        const isSkel = !!owner && typeof owner.refresh === "function" && !!owner.model;
        this._skeleton = isSkel ? owner : null;
        this._model = isSkel ? owner.model : owner;
        const m = this._model;
        const bones = config.bones ?? [];
        if (bones.length === 0)
            throw new Error("IKChain: `bones` must list at least one bone id");
        for (let i = 0; i < bones.length; i++) {
            if (!m.has(bones[i]))
                throw new Error(`IKChain: unknown bone "${bones[i]}"`);
            if (i > 0 && m.parentOf(bones[i]) !== bones[i - 1]) {
                throw new Error(`IKChain: bone "${bones[i]}" must be a child of "${bones[i - 1]}" (its parent is ${String(m.parentOf(bones[i]))})`);
            }
        }
        this.bones = Object.freeze([...bones]);
        this.target = ikTarget(config.target);
        this.bendSide = config.bendSide ?? "auto";
        this.allowStretch = config.allowStretch ?? false;
        this.iterations = config.iterations ?? 32;
        this.tolerance = config.tolerance ?? 1e-4;
        this.autoFallback = config.autoFallback ?? "left";
        this.autoSide = this.autoFallback;
        this.pole = config.pole === undefined ? null : ikTarget(config.pole);
        this.effectorAngle = config.effectorAngle === undefined ? null : config.effectorAngle;
        let eff = null;
        if (this.effectorAngle !== null) {
            const last = bones[bones.length - 1];
            if (config.effectorBone !== undefined) {
                if (!m.has(config.effectorBone) || m.parentOf(config.effectorBone) !== last)
                    throw new Error(`IKChain: effectorBone "${config.effectorBone}" must be a child of the last chain bone "${last}"`);
                eff = config.effectorBone;
            }
            else {
                const kids = m.childrenOf(last);
                if (kids.length === 0)
                    throw new Error(`IKChain: effectorAngle needs an effector bone: "${last}" has no child bone to orient (add one, or the lock has nothing to drive)`);
                if (kids.length > 1)
                    throw new Error(`IKChain: "${last}" has several children (${kids.join(", ")}); set effectorBone to pick the one effectorAngle drives`);
                eff = kids[0];
            }
        }
        this.effectorBone = eff;
        this._rest = {};
        for (const id of bones)
            this._rest[id] = config.restLengths?.[id] ?? m.getLength(id);
    }
    /** Current world position of the effector (end of the last bone). */
    get effector() { return this._model.jointPosition(this.bones[this.bones.length - 1]); }
    get pinned() { return this._pin !== null; }
    /**
     * Plant the effector at a fixed WORLD position (default: where it is now).
     * While pinned the chain ignores `target` and keeps reaching for the pin as
     * the rest of the skeleton moves.
     */
    pin(position) {
        this._pin = position ? pt2(position) : this.effector;
        return this;
    }
    unpin() { this._pin = null; return this; }
    /** The point currently being reached for (the pin, else the target). */
    currentTarget() { return this._pin ? [this._pin[0], this._pin[1]] : this.target(); }
    /** Solve once against the model's current pose and write the result back. */
    solve() {
        const m = this._model, ids = this.bones;
        const sc = m.scale;
        const tgt = this.currentTarget();
        const n = ids.length;
        const lens = ids.map((id) => (this.allowStretch ? this._rest[id] : m.getLength(id)) * sc);
        const root = m.boneStart(ids[0]);
        if (!(sc > 0))
            return { reached: false, scale: 1, error: Math.hypot(this.effector[0] - tgt[0], this.effector[1] - tgt[1]), effector: this.effector };
        // Joint limits (only collected when some bone in the chain has any).
        const limList = ids.map((id) => m.limitsOf(id));
        const hasLimits = limList.some(Boolean);
        const p0 = m.parentOf(ids[0]);
        const parentAngle = hasLimits ? (p0 == null ? m.rotation : m.boneWorldAngle(p0)) : 0;
        const pole = this.pole ? this.pole() : null;
        const poleSign = pole ? sideSign(root, tgt, pole) : 0;
        let pts;
        let reached, scale;
        if (n === 2) {
            const side = this._resolveSide(root, tgt, poleSign);
            const r = solveTwoBone(root, lens[0], lens[1], tgt, side, {
                allowStretch: this.allowStretch,
                ...(hasLimits ? { limits: { parentAngle, a: limList[0], b: limList[1] } } : {}),
            });
            pts = [root, r.mid, r.end];
            reached = r.reached;
            scale = r.scale;
            if (Math.abs(cross(sub(r.mid, root), sub(r.end, root))) > 1e-9 * (lens[0] + lens[1]) ** 2) {
                this.autoSide = r.limited ? (cross(sub(r.end, root), sub(r.mid, root)) > 0 ? "left" : "right") : side;
            }
        }
        else {
            const cur = [root, ...ids.map((id) => m.jointPosition(id))];
            let seeded = this._seedCollinear(cur, tgt, poleSign);
            if (poleSign !== 0)
                seeded = mirrorToSide(seeded, poleSign, tgt);
            const r = solveFABRIK(seeded, lens, tgt, {
                iterations: this.iterations, tolerance: this.tolerance, allowStretch: this.allowStretch,
                ...(hasLimits ? { limits: limList, parentAngle } : {}),
            });
            pts = r.points;
            reached = r.reached;
            scale = r.scale;
            if (poleSign !== 0 && !hasLimits)
                pts = mirrorToSide(pts, poleSign, tgt);
        }
        // Write derived angles (root -> effector so each parent's world angle is current).
        for (let i = 0; i < n; i++) {
            const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1];
            if (Math.hypot(dx, dy) > EPS)
                m.setWorldAngle(ids[i], Math.atan2(dy, dx));
        }
        if (this.allowStretch)
            for (const id of ids)
                m.setLength(id, this._rest[id] * scale);
        if (this.effectorBone !== null) {
            const raw = typeof this.effectorAngle === "function" ? this.effectorAngle() : this.effectorAngle;
            if (typeof raw !== "number" || !Number.isFinite(raw))
                throw new TypeError(`IKChain: effectorAngle must be a finite number (got ${String(raw)})`);
            const lim = m.limitsOf(this.effectorBone);
            const parentWorld = m.boneWorldAngle(ids[n - 1]);
            m.setWorldAngle(this.effectorBone, lim ? parentWorld + clampRel(wrapAngle(raw - parentWorld), lim) : raw);
        }
        this._skeleton?.refresh();
        const eff = this.effector;
        return { reached, scale, error: Math.hypot(eff[0] - tgt[0], eff[1] - tgt[1]), effector: eff };
    }
    /** Install an updater that re-solves every frame (see the PoseTween note in the header). */
    attach() {
        if (!this._skeleton)
            throw new Error("IKChain.attach(): needs a Skeleton (a bare SkeletonModel has no updaters)");
        if (this._updater)
            return this;
        this._updater = () => { this.solve(); };
        this._skeleton.addUpdater(this._updater, {
            // Where the targets are now, and what moves them: a mobject is read, a function only if it has a `hashExtra`.
            hashExtra: (print = new Fingerprinter()) => [this.ikFingerprint(), this._skeleton?.constraints?.fingerprint(print) ?? "",
                this._pin ? "" : print.value(sources.get(this.target) ?? this.target, "target"),
                this.pole ? print.value(sources.get(this.pole) ?? this.pole, "pole") : "", print.value(this.effectorAngle, "effectorAngle")].join(":"),
        });
        return this;
    }
    detach() {
        if (this._updater && this._skeleton)
            this._skeleton.removeUpdater(this._updater);
        this._updater = null;
        return this;
    }
    /** Hidden state for cache keys (partial-movie / wait fingerprints). */
    ikFingerprint() {
        const t = this.currentTarget();
        const cs = this._skeleton?.constraints;
        const rig = cs && cs.size > 0 ? `:rig[${cs.fingerprint()}]` : "";
        let extra = "";
        if (this.pole) {
            const q = this.pole();
            extra += `:pole${q[0].toFixed(5)},${q[1].toFixed(5)}`;
        }
        if (this.effectorBone !== null) {
            const a = typeof this.effectorAngle === "function" ? this.effectorAngle() : this.effectorAngle;
            extra += `:eff${this.effectorBone}@${a.toFixed(5)}`;
        }
        const lims = this.bones.map((id) => this._model.limitsOf(id));
        if (lims.some(Boolean))
            extra += `:lim${lims.map((l) => (l ? `${l.min ?? ""}~${l.max ?? ""}` : "")).join("|")}`;
        return `ik:${this.bones.join(">")}:${t[0].toFixed(5)},${t[1].toFixed(5)}:${this._pin ? "pin" : "free"}:${this.bendSide}:${this.autoSide}:${this.allowStretch ? 1 : 0}${extra}${rig}`;
    }
    // --- internals --------------------------------------------------------------
    _resolveSide(root, _tgt, poleSign) {
        if (poleSign !== 0)
            return poleSign > 0 ? "left" : "right";
        if (this.bendSide === "left" || this.bendSide === "right")
            return this.bendSide;
        const m = this._model, [a, b] = this.bones;
        const mid = m.jointPosition(a), end = m.jointPosition(b);
        const c = cross(sub(end, root), sub(mid, root));
        const scale = Math.hypot(end[0] - root[0], end[1] - root[1]) * Math.hypot(mid[0] - root[0], mid[1] - root[1]);
        if (scale > EPS && Math.abs(c) > 1e-7 * scale)
            return c > 0 ? "left" : "right";
        return this.autoSide;
    }
    /** FABRIK cannot leave a perfectly straight line on its own; nudge interior joints to the requested side. */
    _seedCollinear(cur, tgt, poleSign = 0) {
        const root = cur[0], end = cur[cur.length - 1];
        const span = Math.hypot(end[0] - root[0], end[1] - root[1]);
        if (span < EPS)
            return cur;
        const dx = (end[0] - root[0]) / span, dy = (end[1] - root[1]) / span;
        const straight = cur.slice(1, -1).every((p) => Math.abs(dx * (p[1] - root[1]) - dy * (p[0] - root[0])) < 1e-9 * span);
        if (!straight)
            return cur;
        const side = poleSign !== 0 ? (poleSign > 0 ? "left" : "right") : this.bendSide === "auto" ? this.autoSide : this.bendSide;
        const sign = side === "right" ? -1 : 1;
        const eps = 1e-3 * span;
        return cur.map((p, i) => (i === 0 || i === cur.length - 1) ? p : [p[0] - dy * eps * sign, p[1] + dx * eps * sign]);
    }
}
function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
function cross(a, b) { return a[0] * b[1] - a[1] * b[0]; }
/** +1 when `pole` is on the counter-clockwise ("left") side of root -> target, -1 clockwise, 0 on the line. */
function sideSign(root, tgt, pole) {
    let dx = tgt[0] - root[0], dy = tgt[1] - root[1];
    if (Math.hypot(dx, dy) <= EPS) {
        dx = 1;
        dy = 0;
    }
    const px = pole[0] - root[0], py = pole[1] - root[1];
    const c = dx * py - dy * px;
    const scale = Math.hypot(dx, dy) * Math.hypot(px, py);
    return scale > EPS && Math.abs(c) > 1e-9 * scale ? Math.sign(c) : 0;
}
/**
 * Mirror the interior joints across the line root -> end so the chain bends
 * toward `sign` (+1 = left of the root -> effector line). Root and end stay put, so link lengths
 * are preserved. No-op when already on that side, straight, or degenerate.
 */
function mirrorToSide(pts, sign, tgt) {
    const n = pts.length;
    if (n < 3)
        return pts;
    const root = pts[0], end = pts[n - 1];
    const axis = Math.hypot(end[0] - root[0], end[1] - root[1]) > EPS ? end : tgt;
    const dx = axis[0] - root[0], dy = axis[1] - root[1];
    const len = Math.hypot(dx, dy);
    if (len <= EPS)
        return pts;
    const ux = dx / len, uy = dy / len;
    let area = 0;
    for (let i = 1; i < n - 1; i++)
        area += ux * (pts[i][1] - root[1]) - uy * (pts[i][0] - root[0]);
    if (Math.abs(area) <= 1e-9 * len || Math.sign(area) === sign)
        return pts;
    return pts.map((q, i) => {
        if (i === 0 || i === n - 1)
            return q;
        const vx = q[0] - root[0], vy = q[1] - root[1];
        const dot = vx * ux + vy * uy;
        return [root[0] + 2 * dot * ux - vx, root[1] + 2 * dot * uy - vy];
    });
}
//# sourceMappingURL=ik.js.map