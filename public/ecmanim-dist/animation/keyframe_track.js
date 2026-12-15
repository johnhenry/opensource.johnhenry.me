// A unified keyframe-track primitive. Unlike every other easing tool in this
// codebase (which compile to an opaque pure function), a KeyframeTrack keeps
// its structured, mutable keyframe data around for introspection/editing --
// exactly what a Studio scrub UI needs (splice a keyframe in/out and later
// valueAt() calls reflect it immediately).
//
// Two consumption modes, both provided: PlayKeyframeTrack (an Animation, for
// scene.play()-driven use) and raw .valueAt(t) sampling inside a plain
// addUpdater for lower-ceremony use.
import { Animation } from "./Animation.js";
import { running, linear } from "./rate_functions.js";
import * as V from "../core/math/vector.js";
import { resolveOutgoing, autoComponent, autoFallbackAlpha } from "./outgoing_easing.js";
function defaultInterpolate(a, b, alpha) {
    if (typeof a === "number" || Array.isArray(a)) {
        return V.lerp(a, b, alpha);
    }
    throw new Error("KeyframeTrack: no default interpolation for this value type; pass " +
        "options.interpolate (e.g. Color.lerp, already used by Mobject.interpolate(), " +
        "for a color-typed track).");
}
export class KeyframeTrack {
    keyframes;
    _duration;
    _interpolate;
    _customInterpolate;
    _easeMode;
    constructor(keyframes, options = {}) {
        this.keyframes = [...keyframes].sort((a, b) => a.t - b.t);
        this._duration = options.duration;
        this._interpolate = options.interpolate ?? defaultInterpolate;
        this._customInterpolate = options.interpolate != null;
        this._easeMode = options.easeMode ?? "incoming";
    }
    /** The explicit outgoing mode of segment `i` (i -> i+1), if it has one. */
    _segmentSpec(i) {
        const k0 = this.keyframes[i];
        if (k0.easeOut != null)
            return k0.easeOut;
        if (this._easeMode === "outgoing")
            return k0.ease;
        return undefined;
    }
    _isAutoSegment(i) {
        if (i < 0 || i >= this.keyframes.length - 1)
            return false;
        const spec = this._segmentSpec(i);
        return spec === "auto";
    }
    _autoValue(i, t, rawAlpha) {
        const kfs = this.keyframes;
        const k0 = kfs[i];
        const k1 = kfs[i + 1];
        const a = k0.value;
        const b = k1.value;
        const numeric = !this._customInterpolate && ((typeof a === "number" && typeof b === "number") ||
            (Array.isArray(a) && Array.isArray(b) && a.length === b.length));
        if (!numeric)
            return this._interpolate(k0.value, k1.value, autoFallbackAlpha(rawAlpha));
        const prev = this._isAutoSegment(i - 1) ? kfs[i - 1] : undefined;
        const next = this._isAutoSegment(i + 1) ? kfs[i + 2] : undefined;
        const comp = (c) => autoComponent(t, k0.t, c(a), k1.t, c(b), prev && { t: prev.t, v: c(prev.value) }, next && { t: next.t, v: c(next.value) });
        if (typeof a === "number")
            return comp((v) => v);
        const out = new Array(a.length);
        for (let j = 0; j < a.length; j++) {
            out[j] = comp((v) => (Array.isArray(v) ? v[j] : NaN));
        }
        // Neighbour arrays of a different length would yield NaN: use smoothstep.
        if (out.some((x) => Number.isNaN(x))) {
            return this._interpolate(k0.value, k1.value, autoFallbackAlpha(rawAlpha));
        }
        return out;
    }
    addKeyframe(kf) {
        this.keyframes.push(kf);
        this.keyframes.sort((a, b) => a.t - b.t);
        return this;
    }
    /** Removes the keyframe at `index` in the current (sorted) order. */
    removeKeyframe(index) {
        this.keyframes.splice(index, 1);
        return this;
    }
    get duration() {
        if (this._duration != null)
            return this._duration;
        return this.keyframes.length ? this.keyframes[this.keyframes.length - 1].t : 0;
    }
    valueAt(t) {
        const kfs = this.keyframes;
        if (kfs.length === 0)
            throw new Error("KeyframeTrack.valueAt(): no keyframes");
        if (kfs.length === 1 || t <= kfs[0].t)
            return kfs[0].value;
        if (t >= kfs[kfs.length - 1].t)
            return kfs[kfs.length - 1].value;
        let i = 0;
        while (i < kfs.length - 1 && kfs[i + 1].t < t)
            i++;
        const k0 = kfs[i];
        const k1 = kfs[i + 1];
        const span = k1.t - k0.t || 1e-9;
        const rawAlpha = Math.max(0, Math.min(1, (t - k0.t) / span));
        const spec = this._segmentSpec(i);
        if (spec != null) {
            const mode = resolveOutgoing(spec);
            if (mode.kind === "hold")
                return t >= k1.t ? k1.value : k0.value;
            if (mode.kind === "auto")
                return this._autoValue(i, t, rawAlpha);
            return this._interpolate(k0.value, k1.value, mode.fn(rawAlpha));
        }
        if (this._easeMode === "outgoing")
            return this._interpolate(k0.value, k1.value, rawAlpha);
        const ease = k1.ease != null ? running(k1.ease) : linear;
        return this._interpolate(k0.value, k1.value, ease(rawAlpha));
    }
}
/**
 * scene.play()-driven consumption: `apply(mobject, value)` is called every
 * interpolate() with the track's value at that time. Same "preset suggests a
 * duration, explicit config wins" precedence as transitions.ts's
 * springTiming(): `config.runTime` (if given) always wins over the track's
 * own duration.
 *
 * `mobject` may be null (see `animateSignal()` below) -- begin() skips the
 * usual startState snapshot in that case, since nothing here reads it.
 */
export class PlayKeyframeTrack extends Animation {
    track;
    apply;
    constructor(mobject, track, apply, config = {}) {
        super(mobject, { rateFunc: config.rateFunc ?? linear, ...config, runTime: config.runTime ?? track.duration });
        this.track = track;
        this.apply = apply;
    }
    begin() {
        this.started = true;
        if (this.mobject)
            this.startState = this.mobject.copy();
        this.setup();
        this.interpolate(0);
        return this;
    }
    interpolateMobject(alpha) {
        this.apply(this.mobject, this.track.valueAt(alpha * this.track.duration));
    }
}
/**
 * Convenience wrapper pointing PlayKeyframeTrack's `apply` at a signal's
 * setter, giving "a signal driven by a keyframe timeline" for free -- this
 * also satisfies the separate "wire signals into tweening" idea with no
 * additional mechanism.
 */
export function animateSignal(signal, track, config = {}) {
    return new PlayKeyframeTrack(null, track, (_mobject, v) => signal.set(v), config);
}
//# sourceMappingURL=keyframe_track.js.map