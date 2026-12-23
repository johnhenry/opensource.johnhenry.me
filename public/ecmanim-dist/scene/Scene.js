// The Scene orchestrates mobjects and animations and emits frames at a fixed
// fps. It is backend-agnostic: a backend sets `frameHandler` (called with the
// list of top-level mobjects once per frame) and awaits `render()`.
import { Mobject, Group, afterPlacementClock } from "../mobject/Mobject.js";
import { Camera } from "../renderer/CanvasRenderer.js";
import { TransformMatchingAuto } from "../animation/auto_matching.js";
import { PlayableKeyframeTrack } from "../reactive/keyframes.js";
import { MarkerTable } from "../timeline/markers.js";
import { retargetAfterHold } from "../animation/retarget.js";
import { inSceneRun } from "../core/noise.js";
import { mediaClock } from "../timeline/media_clock.js";
/** Section types, mirroring manim's `PresentationSectionType`. */
export const SectionType = {
    NORMAL: "section.normal",
    SKIP: "section.skip",
    LOOP: "section.loop",
    COMPLETE_LOOP: "section.complete_loop",
};
// Built-in channel appliers for function tracks.
const FUNCTION_TRACK_APPLIERS = {
    position: (m, v) => m.moveTo(v),
    x: (m, v) => m.setX ? m.setX(v) : m.moveTo([v, m.getCenter()[1], m.getCenter()[2]]),
    y: (m, v) => m.setY ? m.setY(v) : m.moveTo([m.getCenter()[0], v, m.getCenter()[2]]),
    opacity: (m, v) => m.setOpacity ? m.setOpacity(v) : (m.opacity = v),
    fillOpacity: (m, v) => m.setFill ? m.setFill(null, v) : (m.fillOpacity = v),
    strokeOpacity: (m, v) => m.setStroke ? m.setStroke(null, null, v) : (m.strokeOpacity = v),
    width: (m, v) => m.setWidth ? m.setWidth(v) : undefined,
    height: (m, v) => m.setHeight ? m.setHeight(v) : undefined,
    color: (m, v) => m.setColor(v),
};
// Anchors closer than this to the clock count as "now" (float noise from
// summing per-frame dt, never a whole frame).
const ANCHOR_TOLERANCE = 1e-6;
export class Scene {
    mobjects;
    fps;
    camera;
    /** Schema-validated params this render was invoked with (default {}).
     *  Scene subclasses read them in construct() via `this.params`; bare
     *  construct functions receive them as a 2nd argument instead. */
    params;
    frameHandler;
    time;
    frameCount;
    sounds;
    /** waitUntil() duration overrides by event name (see SceneConfig.timeEvents). */
    timeEvents;
    /** Chronological record of waitUntil() events: name + the scene time at
     *  which each STARTED (tooling / assertions can read the timeline back). */
    timeEventRecords;
    _tasks = [];
    _observers = [];
    /** Timing markers that play()'s `at` / `until` anchor to. */
    markers = new MarkerTable();
    /** Function-of-time tracks registered with functionTrack(), applied every frame. */
    functionTracks = [];
    /** Property-keyframe tracks created via track() (mirrors sounds/sections). */
    keyframeTracks;
    // --- Sections (manim's next_section) ---
    sections;
    _sectionId;
    // --- Per-play tracking (for caching + from/upto animation ranges) ---
    playCount; // number of play() calls seen so far
    playRecords; // one record per play()/wait segment
    /**
     * Optional hook invoked by a backend at the start of each play()/wait segment,
     * BEFORE any frames are emitted. It receives a descriptor and returns
     * per-segment directives:
     *   { skip: true }  — don't render this segment's frames (still advance time)
     * Used by node.ts for caching and from/upto animation ranges.
     */
    onSegment;
    /**
     * Optional observability hook. When set, the Scene emits lightweight,
     * structured log events at interesting moments (play/wait start, section
     * boundaries). DEFAULT-OFF: if unset, `log()` is a no-op and there is no
     * behavior change. Useful for embedding the engine in a playground/UI or for
     * tracing what a construct() is doing without touching stdout.
     */
    onLog;
    constructor(config = {}) {
        this.mobjects = [];
        this.fps = config.fps ?? 30;
        this.camera = config.camera ?? null;
        this.params = config.params ?? {};
        this.frameHandler = config.frameHandler ?? (async () => { });
        this.time = 0;
        this.frameCount = 0;
        this.sounds = [];
        this.timeEvents = config.timeEvents ?? {};
        this.timeEventRecords = [];
        this.keyframeTracks = [];
        this.sections = [];
        this._sectionId = 0;
        this.playCount = 0;
        this.playRecords = [];
        if (config.markers)
            this.markers.addAll(config.markers);
    }
    /** Add (or move) a timing marker, e.g. `addMarker("cue:door", 3.2)`. */
    addMarker(id, t, label) {
        this.markers.add(id, t, label);
        return this;
    }
    /** Add timing markers from a list or a sidecar (`{ beats, bars, sections, words, cues, markers }`). */
    addMarkers(input) {
        this.markers.addAll(input);
        return this;
    }
    /** Seconds of marker `id`; throws for an unknown id. */
    markerTime(id) {
        return this.markers.time(id);
    }
    /** Resolve seconds, a marker id, or `{ marker, offset }` to seconds of scene clock. */
    resolveTime(ref, offset = 0) {
        return this.markers.resolve(ref) + offset;
    }
    /**
     * Hold the scene until a marker (or an absolute time), plus `offset`
     * seconds. A no-op when the clock is already there; throws when the clock
     * has already passed it, so a late anchor is never silently ignored.
     */
    async waitUntilMarker(at, offset = 0) {
        const target = this.resolveTime(at, offset);
        const gap = target - this.time;
        if (gap < -ANCHOR_TOLERANCE) {
            throw new Error(`waitUntilMarker(${JSON.stringify(at)}): the scene clock is already at ${this.time.toFixed(4)}s, past ${target.toFixed(4)}s`);
        }
        if (gap > ANCHOR_TOLERANCE)
            await this._holdTo(target);
        return this;
    }
    // Frame count for the next play()/wait(), set by marker anchors so the
    // segment ends on the absolute frame grid (frame round(t * fps) for clock
    // time t) instead of rounding its own length: per-segment rounding would
    // let output frames drift from the clock (and the music) anchor by anchor.
    _anchorFrames = null;
    _frameDt = 0;
    // Hold until clock time `target` (> now), ending on the frame grid.
    async _holdTo(target) {
        const gap = target - this.time;
        const frames = Math.round(target * this.fps) - this.frameCount;
        if (frames >= 1) {
            this._anchorFrames = frames;
            await this.wait(gap);
            return;
        }
        // Less than half a frame to go (or the output is already ahead of the
        // clock): move the clock without drawing a frame.
        this.updateMobjects(gap);
        this._tickTasks(gap);
        this.time += gap;
    }
    /**
     * Drive one channel of `target` from a pure function of scene time,
     * evaluated every frame from the absolute clock (so it is seek-safe and is
     * recorded in timeline.json as a function track). Built-in channels:
     * position, x, y, opacity, fillOpacity, strokeOpacity, width, height,
     * color; any other name sets that property unless `apply` is given.
     * Returns a function that removes the track.
     *
     * ```ts
     * scene.functionTrack(dot, "y", (t) => Math.sin(t * Math.PI), { ref: { module: "./motion.ts", export: "bob" } });
     * ```
     */
    functionTrack(target, channel, fn, options = {}) {
        // The channel names a track in timeline.json, so it follows the schema's track-name rule.
        if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(channel)) {
            throw new Error(`functionTrack(): channel ${JSON.stringify(channel)} must start with a letter or _ and use only letters, digits, _ . -`);
        }
        const apply = options.apply ?? FUNCTION_TRACK_APPLIERS[channel] ?? ((m, v) => { m[channel] = v; });
        const track = { target, channel, fn, apply, ...(options.ref ? { ref: options.ref } : {}) };
        this.functionTracks.push(track);
        apply(target, fn(this.time));
        return () => {
            const i = this.functionTracks.indexOf(track);
            if (i >= 0)
                this.functionTracks.splice(i, 1);
        };
    }
    /**
     * Attach an observer to the scene clock (read-only, except a placement-stage
     * observer: see {@link SceneObserver}): it is told when each
     * play()/wait() segment starts and ends, and once per frame (drawn or
     * skipped) just before the frame is handed to the backend. Returns a
     * function that detaches it. With no observer attached the frame loop is
     * unchanged.
     */
    observe(observer) {
        // Stable insert by priority (default 0): with no priorities this is a push.
        const pr = observer.priority ?? 0;
        let at = this._observers.length;
        while (at > 0 && (this._observers[at - 1].priority ?? 0) > pr)
            at--;
        this._observers.splice(at, 0, observer);
        return () => {
            const i = this._observers.indexOf(observer);
            if (i >= 0)
                this._observers.splice(i, 1);
        };
    }
    // Per-frame clock hook: runs right before a frame is drawn (from emitFrame)
    // or counted (skipped segments). A no-op unless something is attached.
    // Order: function tracks, placement-stage observers (priority < 0),
    // `after-placement` updaters, then the remaining observers.
    _clockTick(skipped) {
        if (mediaClock.count > 0)
            this._driveMediaLayers(this.mobjects);
        if (this.functionTracks.length > 0) {
            for (const ft of this.functionTracks)
                ft.apply(ft.target, ft.fn(this.time));
        }
        if (this._observers.length === 0 && afterPlacementClock.count === 0)
            return;
        // A skipped frame is not drawn, so emitFrame never set the camera effects
        // for it; a placement hook measures through the camera, so do it here.
        if (skipped && this._observers.length > 0)
            this.camera?.setEffectTime?.(this.time);
        const info = { frame: this.frameCount, time: this.time, mobjects: this.mobjects, skipped };
        this._runObservers(info, (o) => o.frame?.(info), this._frameDt);
    }
    // Run `call` on every observer in priority order, with the `after-placement`
    // updaters between the negative-priority (placement) observers and the rest.
    _runObservers(info, call, dt) {
        const list = this._observers.slice();
        let i = 0;
        for (; i < list.length && (list[i].priority ?? 0) < 0; i++)
            call(list[i]);
        if (afterPlacementClock.count > 0)
            for (const m of this.mobjects)
                m.updateAfterPlacement(dt);
        for (; i < list.length; i++)
            call(list[i]);
        void info;
    }
    // After a play() segment's animations finish: let placement-stage observers
    // re-place, and refresh `after-placement` updaters, so the scene is not left
    // in the raw animation end state between segments.
    _settle() {
        if (this._observers.length === 0 && afterPlacementClock.count === 0)
            return;
        const info = { frame: this.frameCount, time: this.time, mobjects: this.mobjects, skipped: false };
        this._runObservers(info, (o) => o.settled?.(info), 0);
    }
    // Clock-driven layers (MediaLayer) show the frame for the scene time.
    _driveMediaLayers(mobjects) {
        for (const m of mobjects) {
            if (m._isMediaLayer)
                m.setSceneTime(this.time, this);
            if (m.submobjects.length)
                this._driveMediaLayers(m.submobjects);
        }
    }
    // Segment-hash salt for what the scene clock drives (media layers, function
    // tracks) over [time, time + duration]: none of it shows in mobject state at
    // the segment start, so without this the partial-movie cache could replay a
    // hold over a different part of a clip. "" (no change to the hash) when the
    // scene has neither.
    _clockFingerprint(duration) {
        const parts = [];
        if (mediaClock.count > 0) {
            const visit = (ms) => {
                for (const m of ms) {
                    if (m._isMediaLayer) {
                        const untilT = m.until == null ? null : typeof m.until === "number" ? m.until : this.resolveTime(m.until);
                        parts.push(`media:${JSON.stringify(m.source)}:${m.in}:${m.out}:${m.rate}:${m.loop}:${m.afterEnd}:${m.startTime(this)}:${untilT}`);
                    }
                    if (m.submobjects?.length)
                        visit(m.submobjects);
                }
            };
            visit(this.mobjects);
        }
        // Observers that write geometry (a placement hook) are part of what the
        // frames depend on: their fingerprint salts the hash.
        for (const o of this._observers) {
            const f = o.fingerprint?.();
            if (f)
                parts.push(`observer:${f}`);
        }
        for (const ft of this.functionTracks) {
            const vals = [];
            for (let i = 0; i <= 4; i++) {
                const v = ft.fn(this.time + (duration * i) / 4);
                vals.push(typeof v?.toHex === "function" ? v.toHex() : JSON.stringify(v));
            }
            parts.push(`fn:${ft.channel}:${vals.join(";")}`);
        }
        return parts.length ? `clock:${this.time}:${duration}:${parts.join("|")}` : "";
    }
    _notifySegmentStart(info) {
        if (this._observers.length === 0)
            return;
        for (const o of this._observers.slice())
            o.segmentStart?.(info);
    }
    _notifySegmentEnd(record) {
        if (this._observers.length === 0)
            return;
        for (const o of this._observers.slice())
            o.segmentEnd?.(record);
    }
    /**
     * Emit a structured log event through the optional `onLog` hook. A no-op when
     * `onLog` is unset (default), so this is safe to sprinkle through the engine
     * without any behavior or performance cost in the common case.
     */
    log(level, msg, data) {
        this.onLog?.(level, msg, data);
    }
    /**
     * Start a new section (manim's `self.next_section(...)`). Records the section
     * boundary at the current frame. The backend uses these boundaries to split
     * the rendered video into per-section files + a JSON index.
     */
    nextSection(name = "unnamed", type = SectionType.NORMAL, skipAnimations = false, notes) {
        // Close the previous section (if any) at the current frame.
        if (this.sections.length) {
            const prev = this.sections[this.sections.length - 1];
            if (prev.endFrame < 0)
                prev.endFrame = this.frameCount;
        }
        this.sections.push({
            name,
            type,
            skipAnimations,
            startFrame: this.frameCount,
            endFrame: -1,
            id: this._sectionId++,
            notes,
        });
        this.log("section", `section: ${name}`, { name, type, skipAnimations, startFrame: this.frameCount, notes });
        return this;
    }
    /** Close out the final open section (called by the backend at end of render). */
    finalizeSections() {
        if (this.sections.length) {
            const last = this.sections[this.sections.length - 1];
            if (last.endFrame < 0)
                last.endFrame = this.frameCount;
        }
    }
    /**
     * Opt-in Reveal.js Auto-Animate-style section transition: snapshot the
     * scene's current mobjects, let `buildNext()` mutate `this.mobjects` into
     * the next section's state, then `play()` a `TransformMatchingAuto` between
     * the two snapshots instead of a hard cut.
     *
     * This can't hook inside a plain `nextSection()` call itself -- the "after"
     * state doesn't exist yet at that point; it's the author's own code
     * (running after `nextSection()` returns) that builds it. Strictly opt-in:
     * plain `nextSection()` never triggers whole-tree matching, since matching
     * unrelated same-shape elements by default would be surprising.
     */
    async autoAnimateToNextSection(name, buildNext, config = {}) {
        const before = new Group(...this.mobjects.map((m) => m.copy()));
        await buildNext();
        const after = new Group(...this.mobjects);
        // Swap the live "after" mobjects out for the "before" copies: matched/
        // unmatched-source Transforms/FadeOuts built below animate the "before"
        // copies (disposable stand-ins that are actually in `this.mobjects` so
        // they render), not the true live originals -- Transform.begin() would
        // otherwise snapshot the ALREADY-mutated live state as its own start
        // value and produce no visible motion. Unmatched-target FadeIns
        // introduce the true live (new) mobjects directly.
        this.remove(...after.submobjects);
        this.add(...before.submobjects);
        this.nextSection(name, config.type, config.skipAnimations ?? false);
        await this.play(new TransformMatchingAuto(before, after, config));
        // Land on the true live mobjects (already in their correct final state,
        // untouched throughout) rather than the disposable "before" driver
        // copies, so any later code holding a reference to the originals still
        // affects what's rendered.
        this.remove(...before.submobjects);
        this.add(...after.submobjects);
        return this;
    }
    /**
     * Compute a stable content hash for a set of animations for caching. Based on
     * class names, target mobject ids/point counts, runTime, and the current
     * scene mobject count (so an added mobject invalidates downstream segments).
     */
    hashAnimations(anims, kind) {
        // Content-addressed (like manim): fingerprint the animation classes and the
        // structural shape/position of their targets — NOT object identity — so the
        // same construct() re-run produces the same hash and reuses partials.
        const parts = [kind, `mob:${this.mobjects.length}`, `fps:${this.fps}`];
        const r = (v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v);
        for (const a of anims) {
            const cls = a?.constructor?.name ?? "anon";
            const mob = a?.mobject;
            // Fingerprint the WHOLE family, not just the top-level mobject: container
            // mobjects (VGroup, vector Text, diagram boards) keep their geometry in
            // submobjects and have no own points — fingerprinting only `mob.points`
            // made their hashes position-blind, which caused stale partial reuse when
            // e.g. a Text moved between renders.
            const fam = typeof mob?.getFamily === "function" ? mob.getFamily() : (mob ? [mob] : []);
            let npts = 0;
            let firstPt = null;
            let lastPt = null;
            for (const m of fam) {
                const pts = Array.isArray(m?.points) ? m.points : [];
                npts += pts.length;
                if (pts.length) {
                    if (!firstPt)
                        firstPt = pts[0];
                    lastPt = pts[pts.length - 1];
                }
            }
            const geom = firstPt && lastPt
                ? `${firstPt.map(r).join(",")}~${lastPt.map(r).join(",")}`
                : "";
            // Content the geometry can't see: tween targets, closure sources, and
            // paint. Two equal-duration chains over the same mobject differ only
            // here (an `end` tween vs a `fillOpacity` tween; two different
            // tween(cb) closures) -- without this they collided and the cache
            // replayed the wrong segment WITHIN a single fresh render.
            const extra = typeof a?._hashExtra === "function" ? a._hashExtra() : "";
            const paint = fam.length
                ? `${fam[0]?.fillColor?.toHex?.() ?? ""}${fam[fam.length - 1]?.fillColor?.toHex?.() ?? ""}`
                : "";
            parts.push(`${cls}:${npts}:${fam.length}:${geom}:${paint}:${extra}:${a?.runTime ?? ""}`);
        }
        // Placeholder-driven animations (tween(cb), tweenSignal) have EMPTY
        // families — their hash would be scene-blind, so two different scenes
        // with byte-identical callbacks collided in the shared cache (found by
        // the D3 force ports). Fold in the scene-content fingerprint.
        const total = anims.reduce((n, a) => {
            const fam = typeof a?.mobject?.getFamily === "function" ? a.mobject.getFamily() : [];
            return n + fam.reduce((m, f) => m + (f?.points?.length ?? 0), 0);
        }, 0);
        if (total === 0)
            parts.push(`scene:${this._sceneContentFingerprint()}`);
        // Confirmed bug (Campaign 9 retrospective, verified with a direct repro):
        // a play() whose animation(s) target mobject A says NOTHING about the
        // state of a different, unanimated top-level mobject B that happens to
        // sit alongside it in the scene -- mutating B (moveTo/scale/color/etc)
        // BEFORE this play() call produces the IDENTICAL hash as leaving B
        // alone, so the partial-movie cache can replay a stale segment whose
        // rendered frame is visibly wrong (B in the old position). Folding in
        // `_sceneContentFingerprint()` unconditionally (like wait() already
        // does) would fix this outright but pays an O(total scene points) cost
        // on EVERY play() call, not just ones with an untouched mobject present
        // -- expensive for point-heavy scenes (particle systems, cellular
        // automata) with many play() calls. Instead, fingerprint ONLY the
        // top-level mobjects this play() does NOT touch: in the common case
        // (a play() animates most/all of what's currently visible) that set is
        // empty and this is a cheap no-op; it only pays real cost exactly when
        // there's something else on screen whose silent mutation would
        // otherwise be invisible to the hash.
        const untouched = this._untouchedMobjectsFingerprint(anims);
        if (untouched)
            parts.push(`untouched:${untouched}`);
        // Camera-motion effects change pixels without touching any mobject.
        const fx = this.camera?.effectsFingerprint?.();
        if (fx)
            parts.push(`camfx:${fx}`);
        return fnv1a(parts.join("|"));
    }
    // Family-deep fingerprint of everything currently on the scene (used by
    // wait-segment hashes and by play-segment hashes for geometry-less
    // animations). Per-leaf position + fill + opacity + strokeEnd.
    _sceneContentFingerprint() {
        return this.mobjects.map((m) => this._mobjectFingerprint(m)).join(",");
    }
    // Fingerprint of only the top-level scene mobjects NOT directly targeted
    // by any animation in `anims` (compared by identity against each
    // animation's own `.mobject` -- matching the convention every introducer
    // animation uses to add ITS target as a top-level scene entry, see
    // FadeIn/Create's `getMobjectsToIntroduce()`). Empty string (cheap,
    // common case) when every top-level mobject is touched by this play().
    _untouchedMobjectsFingerprint(anims) {
        if (this.mobjects.length === 0)
            return "";
        const touched = new Set(anims.map((a) => a?.mobject).filter(Boolean));
        const rest = this.mobjects.filter((m) => !touched.has(m));
        if (rest.length === 0)
            return "";
        return rest.map((m) => this._mobjectFingerprint(m)).join(",");
    }
    // Per-mobject family-deep fingerprint shared by _sceneContentFingerprint()
    // (all mobjects, used by every wait()) and _untouchedMobjectsFingerprint()
    // (a subset, used by play()) — same per-leaf signal either way: position +
    // fill + opacity + strokeEnd, PLUS any opt-in updater `hashExtra()`
    // contributions (see Mobject.addUpdater()'s JSDoc) — a fixed-step
    // simulation's updater closure can capture tunable state (a boids flock's
    // perceptionRadius, a spring's damping) that changes what a wait() holds
    // on without changing anything else this fingerprint already sees.
    _mobjectFingerprint(m) {
        const fam = typeof m?.getFamily === "function" ? m.getFamily() : [m];
        let npts = 0;
        const bits = [];
        const updaterBits = [];
        for (const f of fam) {
            npts += Array.isArray(f?.points) ? f.points.length : 0;
            const c = typeof f?.getCenter === "function" && f.points?.length ? f.getCenter() : [0, 0, 0];
            bits.push(`${Math.round(c[0] * 1000)},${Math.round(c[1] * 1000)},` +
                `${f?.fillColor?.toHex?.() ?? ""},${Math.round((f?.opacity ?? 1) * 1000)},` +
                `${Math.round((f?.strokeEnd ?? 1) * 1000)}`);
            for (const u of f?.updaters ?? []) {
                if (typeof u?.hashExtra === "function")
                    updaterBits.push(u.hashExtra());
            }
        }
        const updaterHash = updaterBits.length ? `:${updaterBits.join(";")}` : "";
        return `${m?.constructor?.name ?? "m"}:${npts}:${fnv1a(bits.join(";"))}${updaterHash}`;
    }
    // Schedule an audio clip. Defaults to the current animation time, so calling
    // it between play()/wait() lines lands the sound at that moment. The Node
    // backend muxes these into the video with ffmpeg; the browser backend plays
    // them live during playback.
    addSound(file, { timeOffset, gain = 1 } = {}) {
        this.sounds.push({ file, time: timeOffset ?? this.time, gain });
        return this;
    }
    /** Create a property-keyframe track (mirrors addSound()'s ergonomic).
     *  Bind it to a mobject property with bindTrack() (src/reactive/keyframes.ts). */
    track(keyframes, options) {
        const t = new PlayableKeyframeTrack(keyframes, options);
        this.keyframeTracks.push(t);
        return t;
    }
    add(...mobs) {
        for (const m of mobs.flat()) {
            if (m && !this.mobjects.includes(m))
                this.mobjects.push(m);
        }
        this._restackForeground();
        return this;
    }
    /** Advance exactly ONE frame (Motion Canvas's bare `yield`): emits a
     *  frame and moves the clock by 1/fps. */
    async nextFrame() {
        await this.wait(1 / this.fps);
    }
    /** Motion-Canvas-style logger handle (their `useLogger()`): levels route
     *  through the scene's onLog hook (no-op unless wired) AND the console
     *  for warn/error, so ports keep their shape. */
    get logger() {
        const route = (level, consoleToo) => (msg) => {
            this.log(level, typeof msg === "string" ? msg : JSON.stringify(msg));
            if (consoleToo)
                console[level === "warn" ? "warn" : "error"](msg);
        };
        return {
            debug: route("debug", false),
            info: route("info", false),
            warn: route("warn", true),
            error: route("error", true),
        };
    }
    /** manim parity (add_foreground_mobject(s)): keep these drawn LAST, above
     *  everything later add()s introduce. */
    addForegroundMobject(...mobs) {
        for (const m of mobs.flat()) {
            if (m && !this._foreground.includes(m))
                this._foreground.push(m);
            if (m && !this.mobjects.includes(m))
                this.mobjects.push(m);
        }
        this._restackForeground();
        return this;
    }
    /** Alias matching manim's plural spelling. */
    addForegroundMobjects(...mobs) {
        return this.addForegroundMobject(...mobs);
    }
    removeForegroundMobject(...mobs) {
        const set = new Set(mobs.flat());
        this._foreground = this._foreground.filter((m) => !set.has(m));
        return this;
    }
    _foreground = [];
    _restackForeground() {
        if (!this._foreground.length)
            return;
        const fg = this._foreground.filter((m) => this.mobjects.includes(m));
        if (!fg.length)
            return;
        this.mobjects = [...this.mobjects.filter((m) => !fg.includes(m)), ...fg];
    }
    remove(...mobs) {
        const set = new Set(mobs.flat());
        this.mobjects = this.mobjects.filter((m) => !set.has(m));
        return this;
    }
    bringToFront(mob) {
        this.remove(mob);
        this.mobjects.push(mob);
        return this;
    }
    clear() {
        this.mobjects = [];
        return this;
    }
    // Override in subclasses (or pass config.construct) to define the animation.
    async construct() { }
    async emitFrame(repeatPrevious = false) {
        // Camera motion effects are pure functions of absolute scene time (seek /
        // parallel safe). No-op for a camera without effects.
        this.camera?.setEffectTime?.(this.time);
        this._clockTick(false);
        if (repeatPrevious && this.frameHandler.repeat) {
            await this.frameHandler.repeat(this.mobjects, this.frameCount, this.time);
        }
        else {
            await this.frameHandler(this.mobjects, this.frameCount, this.time);
        }
        this.frameCount++;
    }
    updateMobjects(dt) {
        this._frameDt = dt;
        for (const m of this.mobjects)
            m.update(dt);
    }
    hasUpdaters() {
        return this.mobjects.some((m) => m.hasUpdaters());
    }
    // Play one or more animations in parallel for max(runTime).
    async play(...animations) {
        let config = {};
        const last = animations[animations.length - 1];
        // A trailing config object is recognized either by the internal
        // `_playConfig: true` marker (still supported), OR structurally: a
        // plain object that isn't animation-shaped (no `.begin`, not an
        // `.animate` builder, not an array). Every real call site in this
        // codebase already marks its config with `_playConfig`, but a bare
        // `{ runTime: ... }` passed WITHOUT the marker previously fell through
        // to `anims` and crashed on `a.begin()` -- a real footgun (see GitHub
        // issue #19) since the marker is undocumented and easy to omit. Any
        // object this check newly accepts as config was previously guaranteed
        // to crash, so this is a strictly safer, backward-compatible fix.
        const looksLikeConfig = last != null && typeof last === "object" && !Array.isArray(last) &&
            (last._playConfig || (typeof last.begin !== "function" && !last._isAnimateBuilder));
        if (animations.length && looksLikeConfig) {
            config = animations.pop();
        }
        const given = animations.flat().filter(Boolean);
        if (given.length === 0)
            return this;
        // Marker anchors: `at` (seconds or "beat:12") + `offset` set when the
        // play starts -- the scene holds until then; `until` sets when it ends.
        // Animations that took their target from a mobject's state when they
        // were written (a `.animate` builder, also one already built inside an
        // AnimationGroup / LaggedStart / Succession; ApplyFunction-style
        // self-transforms) were built before the hold, so after a hold each
        // re-derives its target from the mobject's current state: the play then
        // behaves as if every animation passed to it was built when it starts.
        let runTimeOverride = config.runTime;
        if (config.at != null || config.offset != null || config.until != null) {
            const before = this.time;
            runTimeOverride = await this._applyAnchors(config, runTimeOverride);
            if (this.time !== before)
                for (const a of given)
                    retargetAfterHold(a);
        }
        const anims = given.map((a) => a && a._isAnimateBuilder ? a.build() : a);
        const playIndex = this.playCount++;
        for (const a of anims) {
            if (runTimeOverride != null)
                a.runTime = runTimeOverride;
            // Suspend the target's updaters while the animation runs so an updater and
            // the animation don't fight over the same mobject (manim's default).
            if (a.suspendMobjectUpdating !== false)
                a.mobject?.suspendUpdating?.();
            a.begin();
            for (const m of a.getMobjectsToIntroduce())
                this.add(m);
        }
        // Notify a backend that a play() segment is starting (for caching / ranges).
        const startFrame = this.frameCount;
        let hash = this.hashAnimations(anims, "play");
        const clock = this._clockFingerprint(Math.max(...anims.map((a) => a.runTime)));
        if (clock)
            hash = fnv1a(`${hash}|${clock}`);
        const directive = this.onSegment?.({ index: playIndex, kind: "play", hash, startFrame });
        const skip = !!directive?.skip;
        const totalTime = Math.max(...anims.map((a) => a.runTime));
        const nFrames = this._anchorFrames ?? Math.max(1, Math.round(totalTime * this.fps));
        this._anchorFrames = null;
        const dt = totalTime / nFrames;
        this.log("play", `play: ${anims.length} animation(s)`, {
            index: playIndex, count: anims.length, runTime: totalTime, nFrames, startFrame,
        });
        this._notifySegmentStart({
            index: playIndex, kind: "play", startFrame, time: this.time, runTime: totalTime,
            animations: anims, config, skipped: skip,
        });
        for (let f = 1; f <= nFrames; f++) {
            const elapsed = (f / nFrames) * totalTime;
            for (const a of anims) {
                const localAlpha = a.runTime === 0 ? 1 : Math.max(0, Math.min(1, elapsed / a.runTime));
                a.interpolate(localAlpha);
            }
            this.updateMobjects(dt);
            this._tickTasks(dt);
            this.time += dt;
            if (skip) {
                this._clockTick(true);
                this.frameCount++;
            }
            else
                await this.emitFrame();
        }
        const playRecord = { index: playIndex, kind: "play", hash, startFrame, endFrame: this.frameCount };
        this.playRecords.push(playRecord);
        this._notifySegmentEnd(playRecord);
        for (const a of anims) {
            a.finish();
            // Resume updaters that were suspended for the duration of the animation.
            if (a.suspendMobjectUpdating !== false)
                a.mobject?.resumeUpdating?.();
            for (const m of a.getMobjectsToIntroduce())
                this.add(m);
            for (const m of a.getMobjectsToRemove())
                this.remove(m);
            // ReplacementTransform introduces its target explicitly.
            if (a.introduced)
                this.add(a.introduced);
        }
        this._settle();
        return this;
    }
    // Resolve play()'s at/offset/until: hold until the start (a real wait()
    // segment), return the run time `until` implies (or the given one).
    async _applyAnchors(config, runTime) {
        const start = config.at != null ? this.resolveTime(config.at, config.offset ?? 0) : this.time + (config.offset ?? 0);
        const gap = start - this.time;
        if (gap < -ANCHOR_TOLERANCE) {
            throw new Error(`play(): anchor ${JSON.stringify(config.at ?? null)}${config.offset ? ` + ${config.offset}s` : ""} is ${start.toFixed(4)}s, ` +
                `but the scene clock is already at ${this.time.toFixed(4)}s (earlier animations run past it)`);
        }
        if (gap > ANCHOR_TOLERANCE)
            await this._holdTo(start);
        if (config.until == null)
            return runTime;
        if (runTime != null)
            throw new Error("play(): pass either runTime or until, not both");
        const end = this.resolveTime(config.until);
        if (!(end - this.time > ANCHOR_TOLERANCE)) {
            throw new Error(`play(): until ${JSON.stringify(config.until)} (${end.toFixed(4)}s) is not after the start (${this.time.toFixed(4)}s)`);
        }
        this._anchorFrames = Math.max(1, Math.round(end * this.fps) - this.frameCount);
        return end - this.time;
    }
    // Conservative proof for the built-in update path. Custom update hooks
    // (including video clips and moving/3D cameras) can change pixels without
    // registered updaters, so they retain ordinary rendering. Backend opt-in
    // keeps user callbacks and browser/PNG exporters on their existing path.
    canRepeatWaitFrame() {
        if (!this.frameHandler.repeat || this.emitFrame !== Scene.prototype.emitFrame ||
            this.updateMobjects !== Scene.prototype.updateMobjects || this._tasks.some(t => !t.done) ||
            this.functionTracks.length > 0 || this._observers.some((o) => o.editsGeometry))
            return false;
        const camera = this.camera;
        if (camera && (Object.getPrototypeOf(camera) !== Camera.prototype || camera.frame ||
            camera.effects?.length || camera.frameEffects?.length ||
            Object.values(camera).some(value => typeof value === "function")))
            return false;
        const staticFamily = (m) => m.update === Mobject.prototype.update &&
            m.updaters.length === 0 && m.submobjects.every(staticFamily);
        return this.mobjects.every(staticFamily);
    }
    // Hold the current frame for `duration` seconds (runs updaters each frame).
    async wait(duration = 1) {
        const nFrames = this._anchorFrames ?? Math.max(1, Math.round(duration * this.fps));
        this._anchorFrames = null;
        const dt = duration / nFrames;
        const playIndex = this.playCount++;
        const startFrame = this.frameCount;
        // A wait's content depends on the visible mobjects + duration. The
        // fingerprint must be FAMILY-DEEP: containers (Group/VGroup/Code/
        // MathTex) hold all drawable state in submobjects and have no own
        // points, so a top-level-only fingerprint hashed every hold over them
        // identically -- later holds replayed the first hold's cached frames
        // within a single render. Include per-leaf position + paint + opacity.
        const fp = this._sceneContentFingerprint();
        const clock = this._clockFingerprint(duration);
        const hash = this.hashAnimations([{ constructor: { name: "Wait" }, runTime: duration, mobject: { points: [], submobjects: [] } }], `wait:${duration}:${fp}${clock ? `:${clock}` : ""}`);
        const directive = this.onSegment?.({ index: playIndex, kind: "wait", hash, startFrame });
        const skip = !!directive?.skip;
        this.log("wait", `wait: ${duration}s`, { index: playIndex, duration, nFrames, startFrame });
        const repeat = !skip && this.canRepeatWaitFrame();
        this._notifySegmentStart({
            index: playIndex, kind: "wait", startFrame, time: this.time, runTime: duration,
            animations: [], config: {}, skipped: skip,
        });
        for (let f = 0; f < nFrames; f++) {
            this.updateMobjects(dt);
            this._tickTasks(dt);
            this.time += dt;
            if (skip) {
                this._clockTick(true);
                this.frameCount++;
            }
            else
                await this.emitFrame(repeat && f > 0);
        }
        const waitRecord = { index: playIndex, kind: "wait", hash, startFrame, endFrame: this.frameCount };
        this.playRecords.push(waitRecord);
        this._notifySegmentEnd(waitRecord);
        return this;
    }
    /**
     * Hold at a NAMED time event (Motion Canvas's `waitUntil`). The hold
     * duration is `timeEvents[name]` from SceneConfig when present, else
     * `fallbackDuration` — the config map is the editor-less equivalent of
     * MC's draggable events: retime a scene without touching construct().
     */
    async waitUntil(name, fallbackDuration = 1) {
        const duration = this.timeEvents[name] ?? fallbackDuration;
        this.timeEventRecords.push({ name, time: this.time, duration });
        this.log("waitUntil", `waitUntil: ${name} (${duration}s)`, { name, duration });
        if (duration <= 0)
            return this;
        return this.wait(duration);
    }
    /**
     * Start a BACKGROUND task (Motion Canvas's `spawn`): a generator yielding
     * animation steps that advance alongside the foreground play()/wait()
     * frames. Yield an Animation to run it, or a number to idle that many
     * seconds. The task only progresses while frames are being emitted (it is
     * ticked by the same clock as updaters), so it is fully deterministic.
     *
     * ```ts
     * const orbit = scene.spawn(function* () {
     *   while (true) yield new Rotate(dot, { angle: Math.PI, runTime: 2 });
     * });
     * await scene.play(...foreground...);
     * orbit.cancel();
     * ```
     */
    spawn(source) {
        let it;
        const resolved = typeof source === "function" ? source() : source;
        if (resolved && typeof resolved[Symbol.iterator] === "function") {
            it = resolved[Symbol.iterator]();
        }
        else {
            it = resolved;
        }
        const task = { iterator: it, current: null, done: false, onDone: [], stepping: false, returnPending: false };
        this._tasks.push(task);
        const finish = () => this._finishTask(task);
        return {
            cancel: () => {
                if (task.done)
                    return;
                finish();
                // Run the generator's `finally` blocks, once. A generator that is
                // executing right now (a task cancelling itself) cannot be returned
                // re-entrantly; _tickTasks does it as soon as its step comes back.
                if (task.stepping)
                    task.returnPending = true;
                else
                    task.iterator.return?.();
            },
            join: async () => {
                while (!task.done)
                    await this.wait(1 / this.fps);
            },
            get done() { return task.done; },
        };
    }
    /** Sugar over spawn(): run `factory()`'s animation forever (MC's infinite
     *  `loop`). Cancel the returned handle to stop it. */
    loopForever(factory) {
        return this.spawn(function* () {
            for (;;)
                yield factory();
        });
    }
    _finishTask(task) {
        if (task.done)
            return;
        task.done = true;
        for (const cb of task.onDone)
            cb();
        task.onDone.length = 0;
    }
    /**
     * End every live background task the way cancel() does: mark it done and
     * call its generator's `return()` once, so `finally` blocks run. Called when
     * the scene itself ends (render()/runConstruct() and the render paths built
     * on them), never at the end of a play(): a task may outlive a play(). Every
     * task is cancelled even if one `finally` throws; the first such error is
     * rethrown afterwards. Idempotent.
     */
    dispose() {
        let failed = false;
        let error;
        for (const task of this._tasks.slice()) {
            if (task.done)
                continue;
            this._finishTask(task);
            try {
                if (task.stepping)
                    task.returnPending = true;
                else
                    task.iterator.return?.();
            }
            catch (e) {
                if (!failed) {
                    failed = true;
                    error = e;
                }
            }
        }
        this._tasks = this._tasks.filter((t) => !t.done);
        if (failed)
            throw error;
    }
    // Advance every live background task by dt: pull the next step from its
    // iterator when idle, interpolate the current animation, finish and move
    // on when it completes. Runs from the play()/wait() frame loops right
    // after updateMobjects — background tasks are clocked exactly like
    // updaters and never emit frames themselves.
    _tickTasks(dt) {
        if (this._tasks.length === 0)
            return;
        for (const task of this._tasks) {
            if (task.done)
                continue;
            let budget = dt;
            let pulls = 0;
            // A step can complete mid-frame; the remainder of the frame flows into
            // the next step so long chains don't drift by a frame per step. The
            // pull cap breaks a generator that yields zero-duration steps forever
            // (`while (true) yield 0;`) instead of hanging the frame loop.
            try {
                while (budget > 1e-12 && !task.done && pulls < 1000) {
                    if (!task.current) {
                        pulls++;
                        task.stepping = true;
                        let next;
                        try {
                            next = task.iterator.next();
                        }
                        catch (e) {
                            // A generator that threw is finished (iterator protocol): mark the
                            // task done so the error surfaces once, not on every later frame.
                            // return() is NOT called: there is nothing left to unwind.
                            task.stepping = false;
                            task.returnPending = false;
                            task.current = null;
                            this._finishTask(task);
                            throw e;
                        }
                        task.stepping = false;
                        if (task.returnPending) {
                            // cancel() ran during this step: finish the generator now.
                            task.returnPending = false;
                            if (!next.done)
                                task.iterator.return?.();
                            break;
                        }
                        if (next.done) {
                            this._finishTask(task);
                            break;
                        }
                        const step = next.value;
                        if (typeof step === "number") {
                            task.current = { runTime: Math.max(0, step), elapsed: 0 };
                        }
                        else if (step && typeof step.begin === "function") {
                            const anim = step._isAnimateBuilder ? step.build() : step;
                            anim.begin();
                            for (const m of anim.getMobjectsToIntroduce?.() ?? [])
                                this.add(m);
                            task.current = { anim, runTime: Math.max(anim.runTime ?? 0, 0), elapsed: 0 };
                        }
                        else if (step && step._isAnimateBuilder) {
                            const anim = step.build();
                            anim.begin();
                            for (const m of anim.getMobjectsToIntroduce?.() ?? [])
                                this.add(m);
                            task.current = { anim, runTime: Math.max(anim.runTime ?? 0, 0), elapsed: 0 };
                        }
                        else {
                            // Unknown step (null/undefined/other): skip it.
                            task.current = { runTime: 0, elapsed: 0 };
                        }
                    }
                    const cur = task.current;
                    const advance = Math.min(budget, cur.runTime - cur.elapsed);
                    cur.elapsed += advance;
                    budget -= advance;
                    if (cur.anim) {
                        const alpha = cur.runTime === 0 ? 1 : Math.min(1, cur.elapsed / cur.runTime);
                        cur.anim.interpolate(alpha);
                    }
                    if (cur.elapsed >= cur.runTime - 1e-12) {
                        if (cur.anim) {
                            cur.anim.finish();
                            for (const m of cur.anim.getMobjectsToIntroduce?.() ?? [])
                                this.add(m);
                            for (const m of cur.anim.getMobjectsToRemove?.() ?? [])
                                this.remove(m);
                        }
                        task.current = null;
                    }
                }
            }
            catch (e) {
                if (!task.done) {
                    // An animation step (begin/interpolate/finish) threw: the generator
                    // itself did not, so finish the task and unwind it once like cancel().
                    task.current = null;
                    this._finishTask(task);
                    try {
                        task.iterator.return?.();
                    }
                    catch { /* the step error wins */ }
                }
                throw e;
            }
        }
        // Drop finished tasks so a long render doesn't accumulate dead entries.
        this._tasks = this._tasks.filter((t) => !t.done);
    }
    // Add mobjects and show them for a moment (manim's self.add + a frame).
    async pause(duration = 0.5) {
        return this.wait(duration);
    }
    // Full run: emit an initial frame, then the user's construct().
    async render() {
        // A scene run (see "Scene runs" in core/noise.ts): nested in
        // runConstruct()'s, or on its own when called directly.
        await runAndDispose(this, () => inSceneRun(() => this.construct()));
        this.finalizeSections();
        return this;
    }
}
/**
 * Run `fn` (a scene run), then dispose the scene's still-live background tasks
 * (see Scene.dispose()). If `fn` threw, tasks are still disposed but that
 * error wins over any error from a `finally`.
 */
