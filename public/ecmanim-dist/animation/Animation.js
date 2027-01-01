// Animation base class plus the core concrete animations. An Animation mutates
// its target mobject each frame given interpolated alpha in [0,1].
import { alignFamilies, blendRest, invisible } from "./align_families.js";
import { smooth, linear, running } from "./rate_functions.js";
import { Color } from "../core/color.js";
import * as V from "../core/math/vector.js";
import { pathAlongArc } from "../core/math/paths.js";
import { targetFrom } from "../core/drawn_parts.js";
import { atLeast, forEachCopied } from "./copied_points.js";
import { numberOptions } from "../core/number_arg.js";
/**
 * The progress an animation with a `timeSpan` is at when its run time is at
 * `alpha` (0..1): 0 until the window starts, 1 once it has ended, linear in
 * between (ManimGL's `time_spanned_alpha`). `runTime` shorter than the
 * window's end is treated as the end. Without a `timeSpan`, `alpha` unchanged.
 */
export function timeSpannedAlpha(alpha, runTime, timeSpan) {
    if (!timeSpan)
        return alpha;
    const [start, end] = timeSpan;
    const total = Math.max(runTime, end);
    return Math.max(0, Math.min(1, (total * alpha - start) / (end - start)));
}
// Duck-typed rather than `instanceof Mobject` to avoid adding a value import
// of Mobject here (Mobject.ts -> composition.ts -> Animation.ts is already a
// cycle; a value import back to Mobject would close a second loop through
// this file). Most Animation subclasses build their super() config via
// `{ ...config, introducer: true }` before this constructor ever runs, and a
// plain-object spread only copies OWN enumerable properties -- prototype
// methods like shift()/getCenter() don't survive it, but Mobject's own
// instance fields (set via `this.foo = ...` in its constructor) do. So this
// checks those own fields instead of methods, to still catch the corrupted
// value after it's been spread into a fresh plain object.
function isMobjectLike(v) {
    return v != null && typeof v === "object" &&
        Array.isArray(v.points) &&
        Array.isArray(v.submobjects) &&
        typeof v.opacity === "number";
}
/** @internal True for a Mobject (see the note above on why this is duck-typed). */
export function _isMobjectLike(v) {
    return isMobjectLike(v);
}
// Group is defined in Mobject.ts, which this file must not import as a value
// (see above), so Mobject.ts hands its Group constructor over when it loads.
// Anything that passes several mobjects to an animation has loaded Mobject.ts.
let groupFactory = null;
/** @internal Called once by Mobject.ts. */
export function _registerGroupFactory(fn) {
    groupFactory = fn;
}
/** @internal A plain Group around `mobs` (manim's `Group(*mobjects)`). */
export function _groupOf(mobs) {
    if (!groupFactory)
        throw new Error("No Group class is registered; import a Mobject before grouping animations' mobjects.");
    return groupFactory(mobs);
}
// Deep copy for Animation.copy(): mobjects through their own copy(), nested
// animations through theirs, arrays / plain objects / Maps / Sets structurally.
// Functions and other class instances (Color, a scene) are shared. `memo`
// keeps one copy per original, so two fields that held the same mobject (or
// one of its family members) still hold the same copy.
function cloneForCopy(v, memo) {
    if (v === null || typeof v !== "object")
        return v;
    if (memo.has(v))
        return memo.get(v);
    if (v instanceof Animation)
        return v._copyWith(memo);
    if (isMobjectLike(v) && typeof v.copy === "function") {
        const c = v.copy();
        memo.set(v, c);
        const from = typeof v.getFamily === "function" ? v.getFamily() : [v];
        const to = typeof c.getFamily === "function" ? c.getFamily() : [c];
        if (from.length === to.length)
            from.forEach((m, i) => { if (!memo.has(m))
                memo.set(m, to[i]); });
        return c;
    }
    if (Array.isArray(v)) {
        const out = [];
        memo.set(v, out);
        for (const x of v)
            out.push(cloneForCopy(x, memo));
        return out;
    }
    if (v instanceof Map) {
        const out = new Map();
        memo.set(v, out);
        for (const [k, x] of v)
            out.set(cloneForCopy(k, memo), cloneForCopy(x, memo));
        return out;
    }
    if (v instanceof Set) {
        const out = new Set();
        memo.set(v, out);
        for (const x of v)
            out.add(cloneForCopy(x, memo));
        return out;
    }
    const proto = Object.getPrototypeOf(v);
    if (proto === Object.prototype || proto === null) {
        const out = Object.create(proto);
        memo.set(v, out);
        for (const k of Object.keys(v))
            out[k] = cloneForCopy(v[k], memo);
        return out;
    }
    return v;
}
// The function each reversed one was made from, for getRateFunc().
const reversedFrom = new WeakMap();
// How far each member is in the frame that is being drawn, while a `lagRatio`
// spreads the animation over them.
const memberAlphas = new WeakMap();
/**
 * The eased progress of one member of the family in this frame: its own while a
 * `lagRatio` spreads the animation over the members, else `alpha`, that of the
 * whole animation.
 * @internal
 */
export function alphaOf(anim, member, alpha) {
    return memberAlphas.get(anim)?.get(member) ?? alpha;
}
/**
 * The eased value an animation ends at: `rateFunc(1)`. Exactly 0 or 1 when a
 * rate function only misses it by rounding, so that the end is exact.
 * @internal
 */
