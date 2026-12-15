// Composite animations (AnimationGroup, LaggedStart, Succession) and the
// ergonomic `.animate` builder that mirrors manim's `mob.animate.shift(...)`.
import { Animation, Transform } from "./Animation.js";
import { smooth, linear } from "./rate_functions.js";
import { setRetargetAfterHold } from "./retarget.js";
// Interpolate a scalar (used for timing math).
const mix = (a, b, t) => a + (b - a) * t;
export class AnimationGroup extends Animation {
    animations;
    groupRunTime;
    timings;
    maxEnd;
    scaledTimings;
    constructor(animations, config = {}) {
        // The group's own mobject is a stand-in; real work is delegated. manim's
        // AnimationGroup defaults to a linear group rate function.
        super(null, { ...config, rateFunc: config.rateFunc ?? linear });
        this.animations = animations.flat().filter(Boolean).map((a) => a && a._isAnimateBuilder ? a.build() : a);
        this.lagRatio = config.lagRatio ?? 0;
        this.groupRunTime = config.runTime ?? null;
        this._buildTimings();
        if (this.groupRunTime == null)
            this.runTime = this.maxEnd;
        else
            this.runTime = this.groupRunTime;
    }
    _buildTimings() {
        // Mirror manim: next start = start + lagRatio * run_time.
        let curr = 0;
        let maxEnd = 0;
        this.timings = [];
        for (const anim of this.animations) {
            const start = curr;
            const end = start + anim.runTime;
            this.timings.push({ anim, start, end });
            maxEnd = Math.max(maxEnd, end);
            curr = mix(start, end, this.lagRatio);
        }
        this.maxEnd = maxEnd || 1;
    }
    begin() {
        this.started = true;
        for (const { anim } of this.timings)
            anim.begin();
        // Rescale timings into [0,1] against the span of the built timings. This is
        // correct whether or not an explicit group runTime was given: with no
        // groupRunTime, runTime === maxEnd so windows map 1:1 to seconds; with one,
        // children compress/stretch proportionally into it (manim semantics).
        const scale = this.maxEnd;
        this.scaledTimings = this.timings.map(({ anim, start, end }) => ({
            anim,
            start: start / scale,
            end: end / scale,
        }));
        this.interpolate(0);
        return this;
    }
    interpolate(alpha) {
        // Apply the group's rate function, then dispatch to each child by its window.
        const t = this.rateFunc(Math.max(0, Math.min(1, alpha)));
        for (const { anim, start, end } of this.scaledTimings) {
            const span = end - start || 1e-9;
            const local = Math.max(0, Math.min(1, (t - start) / span));
            anim.interpolate(local);
        }
    }
    finish() {
        for (const { anim } of this.timings)
            anim.finish();
        this.finished = true;
        return this;
    }
    getMobjectsToIntroduce() {
        return this.animations.flatMap((a) => a.getMobjectsToIntroduce());
    }
    getMobjectsToRemove() {
        return this.animations.flatMap((a) => a.getMobjectsToRemove());
    }
    /** Partial-movie-cache content fingerprint: recurse into children so two
     *  same-shaped groups with different tween targets/closures hash apart
     *  (found by the D3 ports: grouped transitions silently replayed each
     *  other's cached clips). */
    _hashExtra() {
        return this.animations
            .map((a, i) => `${i}:${a?.constructor?.name}:${typeof a?._hashExtra === "function" ? a._hashExtra() : ""}`)
            .join(";");
    }
}
export class LaggedStart extends AnimationGroup {
    constructor(animations, config = {}) {
        super(animations, { lagRatio: config.lagRatio ?? 0.05, ...config });
    }
}
export class Succession extends AnimationGroup {
    constructor(animations, config = {}) {
        super(animations, { lagRatio: 1, ...config });
    }
}
// Apply the same animation factory to many mobjects with a stagger. The
// factory receives (mobject, index, total) -- existing single-arg factories
// are unaffected (they simply ignore the extra args) -- so stagger.ts's
// cycle()/staggerRange() helpers can key off index/total directly.
export class LaggedStartMap extends LaggedStart {
    constructor(animFactory, mobjects, config = {}) {
        super(mobjects.map((m, i) => animFactory(m, i, mobjects.length)), config);
    }
}
export function makeAnimateBuilder(mob, config = {}) {
    let target = mob.copy();
    let cannotPassArgs = false;
    // Every edit applied to the target, so _retarget() can redo them on a
    // fresh copy (used by an anchored play(), which holds before it starts).
    const edits = [];
    const state = {
        _isAnimateBuilder: true,
        _mob: mob,
        _target: target,
        _config: { rateFunc: smooth, ...config },
        build() {
            const transform = new Transform(mob, target, this._config);
            // Built early (inside an AnimationGroup / LaggedStart / Succession,
            // or ahead of the play() call): an anchored play() re-derives the
            // target after its hold, the same as for an unbuilt builder.
            setRetargetAfterHold(transform, () => {
                state._retarget();
                transform.target = state._target;
            });
            return transform;
        },
        // Recompute the target from the mobject's CURRENT state by replaying the
        // recorded edits (a play() anchored with at/offset calls this after its
        // hold, so the target reflects updaters that ran meanwhile).
        _retarget() {
            target = mob.copy();
            state._target = target;
            for (const edit of edits)
                edit(target);
        },
    };
    const call = (arg) => {
        if (cannotPassArgs) {
            throw new Error("Animation arguments must be passed before accessing methods and can only be passed once");
        }
        cannotPassArgs = true;
        if (typeof arg === "function") {
            edits.push((t) => arg(t));
            arg(target);
        }
        else if (arg != null) {
            for (const [k, v] of Object.entries(arg))
                if (v !== undefined)
                    state._config[k] = v;
        }
        return proxy;
    };
    const proxy = new Proxy(call, {
        get(_t, prop) {
            if (prop in state)
                return state[prop];
            const value = target[prop];
            if (typeof value === "function") {
                return (...args) => {
                    cannotPassArgs = true;
                    edits.push((t) => t[prop](...args));
                    value.apply(target, args);
                    return proxy;
                };
            }
            return value;
        },
    });
    return proxy;
}
//# sourceMappingURL=composition.js.map