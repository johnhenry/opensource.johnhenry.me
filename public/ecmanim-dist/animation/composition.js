// Composite animations (AnimationGroup, LaggedStart, Succession) and the
// ergonomic `.animate` builder that mirrors manim's `mob.animate.shift(...)`.
import { Fingerprinter } from "../scene/fingerprint.js";
import { Animation, Transform } from "./Animation.js";
import { smooth, linear } from "./rate_functions.js";
import { retargetInTurn, retargetKeys, setRetargetAfterHold } from "./retarget.js";
import { Turn, activeSwap, noteChains, sourcesOf, targetsOf, touches } from "./hand_over.js";
// Interpolate a scalar (used for timing math).
const mix = (a, b, t) => a + (b - a) * t;
// Kept beside the animations, as their fields are part of the cache key.
const scenes = new WeakMap();
const stages = new WeakMap();
const EPS = 1e-9;
/** @internal The scene an animation was told it plays in. */
export const sceneOf = (anim) => scenes.get(anim);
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
        // A group's own timeSpan (never set by default): its run time is at least the window's end.
        if (this.timeSpan)
            this.runTime = Math.max(this.runTime, this.timeSpan[1]);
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
    /** @internal Called by the scene before `begin()`; `again` for a part that begins later than the rest. */
    _enterScene(scene, again = false) {
        if (!again)
            noteChains(this);
        scenes.set(this, scene);
        for (const anim of this.animations)
            anim._enterScene?.(scene, true);
    }
    begin() {
        this.started = true;
        this.finished = false;
        stages.delete(this);
        const scene = scenes.get(this), waits = this._waits(!!scene);
        const stage = this.timings.map((_, i) => (waits[i] ? "waiting" : "running"));
        const turns = this.timings.map(({ anim }, i) => (waits[i] === false ? new Turn(anim, scene) : null));
        if (waits.length)
            stages.set(this, { stage, waits, turns });
        this.timings.forEach(({ anim }, i) => { if (stage[i] === "running")
            anim.begin(); });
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
    /**
     * An animation that puts one mobject in the scene in the place of another
     * (hand_over.ts) ends when its time is over, and one that comes after
     * everything before it begins only then: the next one may go on with its
     * target. So does an animation of a mobject that came in this way. In a
     * `Succession` every animation does, as in Manim CE (#381).
     * For each animation: null when it runs from the start to the end of the
     * group, as it does in a group without a swap; false when it ends in its
     * turn; true when it begins in its turn too. Empty when all are null.
     */
    _waits(inScene) {
        const oneByOne = this._oneByOne;
        if (!inScene || !(oneByOne || this.timings.some(({ anim }) => targetsOf(anim).length)))
            return [];
        const came = new Set();
        let end = 0;
        const waits = this.timings.map((t) => {
            const targets = targetsOf(t.anim), after = t.start > EPS && t.start >= end - EPS;
            const part = oneByOne || targets.length > 0 || (after && touches(t.anim, came));
            end = Math.max(end, t.end);
            for (const target of targets)
                for (const m of target.getFamily())
                    came.add(m);
            return part ? after : null;
        });
        // What moved the source of a swap before it is over by then, or it would move it again at the end of the group.
        this.timings.forEach(({ anim, start }, i) => {
            if (!waits[i])
                return;
            const source = new Set(sourcesOf(anim).flatMap((m) => m.getFamily()));
            for (let k = 0; k < i; k++)
                if (waits[k] === null && this.timings[k].end <= start + EPS && touches(this.timings[k].anim, source))
                    waits[k] = false;
        });
        return waits;
    }
    /** @internal Whether each animation begins when the one before it is over: a `Succession` of two or more. */
    get _oneByOne() { return false; }
    interpolate(alpha) {
        // Apply the group's rate function, then dispatch to each child by its window.
        const t = this.rateFunc(Math.max(0, Math.min(1, alpha)));
        const all = stages.get(this), stage = all?.stage;
        if (all)
            this._takeTurns(all, t);
        this.scaledTimings.forEach(({ anim, start, end }, i) => {
            if (stage?.[i] === "waiting" || stage?.[i] === "over")
                return;
            const span = end - start || 1e-9;
            const local = Math.max(0, Math.min(1, (t - start) / span));
            anim.interpolate(local);
        });
    }
    _takeTurns(all, t) {
        const { stage, waits, turns } = all;
        // The time can also go back, with a rate function such as thereAndBack.
        for (let i = stage.length - 1; i >= 0; i--) {
            const { start, end } = this.scaledTimings[i];
            if (stage[i] === "waiting" || waits[i] === null)
                continue;
            const early = waits[i] && t < start - EPS;
            if (!early && !(stage[i] === "over" && t < end - EPS))
                continue;
            turns[i].undo(stage[i] === "over");
            stage[i] = "waiting";
        }
        this.scaledTimings.forEach(({ anim, start, end }, i) => {
            if (waits[i] === null)
                return;
            if (stage[i] === "waiting" && !(waits[i] && t < start - EPS)) {
                // What is over has to be at its end before this one looks at its mobject.
                this.scaledTimings.forEach((other, k) => { if (waits[k] === null && t >= other.end - EPS)
                    other.anim.interpolate(1); });
                this._beginNow(all, i);
            }
            if (stage[i] === "running" && t >= end - EPS && end < 1 - EPS) {
                anim.interpolate(1);
                turns[i].end();
                stage[i] = "over";
            }
        });
    }
    _beginNow({ stage, turns }, i) {
        const { anim } = this.timings[i], scene = scenes.get(this);
        anim._enterScene?.(scene, true); // what it finds now, not when the group began
        if (this._oneByOne)
            retargetInTurn(anim);
        const turn = turns[i] = new Turn(anim, scene);
        anim.begin();
        turn.enter();
        stage[i] = "running";
    }
    /** @internal Everything as before `begin()`. */
    _rewind() {
        const all = stages.get(this);
        for (let i = this.timings.length - 1; i >= 0; i--) {
            if (all?.stage[i] === "waiting")
                continue;
            const turn = all?.turns[i];
            if (turn)
                turn.undo(all.stage[i] === "over");
            else
                this.timings[i].anim.interpolate(0);
        }
        this.finished = false;
    }
    finish() {
        const all = stages.get(this);
        this.timings.forEach(({ anim }, i) => {
            if (all?.stage[i] === "over")
                return;
            if (all?.stage[i] === "waiting")
                this._beginNow(all, i);
            const turn = all?.turns[i];
            if (turn)
                turn.end();
            else
                anim.finish();
            if (all)
                all.stage[i] = "over";
        });
        this.finished = true;
        return this;
    }
    getMobjectsToIntroduce() {
        const all = stages.get(this);
        return this.animations.flatMap((a, i) => (all && (all.stage[i] === "waiting" || (all.stage[i] === "over" && all.turns[i])) ? [] : a.getMobjectsToIntroduce()));
    }
    getMobjectsToRemove() {
        const all = stages.get(this);
        return this.animations.flatMap((a, i) => (all?.stage[i] === "over" && all.turns[i] ? all.turns[i].removed() : a.getMobjectsToRemove()));
    }
    /** Partial-movie-cache content fingerprint: recurse into children so two
     *  same-shaped groups with different tween targets/closures hash apart
     *  (found by the D3 ports: grouped transitions silently replayed each
     *  other's cached clips). */
    _hashExtra(print = new Fingerprinter()) {
        // One that ends in its turn draws other frames than it did up to 0.21.1.
        const inTurn = this.animations.some((a) => { const swap = activeSwap(a); return swap && !swap.own; });
        return (this._oneByOne ? "one by one;" : inTurn ? "in turn;" : "") + this.animations
            .map((a, i) => `${i}:${a?.constructor?.name}:${typeof a?._hashExtra === "function" ? a._hashExtra(print) : ""}${Array.isArray(a?.timeSpan) ? `:span${a.timeSpan[0]}-${a.timeSpan[1]}` : ""}`)
            .join(";") + (this._oneByOne ? this.animations.flatMap(retargetKeys).map((k) => `;at its turn:${print.value(k)}`).join("") : "");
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
    get _oneByOne() { return this.animations.length > 1; }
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
/**
 * `mob.animate`, typed: the same builder object, as {@link Animate}`<M>`.
 * With `options` it is `mob.animate(options)`.
 */
export function animateOf(mob, options) {
    return options === undefined ? mob.animate : mob.animate(options);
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
            }, { written: true });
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