export function endAlpha(anim) {
    const end = anim.rateFunc(1);
    return Math.abs(end - 1) < 1e-9 ? 1 : Math.abs(end) < 1e-9 ? 0 : end;
}
// Animations keep what they need of each family member (points, opacities) in
// lists by position, taken when they begin. A DecimalNumber that something else
// counts meanwhile changes its family: 9 becomes 10, a digit more. So around
// every step of an animation such a number shows the digits it began with, and
// then goes back to its current ones, which take over place, size and style.
// Only touches animations whose mobject holds a DecimalNumber when they begin.
const holding = new WeakSet();
const held = new WeakMap();
function holdLiveNumbers(anim) {
    const family = typeof anim.mobject?.getFamily === "function" ? anim.mobject.getFamily() : [];
    const numbers = family.filter((m) => typeof m._show === "function" && !m._isText).map((m) => ({ m, text: m.text }));
    held.set(anim, numbers);
    if (!numbers.length || holding.has(anim))
        return;
    holding.add(anim);
    for (const step of ["interpolate", "finish"]) {
        const inner = anim[step];
        Object.defineProperty(anim, step, {
            configurable: true, writable: true, enumerable: false,
            value: (...args) => {
                const list = held.get(anim);
                const current = list.map(({ m, text }) => {
                    const live = m.text;
                    if (live !== text)
                        m._show(text, true);
                    return { live, layouts: m._layouts };
                });
                const result = inner.apply(anim, args);
                list.forEach((entry, i) => {
                    // The animation set the number itself (ChangeDecimalToValue): that stands.
                    if (entry.m._layouts !== current[i].layouts)
                        entry.text = entry.m.text;
                    else if (current[i].live !== entry.text)
                        entry.m._show(current[i].live, true);
                });
                return result;
            },
        });
    }
}
export class Animation {
    // Typed `any` because animations reach into VMobject-specific fields
    // (alignPointsWith, strokeEnd, fillOpacity, _isText, ...) heterogeneously.
    mobject;
    runTime;
    rateFunc;
    remover;
    introducer;
    lagRatio;
    suspendMobjectUpdating;
    started;
    finished;
    startState;
    // `null` is allowed for group/composite animations whose own mobject is a
    // stand-in (AnimationGroup delegates all real work to its children).
    constructor(mobject, config = {}) {
        if (isMobjectLike(config)) {
            throw new TypeError("Animation constructors take a single Mobject; to animate multiple " +
                "mobjects together, wrap them in a Group: new FadeIn(new Group(a, b, c))");
        }
        numberOptions(this.constructor.name, config, "runTime", "lagRatio");
        this.mobject = mobject;
        this.runTime = config.runTime ?? 1;
        // reverse_rate_function: play the eased curve backwards (manim semantics).
        // Kept, because it also goes for a rate function set later.
        if (config.reverseRateFunc)
            this.reverseRateFunc = true;
        this.rateFunc = running(config.rateFunc ?? smooth);
        if (this.reverseRateFunc)
            this._reverse(this.rateFunc);
        this.remover = config.remover ?? false; // remove mobject from scene when done
        this.introducer = config.introducer ?? false; // add mobject to scene at start
        this.lagRatio = config.lagRatio ?? 0;
        this.suspendMobjectUpdating = config.suspendMobjectUpdating ?? true;
        this.started = false;
        this.finished = false;
        if (config.timeSpan != null)
            this._applyTimeSpan(config.timeSpan);
    }
    // Only reached with a `timeSpan`: an animation without one is built exactly as before.
    _applyTimeSpan(span) {
        const [start, end] = Array.isArray(span) ? span : [NaN, NaN];
        if (!(Array.isArray(span) && span.length === 2 && Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end > start)) {
            throw new RangeError(`Animation timeSpan must be [start, end] in seconds with 0 <= start < end, got ${JSON.stringify(span)}`);
        }
        this.timeSpan = [start, end];
        this.runTime = Math.max(this.runTime, end);
        // Remap here, on the instance, so every driver (Scene.play, spawned tasks,
        // groups, timelines, a hand-driven begin/interpolate/finish) and every
        // subclass that overrides interpolate() gets the window.
        const inner = this.interpolate;
        Object.defineProperty(this, "interpolate", {
            configurable: true, writable: true, enumerable: false,
            value: (alpha) => inner.call(this, timeSpannedAlpha(alpha, this.runTime, this.timeSpan)),
        });
    }
    /**
     * CE `get_sub_alpha()`: the eased progress of submobject `index` when the
     * whole animation is at `alpha` of its time. With lag L and n submobjects the
     * run time is divided into (n-1)*L + 1 parts, and submobject i has the one
     * that starts at i*L. The time is shared out first, then the rate function
     * goes over each part, so each submobject is eased by itself.
     */
    getSubAlpha(alpha, index, numSubmobjects) {
        if (alpha >= 1)
            return this.rateFunc(1); // also where rounding misses it
        const lag = this.lagRatio;
        const fullLength = (numSubmobjects - 1) * lag + 1;
        return this.rateFunc(Math.max(0, Math.min(1, alpha * fullLength - index * lag)));
    }
    // Called once when the animation starts playing.
    begin() {
        this.started = true;
        this.startState = this.mobject.copy();
        this.setup();
        holdLiveNumbers(this);
        this.interpolate(0);
        return this;
    }
    setup() { }
    finish() {
        this.interpolate(1);
        this.finished = true;
        return this;
    }
    // alpha is raw progress in [0,1]; subclasses override interpolateMobject.
    // When lagRatio > 0 and the animation staggers, each member of the family that
    // has points gets a turn, as in CE (family_members_with_points). The rest (an
    // empty group, or something drawn without points) goes by the whole.
    interpolate(alpha) {
        const time = Math.max(0, Math.min(1, alpha));
        const eased = this.rateFunc(time);
        if (!(this.lagRatio > 0) || !this.usesSubmobjectStagger()) {
            this.interpolateMobject(eased);
            return;
        }
        const members = this.staggerOrder(familyWithPoints(this.mobject));
        const alphas = new Map(members.map((m, i) => [m, this.getSubAlpha(time, i, members.length)]));
        if (this.interpolateSubmobject !== Animation.prototype.interpolateSubmobject) {
            this.mobject.getFamily().forEach((m, i) => this.interpolateSubmobject(m, alphas.get(m) ?? eased, i));
            return;
        }
        memberAlphas.set(this, alphas);
        try {
            this.interpolateMobject(eased);
        }
        finally {
            memberAlphas.delete(this);
        }
    }
    // Subclasses that stagger override this; the default (returns false) keeps the
    // global single-alpha path so lagRatio has no effect unless opted in. They
    // either override interpolateSubmobject as well, or ask for the progress of
    // each member in interpolateMobject (`alphaOf`).
    usesSubmobjectStagger() {
        return false;
    }
    /** The members in the order of their turns. */
    staggerOrder(members) {
        return members;
    }
    // Per-family-member hook used only on the staggered path. `subAlpha` is the
    // already-eased local alpha for `submob` (family member at `index`).
    interpolateSubmobject(_submob, _subAlpha, _index) { }
    interpolateMobject(_alpha) { }
    getMobjectsToIntroduce() {
        return this.introducer ? [this.mobject] : [];
    }
    getMobjectsToRemove() {
        return this.remover ? [this.mobject] : [];
    }
    // --- manim Animation helpers (CE animation.py) ----------------------------
    /** CE `get_run_time()`: the duration in seconds. */
    getRunTime() {
        return this.timeSpan ? Math.max(this.runTime, this.timeSpan[1]) : this.runTime;
    }
    /** CE `set_run_time(run_time)`. Call it before the animation is played. With a `timeSpan`, never less than the window's end. */
    setRunTime(runTime) {
        this.runTime = this.timeSpan ? Math.max(runTime, this.timeSpan[1]) : runTime;
        return this;
    }
    /** CE `get_rate_func()`: the rate function as it was given, also with `reverseRateFunc`. */
    getRateFunc() {
        return reversedFrom.get(this.rateFunc) ?? this.rateFunc;
    }
    /**
     * CE `set_rate_func(rate_func)`: a function, or a registered name such as
     * `"linear"`. An animation built with `reverseRateFunc`, such as `Uncreate`
     * or `Unwrite`, plays it backwards too, so it still removes its mobject.
     * `scene.play(animation, { rateFunc })` does the same.
     */
    setRateFunc(rateFunc) {
        const rate = running(rateFunc);
        if (this.reverseRateFunc)
            this._reverse(rate);
        else
            this.rateFunc = rate;
        return this;
    }
    _reverse(base) {
        this.rateFunc = this._backwards(base);
        reversedFrom.set(this.rateFunc, base);
    }
    /** @internal `base` played backwards, for `reverseRateFunc`. */
    _backwards(base) {
        return (t) => base(1 - t);
    }
    /** CE `is_remover()`: whether the mobject leaves the scene when the animation ends. */
    isRemover() {
        return this.remover;
    }
    /** CE `is_introducer()`: whether the mobject is added to the scene when the animation starts. */
    isIntroducer() {
        return this.introducer;
    }
    /**
     * CE `clean_up_from_scene(scene)`: remove from `scene` what this animation
     * removes when it ends ({@link getMobjectsToRemove}). For code that drives
     * an animation by hand with `begin()` / `interpolate()` / `finish()`;
     * `Scene.play()` already does this.
     */
    cleanUpFromScene(scene) {
        for (const m of this.getMobjectsToRemove())
            scene.remove(m);
    }
    /**
     * CE `copy()`: a deep copy. The mobject (and any other mobject or animation
     * this one holds, such as a Transform's target or a group's children) is
     * copied too, so playing the copy leaves the original's mobject alone.
     * Functions are shared, so a callback that closes over the original mobject
     * still points at it.
     */
    copy() {
        return this._copyWith(new Map());
    }
    /** @internal */
    _copyWith(memo) {
        const c = Object.create(Object.getPrototypeOf(this));
        memo.set(this, c);
        for (const key of Object.keys(this))
            c[key] = cloneForCopy(this[key], memo);
        return c;
    }
}
// --- transform-style animations -------------------------------------------
/** Blend the mobject of `anim` from `start` to `target`: as a whole, or each member at its own progress while a `lagRatio` spreads them. */
function blendFamily(anim, start, target, alpha) {
    if (!memberAlphas.has(anim)) {
        anim.mobject.interpolate(start, target, alpha);
        return;
    }
    // Each blends its children along, which then get their own turn.
    const visit = (m, a, b) => {
        // A number sets its own digits, so it is one thing: it goes with its first digit.
        const whole = !!m._pairsOwnChildren;
        m.interpolate(a, b, alphaOf(anim, whole ? familyWithPoints(m)[0] : m, alpha));
        if (whole)
            return;
        const n = Math.min(m.submobjects.length, a.submobjects.length, b.submobjects.length);
        for (let i = 0; i < n; i++)
            visit(m.submobjects[i], a.submobjects[i], b.submobjects[i]);
    };
    visit(anim.mobject, start, target);
}
// `matchStarts`: by place in the family, the points of the source and the target as they are without it.
// Kept beside the animations, as their fields are part of the cache key.
const ownStarts = new WeakMap();
/** Put the points of `mobject` where `path` has them at `alpha`, between those of `start` and `target`. */
function movePoints(anim, start, target, path, alpha) {
    const mobject = anim.mobject;
    const live = mobject.getFamily(), starts = start.getFamily(), targets = target.getFamily();
    const nm = Math.min(live.length, starts.length, targets.length);
    for (let k = 0; k < nm; k++) {
        const lp = live[k].points;
        const sp = starts[k].points;
        const tp = targets[k].points;
        const n = Math.min(lp.length, sp.length, tp.length);
        if (n === 0)
            continue;
        const moved = path(sp.slice(0, n), tp.slice(0, n), alphaOf(anim, live[k], alpha));
        for (let i = 0; i < n; i++)
            lp[i] = moved[i];
    }
}
/** By animation that is about to begin: the parts of its target that fade out. */
const fading = new WeakMap();
function fadeAway(anim, target, copy) {
    const away = fading.get(anim), members = away && copy.getFamily();
    fading.delete(anim);
    gone.delete(anim);
    if (!members)
        return;
    const looks = new Map();
    target.getFamily().forEach((m, i) => {
        if (!members[i] || !away.has(m))
            return;
        looks.set(members[i], Object.fromEntries(OPACITIES.filter((key) => key in m).map((key) => [key, m[key]])));
        invisible(members[i]);
    });
    gone.set(anim, looks);
}
const OPACITIES = ["opacity", "fillOpacity", "strokeOpacity", "backgroundStrokeOpacity"];
/** By animation: the members of `targetCopy` that were made invisible, and how opaque they were. */
const gone = new WeakMap();
function fadedParts(anim) {
    const looks = gone.get(anim), found = [];
    const visit = (m, t) => m.submobjects.forEach((part, i) => {
        const to = t.submobjects[i];
        if (!to)
            return;
        // A rate function that ends at the start, as thereAndBack, leaves it as it was.
        if (looks.has(to) && OPACITIES.every((key) => !(key in to) || to[key] !== 0 || Math.abs(part[key]) < 1e-9))
            found.push({ part, look: looks.get(to) });
        visit(part, to);
    });
    if (looks?.size)
        visit(anim.mobject, anim.targetCopy);
    gone.delete(anim); // once: in a Succession another animation can have moved them when the whole is over
    return found;
}
/** The targets that an ApplyMethod has made for hand_over.ts just before it begins. */
const made = new WeakMap();
export class Transform extends Animation {
    target;
    replace;
    targetCopy;
    startCopy;
    pathArc;
    pathFunc;
    constructor(mobject, target, config = {}) {
        super(mobject, config);
        numberOptions(this.constructor.name, config, "pathArc");
        this.target = target;
        this.replace = config.replace ?? false;
        this.pathArc = config.pathArc ?? 0;
        // Explicit pathFunc wins; else derive from pathArc (straight when 0).
        this.pathFunc = config.pathFunc ?? (this.pathArc !== 0 ? pathAlongArc(this.pathArc) : null);
        if (config.matchStarts)
            this.matchStarts = true;
    }
    /** @internal What the mobject turns into, before `begin()`. */
    _becomes() { return { target: this.target, aligned: true, change: (away) => { this._aligned = true; fading.set(this, away); } }; }
    /** @internal */
    _takeFaded() { return fadedParts(this); }
    setup() {
        // Align point counts so interpolation is well defined.
        if (this.mobject.alignPointsWith && this.target.alignPointsWith) {
            this.targetCopy = this.target.copy();
            fadeAway(this, this.target, this.targetCopy);
            this.startCopy = this.startState.copy();
            if (alignFamilies(this.mobject, this.startCopy, this.targetCopy))
                this._aligned = true;
            const own = new Map();
            const align = (a, b, i) => {
                const points = a._alignBoth(b, this.matchStarts);
                if (points)
                    own.set(i, points);
            };
            align(this.startCopy, this.targetCopy, 0);
            // FAMILY members must align too: interpolate() walks the families in
            // parallel and truncates each pair to min(points.length), so a VGroup
            // whose children had mismatched counts kept only the leading fraction
            // of each child's target (curves dissolved into dashes — found by the
            // 3b1b Hilbert-morph recreation). Align positionally paired children.
            const startFam = this.startCopy.getFamily?.() ?? [];
            const targetFam = this.targetCopy.getFamily?.() ?? [];
            const n = Math.min(startFam.length, targetFam.length);
            for (let i = 0; i < n; i++) {
                const a = startFam[i], b = targetFam[i];
                if (a === this.startCopy || b === this.targetCopy)
                    continue;
                if (a.alignPointsWith && b.alignPointsWith && (this.matchStarts || a.points.length !== b.points.length || String(a.subpathStarts) !== String(b.subpathStarts)))
                    align(a, b, i);
            }
            if (own.size)
                ownStarts.set(this, own);
            else
                ownStarts.delete(this);
            // Reset the live mobject to the aligned start geometry (family-deep).
            const liveFam = this.mobject.getFamily?.() ?? [this.mobject];
            const alignedFam = this.startCopy.getFamily?.() ?? [this.startCopy];
            const m = Math.min(liveFam.length, alignedFam.length);
            for (let i = 0; i < m; i++) {
                liveFam[i].points = alignedFam[i].points.map((p) => [...p]);
                if (alignedFam[i].subpathStarts)
                    liveFam[i].subpathStarts = [...alignedFam[i].subpathStarts];
            }
            this.startState = this.startCopy;
        }
        else {
            this.targetCopy = this.target.copy();
        }
    }
    interpolateMobject(alpha) {
        // Interpolate color/opacity/etc. via the mobject's own blend...
        blendFamily(this, this.startState, this.targetCopy, alpha);
        if (this._aligned)
            blendRest(this.mobject, this.startState, this.targetCopy, (m) => alphaOf(this, m, alpha));
        // ...then, when a curved path is active, override the point positions so
        // each point travels along the path function rather than a straight line.
        if (this.pathFunc)
            movePoints(this, this.startState, this.targetCopy, this.pathFunc, alpha);
        // At either end the outlines are the source's or the target's own again, for
        // what comes next: a stroke, a Create. Also when a there-and-back ends here.
        const own = this.matchStarts && ownStarts.get(this);
        if (!own)
            return;
        const live = this.mobject.getFamily();
        for (const [i, points] of own) {
            const a = alphaOf(this, live[i], alpha), end = Math.abs(a) < 1e-9 ? 0 : Math.abs(a - 1) < 1e-9 ? 1 : null;
            if (end !== null && live[i]?.points.length === points[end].length)
                live[i].points = points[end].map((p) => [...p]);
        }
    }
    usesSubmobjectStagger() {
        return true;
    }
}
export class ReplacementTransform extends Transform {
    introduced;
    constructor(mobject, target, config = {}) {
        super(mobject, target, { ...config, replace: true });
        this.remover = true;
        this.introducer = true;
        this.introduced = target;
    }
    /** @internal What it does to the scene at its end (hand_over.ts). */
    get _swap() {
        return this.introduced ? { source: this.mobject, target: this.introduced } : undefined;
    }
    finish() {
        super.finish();
        // Leave the target geometry in place under the original mobject.
        return this;
    }
}
// --- creation animations ---------------------------------------------------
/**
 * Family members that actually draw something (manim's
 * `family_members_with_points()`): vector members with points, plus Text
 * (which reveals as a unit). Empty VGroup shells are excluded, so they don't
 * occupy a slot in the staggered (lagRatio) timeline.
 * @internal
 */
