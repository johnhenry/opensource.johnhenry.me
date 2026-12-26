// Clip: a nested animation with its own local clock (epic #61, #72).
//
// Clip is a Group whose content is evaluated at LOCAL time -- a pure function
// of absolute time -- rather than being driven by the scene's unscaled `dt`.
// Content is any child exposing `setTime(t)` (Skeleton with a bound pose
// track, particle presets, Lottie-style players, other Clips) or a builder
// `(t, clip) => void`. Like Skeleton/ParticleSystem, nothing here integrates
// dt for its *result*: `setTime(t)` / `seek(t)` map t -> localTime(t) -> content,
// so scrubbing, onion skins and parallel segment rendering can evaluate any t.
// The only stateful part is the clock that `update(dt)` advances for live play.
//
// Time model (t = the clip's own clock, seconds since it started):
//   raw       = t * speed + startOffset
//   loop        local = raw wrapped into [0, duration)
//   once-hold   local = raw clamped to [0, duration]   (holds the last frame)
//   once-hide   as once-hold while raw in [0, duration]; hidden outside it
//   single-frame local = startOffset, always (a pinned still frame)
// Without `duration` there is nothing to wrap/clamp against: local = raw
// (clamped at 0 for once-*), and once-hide never hides.
import { Fingerprinter, foreignOwner } from "../scene/fingerprint.js";
import { Group } from "./Mobject.js";
const MODES = ["loop", "once-hold", "once-hide", "single-frame"];
const hasSetTime = (m) => typeof m?.setTime === "function";
export class Clip extends Group {
    mode;
    duration;
    speed;
    startOffset;
    /** The clip's own clock (seconds): advanced by update(dt), set by setTime/seek. */
    clock = 0;
    _builders = [];
    /** Content stashed while a once-hide clip is hidden (renders nothing). */
    _stash = null;
    _driver = null;
    constructor(content, config = {}) {
        super();
        const { mode = "loop", duration, speed = 1, startOffset = 0, isolate = false } = config;
        if (!MODES.includes(mode))
            throw new Error(`Clip: unknown mode "${mode}" (expected ${MODES.join(" | ")})`);
        if (duration !== undefined && !(Number.isFinite(duration) && duration > 0)) {
            throw new Error(`Clip: duration must be a finite number > 0 (got ${duration})`);
        }
        if (!Number.isFinite(speed))
            throw new Error(`Clip: speed must be finite (got ${speed})`);
        if (!Number.isFinite(startOffset))
            throw new Error(`Clip: startOffset must be finite (got ${startOffset})`);
        this.mode = mode;
        this.duration = duration;
        this.speed = speed;
        this.startOffset = startOffset;
        if (isolate)
            this._isCompositeGroup = true;
        for (const c of Array.isArray(content) ? content : [content]) {
            if (typeof c === "function")
                this._builders.push(c);
            else
                this.add(c);
        }
        this._armDriver();
    }
    /** The driver updater advances the clock and re-evaluates; hashExtra salts wait() fingerprints. */
    _armDriver() {
        const driver = (_m, dt) => { this.clock += dt; this._evaluate(); };
        this._driver = driver;
        this.addUpdater(driver, {
            hashExtra: (print = new Fingerprinter()) => {
                const content = [...this.submobjects, ...(this._stash ?? [])];
                for (const m of content)
                    if (foreignOwner(m, "setTime"))
                        print.cannotRead(`${m.constructor.name}.setTime() in a Clip`);
                return `clip:${this.mode}:${this.duration ?? ""}:${this.speed}:${this.startOffset}:${this.clock.toFixed(6)}:${this._stash ? `h${this._stash.map((m) => print.mobject(m))}` : "v"}:${print.value(this._builders, "content")}`;
            },
        });
    }
    _raw(t) { return t * this.speed + this.startOffset; }
    /** Pure: content time for clip time `t`. */
    localTime(t) {
        const raw = this._raw(t);
        const d = this.duration;
        switch (this.mode) {
            case "single-frame": return this.startOffset;
            case "loop": return d === undefined ? raw : ((raw % d) + d) % d;
            default: {
                const lo = Math.max(raw, 0);
                return d === undefined ? lo : Math.min(lo, d);
            }
        }
    }
    /** Pure: is the content shown at clip time `t`? (Only once-hide with a duration ever hides.) */
    isVisibleAt(t) {
        if (this.mode !== "once-hide" || this.duration === undefined)
            return true;
        const raw = this._raw(t);
        return raw >= 0 && raw <= this.duration;
    }
    /** Set the clip's clock to `t` and evaluate the content (deterministic). */
    setTime(t) {
        this.clock = t;
        return this._evaluate();
    }
    /** Alias of setTime(). */
    seek(t) { return this.setTime(t); }
    _evaluate() {
        const t = this.clock;
        const visible = this.isVisibleAt(t);
        if (!visible) {
            if (!this._stash) {
                this._stash = this.submobjects;
                this.submobjects = [];
            }
            return this;
        }
        if (this._stash) {
            this.submobjects = [...this._stash, ...this.submobjects];
            this._stash = null;
        }
        const lt = this.localTime(t);
        for (const m of this.submobjects)
            if (hasSetTime(m))
                m.setTime(lt);
        for (const b of this._builders)
            b(lt, this);
        return this;
    }
    /**
     * Runs this clip's own updaters (including the clock driver) but does NOT
     * recurse into time-driven children: the default recursion would hand them
     * the scene's unscaled dt. Children without `setTime` keep their normal
     * update recursion. Honors `updatingSuspended` (so `play()` pauses the clock
     * unless the animation sets `suspendMobjectUpdating: false`; `seek()` still works).
     */
    update(dt) {
        if (this.updatingSuspended)
            return this;
        for (const fn of this.updaters)
            fn(this, dt);
        for (const m of this.submobjects)
            if (!hasSetTime(m))
                m.update(dt);
        return this;
    }
    /** Deep copy with an independent clock; `Mobject.copy()` alone drops the driver updater. */
    copy(options) {
        const c = super.copy(options);
        if (this._stash)
            c._stash = this._stash.map((m) => m.copy());
        c._builders = [...this._builders];
        // The copy gets its own driver; with `keepUpdaters` the caller's updaters stay.
        c.updaters = c.updaters.filter((fn) => fn !== this._driver);
        c._armDriver();
        return c;
    }
}
//# sourceMappingURL=clip.js.map