export async function runAndDispose(scene, fn) {
    try {
        await fn();
    }
    catch (e) {
        try {
            scene.dispose();
        }
        catch { /* the run's own error wins */ }
        throw e;
    }
    scene.dispose();
}
/** FNV-1a 32-bit hash, returned as an 8-char hex string. Deterministic + fast.
 *  Exported so callers outside Scene (e.g. node.ts's render-config cache-key
 *  fingerprint) can reuse the same algorithm instead of duplicating it. */
export function fnv1a(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
}
/**
 * Fingerprint the render-time config that affects final pixel output but is
 * invisible to hashAnimations() above (which only looks at animation/mobject
 * content): resolution, background, fps, transparency, and (for a 3D camera)
 * orientation/zoom/rasterizer settings AT render() CALL TIME.
 *
 * Confirmed bug this fixes: node.ts/node-parallel.ts's partial-segment cache
 * used to key solely off hashAnimations()'s content hash, so re-rendering the
 * identical scene code with a different background/resolution/3D camera
 * setting (or this session's new camera.superSample anti-aliasing option)
 * silently reused a stale cached segment from a run with different config --
 * e.g. asking for a blue background produced red output, because a cached
 * red segment matched the (config-blind) content hash. Salting every partial
 * filename with this fingerprint's return value fixes that.
 *
 * Deliberately shared between node.ts and node-parallel.ts (rather than each
 * computing its own) so both cache paths stay byte-compatible, matching the
 * existing "single source of truth" convention for their partial files
 * (see node-parallel.ts's own header comment).
 *
 * Does NOT cover camera state that changes mid-scene (ambient rotation,
 * moveCamera) -- that would require per-segment camera fingerprinting inside
 * hashAnimations() itself, a separate, harder problem left alone here.
 */