export function familyWithPoints(mobject) {
    return mobject.getFamily().filter((m) => m._isText || (m.points && m.points.length > 0));
}
export class Create extends Animation {
    origFill; // assigned in setup() (begin() guarantees it runs first)
    constructor(mobject, config = {}) {
        // CE creation.py Create: lag_ratio defaults to 1.0 (children draw in sequence).
        super(mobject, { rateFunc: config.rateFunc ?? smooth, lagRatio: config.lagRatio ?? 1, ...config, introducer: true });
        // `...config` may carry an explicit `lagRatio: undefined`; re-apply the default.
        if (config.lagRatio === undefined)
            this.lagRatio = 1;
    }
    setup() {
        this.origFill = this.mobject.getFamily().map((m) => m.fillOpacity ?? 0);
    }
    // Draw a single family member at its local alpha. Shared by the global and
    // the per-submobject (staggered) code paths so behavior is identical for a
    // single mobject (family length 1) regardless of lagRatio.
    drawMember(m, index, a) {
        if (m._isText) {
            m.revealFraction = a; // typewriter reveal for Text
            return;
        }
        m.strokeEnd = a;
        // Fade fill in only over the final stretch so the outline draws first.
        if (m.fillOpacity != null)
            m.fillOpacity = this.origFill[index] * Math.max(0, (a - 0.5) * 2);
    }
    usesSubmobjectStagger() {
        return true;
    }
    interpolateSubmobject(submob, subAlpha, index) {
        this.drawMember(submob, index, subAlpha);
    }
    interpolateMobject(alpha) {
        const fam = this.mobject.getFamily();
        fam.forEach((m, i) => this.drawMember(m, i, alpha));
    }
    finish() {
        if (endAlpha(this) !== 1)
            return Animation.prototype.finish.call(this); // CE: interpolate(1)
        const fam = this.mobject.getFamily();
        fam.forEach((m, i) => {
            if (m._isText) {
                m.revealFraction = 1;
                return;
            }
            m.strokeEnd = 1;
            if (m.fillOpacity != null)
                m.fillOpacity = this.origFill[i];
        });
        this.finished = true;
        return this;
    }
}
/**
 * manim CE `Write` (a DrawBorderThenFill): each member's outline is traced
 * first (stroke width 2, in the member's stroke colour, or its fill colour when
 * it has no stroke), then the fill fades in and the outline settles back to the
 * member's own stroke. Defaults follow `_set_default_config_from_length`:
 * `runTime = 1` below 15 drawing members, else 2; `lagRatio = min(4/max(1,n), 0.2)`.
 */
export class Write extends Create {
    reverse;
    orig;
    constructor(mobject, config = {}) {
        const length = familyWithPoints(mobject).length;
        const reverse = config.reverse ?? false;
        super(mobject, {
            ...config,
            runTime: config.runTime ?? (length < 15 ? 1 : 2),
            rateFunc: config.rateFunc ?? linear,
            lagRatio: config.lagRatio ?? Math.min(4 / Math.max(1, length), 0.2),
        });
        this.reverse = reverse;
        this.remover = config.remover ?? reverse;
        this.introducer = config.introducer ?? !reverse;
    }
    setup() {
        super.setup();
        this.orig = this.mobject.getFamily().map((m) => {
            if (m._isText || m.strokeWidth == null || !m.strokeColor)
                return null;
            return { sw: m.strokeWidth, sc: m.strokeColor, so: m.strokeOpacity ?? 1, fc: m.fillColor ?? m.strokeColor };
        });
    }
    staggerOrder(members) {
        return this.reverse ? [...members].reverse() : members;
    }
    drawMember(m, index, a) {
        if (m._isText) {
            m.revealFraction = a;
            return;
        }
        const o = this.orig[index];
        // CE DrawBorderThenFill.get_outline: width 2, stroke colour if it has a
        // visible stroke, else the member's own colour (its fill colour).
        const outlineColor = o ? (o.sw > 0 ? o.sc : o.fc) : null;
        if (a <= 0.5) {
            m.strokeEnd = a * 2;
            if (m.fillOpacity != null)
                m.fillOpacity = 0;
            if (o && outlineColor) {
                m.strokeWidth = 2;
                m.strokeColor = outlineColor;
                m.strokeOpacity = o.sw > 0 ? o.so : 1;
            }
        }
        else {
            const k = (a - 0.5) * 2;
            m.strokeEnd = 1;
            if (m.fillOpacity != null)
                m.fillOpacity = this.origFill[index] * k;
            if (o && outlineColor) {
                m.strokeWidth = 2 + (o.sw - 2) * k;
                m.strokeColor = Color.lerp(outlineColor, o.sc, k);
                m.strokeOpacity = (o.sw > 0 ? o.so : 1) + (o.so - (o.sw > 0 ? o.so : 1)) * k;
            }
        }
    }
    finish() {
        super.finish();
        if (endAlpha(this) !== 1)
            return this;
        this.mobject.getFamily().forEach((m, i) => {
            const o = this.orig?.[i];
            if (!o)
                return;
            m.strokeWidth = o.sw;
            m.strokeColor = o.sc;
            m.strokeOpacity = o.so;
        });
        return this;
    }
}
/** Create, backwards. With a `lagRatio` (default 1) the first member goes first, as in CE. */
export class Uncreate extends Create {
    constructor(mobject, config = {}) {
        // reverse_rate_function turns the 0->1 Create draw into a 1->0 erase.
        super(mobject, { ...config, reverseRateFunc: true });
        this.remover = true;
        this.introducer = false;
    }
    finish() {
        if (endAlpha(this) !== 0)
            return Animation.prototype.finish.call(this); // CE: interpolate(1)
        this.mobject.getFamily().forEach((m) => (m.strokeEnd = 0));
        this.finished = true;
        return this;
    }
}
function fadeTargetPoint(target) {
    const p = isMobjectLike(target) ? target.getCenter() : target;
    return [p[0], p[1], p[2] ?? 0];
}
/**
 * Split the arguments of FadeIn / FadeOut: mobjects, then an optional config
 * object last (manim's `FadeIn(*mobjects, **kwargs)`). One mobject is used as
 * is; several are wrapped in a Group so they fade as one.
 */