export function computeRenderConfigHash(config) {
    const parts = [config.pixelWidth, config.pixelHeight, config.background, config.fps, !!config.transparent];
    const c = config.camera;
    if (c && typeof c.projectionDepth === "function") {
        parts.push(c.phi, c.theta, c.gamma ?? 0, c.zoom ?? 1, c.superSample ?? 1, !!c.disableZBuffer, !!c.flatShading, c.focalDistance ?? "");
    }
    // Camera-motion effects registered before render start (appended only when
    // present, so the hash of an effect-free camera is unchanged).
    const fx = c?.effectsFingerprint?.();
    if (fx)
        parts.push(`camfx:${fx}`);
    return fnv1a(parts.join("|"));
}
// JSON.stringify with recursively-sorted object keys, so two params objects
// with the same contents in different insertion order hash identically.
function stableStringify(value) {
    if (value === null || typeof value !== "object")
        return JSON.stringify(value);
    if (Array.isArray(value))
        return `[${value.map(stableStringify).join(",")}]`;
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(",")}}`;
}
/**
 * Fingerprint a render's scene params for the partial-segment cache key.
 * Params change what construct() builds, but hashAnimations() can miss that
 * (e.g. a param used only in a raster label) — and two personalized renders
 * writing to the same output directory MUST NOT collide on cached partials.
 * Shared by node.ts and node-parallel.ts the same way computeRenderConfigHash
 * is, so parallel and sequential partials stay interchangeable.
 */
export function computeParamsHash(params) {
    return fnv1a(stableStringify(params));
}
//# sourceMappingURL=Scene.js.map