function fadeArgs(name, args) {
    // A mobject, as opposed to a mobject spread into a config object by a
    // subclass (see isMobjectLike): that copy has the fields but no methods, and
    // the Animation constructor rejects it.
    const isMobject = (v) => isMobjectLike(v) && typeof v.getFamily === "function";
    // (mobject, config?) is passed through untouched, as it always was.
    if (args.length <= 2 && !isMobject(args[1])) {
        const mobject = args[0];
        return { mobject, mobjects: [mobject], config: args[1] ?? {} };
    }
    const list = args.filter((a) => a != null);
    let config = {};
    const last = list[list.length - 1];
    if (typeof last === "object" && !Array.isArray(last) && !isMobjectLike(last))
        config = list.pop();
    for (const m of list) {
        if (!isMobject(m))
            throw new TypeError(`${name} takes mobjects, then an optional config object as the last argument.`);
    }
    const mobjects = list;
    return { mobject: mobjects.length === 1 ? mobjects[0] : _groupOf(mobjects), mobjects, config };
}
/**
 * Fade a mobject in. Several mobjects can be given before the optional config,
 * `new FadeIn(a, b, c, { shift: UP })` (manim's `FadeIn(*mobjects)`): they fade
 * as one Group, so `shift`, `scale` and `targetPosition` apply to the group as
 * a whole, and each one is added to the scene as its own top-level mobject.
 */
export class FadeIn extends Animation {
    shiftVec;
    scaleFactor;
    /** CE `target_position`; when set it replaces `shiftVec` at begin(). */
    targetPosition;
    targetOpacities;
    finalPoints;
    startPoints;
    /** The mobjects as given: one, or the several that were grouped. */
    fadeMobjects;
    constructor(...args) {
        const { mobject, mobjects, config } = fadeArgs("FadeIn", args);
        numberOptions("FadeIn", config, "scale");
        super(mobject, { ...config, introducer: true });
        this.fadeMobjects = mobjects;
        this.shiftVec = config.shift ?? [0, 0, 0];
        this.scaleFactor = config.scale ?? 1;
        this.targetPosition = config.targetPosition ?? null;
    }
    getMobjectsToIntroduce() {
        return this.fadeMobjects.length > 1 && this.introducer ? [...this.fadeMobjects] : super.getMobjectsToIntroduce();
    }
    getMobjectsToRemove() {
        return this.fadeMobjects.length > 1 && this.remover ? [...this.fadeMobjects] : super.getMobjectsToRemove();
    }
    setup() {
        const fam = this.mobject.getFamily();
        this.targetOpacities = fam.map((m) => ({
            fill: m.fillOpacity ?? m.opacity ?? 1,
            stroke: m.strokeOpacity ?? m.opacity ?? 1,
            op: m.opacity ?? 1,
        }));
        this.finalPoints = fam.map((m) => m.points.map((p) => [...p]));
        // The mobject fades in from a state scaled by `scale` about its center and
        // shifted by `-shift` (manim's _Fade). Precompute that start geometry.
        const c = this.mobject.getCenter();
        // CE target_position: start AT the target, i.e. shifted by (target - center).
        if (this.targetPosition != null)
            this.shiftVec = V.sub(c, fadeTargetPoint(this.targetPosition));
        const s = this.scaleFactor;
        this.startPoints = this.finalPoints.map((pts) => pts.map((p) => [
            c[0] + (p[0] - c[0]) * s - this.shiftVec[0],
            c[1] + (p[1] - c[1]) * s - this.shiftVec[1],
            c[2] + (p[2] - c[2]) * s - this.shiftVec[2],
        ]));
    }
    fadeMember(m, i, a) {
        const start = atLeast(this.startPoints[i], m.points.length);
        const final = atLeast(this.finalPoints[i], m.points.length);
        if (!start || !final)
            return;
        const t = this.targetOpacities[i];
        m.fillOpacity = t.fill * a;
        m.strokeOpacity = t.stroke * a;
        m.opacity = t.op;
        for (let j = 0; j < m.points.length; j++)
            m.points[j] = V.lerp(start[j], final[j], a);
    }
    usesSubmobjectStagger() {
        return true;
    }
    interpolateSubmobject(submob, subAlpha, index) {
        this.fadeMember(submob, index, subAlpha);
    }
    interpolateMobject(alpha) {
        const fam = this.mobject.getFamily();
        fam.forEach((m, i) => this.fadeMember(m, i, alpha));
    }
    finish() {
        if (endAlpha(this) !== 1)
            return Animation.prototype.finish.call(this); // CE: interpolate(1)
        // Force the fully-faded-in end state regardless of lag windows.
        const fam = this.mobject.getFamily();
        fam.forEach((m, i) => this.fadeMember(m, i, 1));
        this.finished = true;
        return this;
    }
}
/**
 * Fade a mobject out and remove it from the scene. Several mobjects can be
 * given before the optional config, `new FadeOut(a, b, c)` (manim's
 * `FadeOut(*mobjects)`): they fade as one Group and each one is removed.
 */
export class FadeOut extends Animation {
    shiftVec;
    scaleFactor;
    /** CE `target_position`; when set it replaces `shiftVec` at begin(). */
    targetPosition;
    startOpacities;
    startPoints;
    endPoints;
    /** The mobjects as given: one, or the several that were grouped. */
    fadeMobjects;
    constructor(...args) {
        const { mobject, mobjects, config } = fadeArgs("FadeOut", args);
        numberOptions("FadeOut", config, "scale");
        super(mobject, { ...config, remover: true });
        this.fadeMobjects = mobjects;
        this.shiftVec = config.shift ?? [0, 0, 0];
        this.scaleFactor = config.scale ?? 1;
        this.targetPosition = config.targetPosition ?? null;
    }
    setup() {
        const fam = this.mobject.getFamily();
        this.startOpacities = fam.map((m) => ({
            fill: m.fillOpacity ?? m.opacity ?? 1,
            stroke: m.strokeOpacity ?? m.opacity ?? 1,
        }));
        this.startPoints = fam.map((m) => m.points.map((p) => [...p]));
        // Fades out toward a state scaled by `scale` about center and shifted by `shift`.
        const c = this.mobject.getCenter();
        // CE target_position: end AT the target.
        if (this.targetPosition != null)
            this.shiftVec = V.sub(fadeTargetPoint(this.targetPosition), c);
        const s = this.scaleFactor;
        this.endPoints = this.startPoints.map((pts) => pts.map((p) => [
            c[0] + (p[0] - c[0]) * s + this.shiftVec[0],
            c[1] + (p[1] - c[1]) * s + this.shiftVec[1],
            c[2] + (p[2] - c[2]) * s + this.shiftVec[2],
        ]));
    }
    getMobjectsToIntroduce() {
        return this.fadeMobjects.length > 1 && this.introducer ? [...this.fadeMobjects] : super.getMobjectsToIntroduce();
    }
    getMobjectsToRemove() {
        return this.fadeMobjects.length > 1 && this.remover ? [...this.fadeMobjects] : super.getMobjectsToRemove();
    }
    usesSubmobjectStagger() {
        return true;
    }
    interpolateMobject(alpha) {
        forEachCopied(this.mobject, this.startPoints, (m, start, i) => {
            const s = this.startOpacities[i], a = alphaOf(this, m, alpha);
            m.fillOpacity = s.fill * (1 - a);
            m.strokeOpacity = s.stroke * (1 - a);
            const end = atLeast(this.endPoints[i], m.points.length);
            for (let j = 0; j < m.points.length; j++)
                m.points[j] = V.lerp(start[j], end[j], a);
        });
    }
    finish() {
        this.interpolateMobject(1);
        // manim parity: restore the family's opacities (and geometry) AFTER the
        // removal state is reached — the mobject has left the scene, so this is
        // invisible, but a later FadeIn re-showing the same mobject would
        // otherwise capture opacity 0 as its target and animate to invisible
        // (found by the D3 circle-packing port's zoom-out label restore).
        forEachCopied(this.mobject, this.startPoints, (m, start, i) => {
            const s = this.startOpacities[i];
            m.fillOpacity = s.fill;
            m.strokeOpacity = s.stroke;
            for (let j = 0; j < m.points.length; j++)
                m.points[j] = [...start[j]];
        });
        this.finished = true;
        return this;
    }
}
// --- movement / method animations -----------------------------------------
export class ApplyMethod extends Animation {
    method;
    args;
    targetCopy;
    // Records the effect of calling `method(...args)` on a copy, then tweens to it.
    constructor(mobject, method, ...args) {
        // Drop a trailing undefined/null (from optional config params in factories).
        while (args.length && args[args.length - 1] == null)
            args.pop();
        let config = {};
        if (args.length && typeof args[args.length - 1] === "object" && args[args.length - 1]?._animConfig) {
            config = args.pop();
        }
        super(mobject, config);
        numberOptions(this.constructor.name, config, "pathArc");
        this.method = method;
        this.args = args;
        if (config.pathFunc)
            this.pathFunc = config.pathFunc;
        else if (config.pathArc)
            this.pathFunc = pathAlongArc(config.pathArc);
    }
    _make() {
        const target = targetFrom(this.mobject);
        const fn = typeof this.method === "string" ? target[this.method] : this.method;
        fn.apply(target, this.args);
        return target;
    }
    /** @internal */
    _becomes() {
        const target = this._make();
        made.set(this, target);
        return { target, change: (away) => { this._changes = true; fading.set(this, away); } };
    }
    /** @internal */
    _takeFaded() { return fadedParts(this); }
    setup() {
        this.targetCopy = made.get(this) ?? this._make();
        made.delete(this);
        fadeAway(this, this.targetCopy, this.targetCopy);
        if (this.mobject.alignPointsWith) {
            this.startState._alignBoth(this.targetCopy);
            this.mobject.points = this.startState.points.map((p) => [...p]);
            this.mobject.subpathStarts = [...(this.startState.subpathStarts ?? [])];
        }
    }
    interpolateMobject(alpha) {
        blendFamily(this, this.startState, this.targetCopy, alpha);
        if (this._changes)
            blendRest(this.mobject, this.startState, this.targetCopy, (m) => alphaOf(this, m, alpha));
        if (this.pathFunc)
            movePoints(this, this.startState, this.targetCopy, this.pathFunc, alpha);
    }
    usesSubmobjectStagger() {
        return true;
    }
}
/** Marked, so that `ApplyMethod` does not take the options for an argument of the method. */
const options = (config) => ({ ...config, _animConfig: true });
// Convenience factories mirroring manim's mobject.animate syntax.
export const Shift = (mob, vec, config) => new ApplyMethod(mob, "shift", vec, options(config));
export const MoveTo = (mob, pt, config) => new ApplyMethod(mob, "moveTo", pt, options(config));
/** `config` goes to `scale()` too, for its `aboutPoint` and `scaleStroke`. */
export const ScaleAnim = (mob, f, config) => new ApplyMethod(mob, "scale", f, ...(config ? [config] : []), options(config));
// NOTE: the animated `Rotate` lives in ./extra.js (a full Animation subclass with
// about_point support). Do not re-add a factory named `Rotate` here — it caused a
// duplicate-export collision.
export class FadeToColor extends ApplyMethod {
    constructor(mobject, color, config = {}) {
        super(mobject, "setColor", color, options(config));
    }
}
//# sourceMappingURL=Animation.js.map