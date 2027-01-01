import { Fingerprinter, fnv1a } from "./fingerprint.ts";
import { Mobject } from "../mobject/Mobject.ts";
import { Camera } from "../renderer/CanvasRenderer.ts";
import type { AutoMatchingConfig } from "../animation/auto_matching.ts";
import { PlayableKeyframeTrack } from "../reactive/keyframes.ts";
import type { Keyframe, KeyframeTrackOptions } from "../animation/keyframe_track.ts";
import { MarkerTable } from "../timeline/markers.ts";
import type { Marker, MarkerSidecar, TimeRef } from "../timeline/markers.ts";
import { SceneState } from "./scene_state.ts";
/** A frame callback invoked once per frame with the top-level mobjects. */
export type FrameHandler = ((mobjects: Mobject[], frameCount: number, time: number) => void | Promise<void>) & {
    /** Optional backend fast path for subsequent frames of a static wait.
     * Called INSTEAD of the ordinary callback, once per frame with the same
     * clock semantics. The first frame of every wait uses the ordinary callback.
     * Leave unset when a callback itself changes scene state. */
    repeat?: (mobjects: Mobject[], frameCount: number, time: number) => void | Promise<void>;
};
/** A scheduled audio clip. */
export interface SceneSound {
    file: string;
    time: number;
    gain: number;
}
/** Section types, mirroring manim's `PresentationSectionType`. */
export declare const SectionType: {
    readonly NORMAL: "section.normal";
    readonly SKIP: "section.skip";
    readonly LOOP: "section.loop";
    readonly COMPLETE_LOOP: "section.complete_loop";
};
/**
 * A section boundary, recorded by `nextSection()`. `startFrame` is the frame
 * count at the moment the section began; the backend fills `endFrame` when the
 * next section starts (or at end of render).
 */
export interface SceneSection {
    name: string;
    type: string;
    skipAnimations: boolean;
    startFrame: number;
    endFrame: number;
    id: number;
    /** Presenter-mode speaker notes for this section, if given to nextSection(). */
    notes?: string;
}
/** A descriptor recorded for each play() call, used for content-addressed caching. */
export interface PlayRecord {
    index: number;
    kind: string;
    hash: string;
    startFrame: number;
    endFrame: number;
    /** True for a segment that must be rendered every time (a `wait()` with a stop condition, or frames that depend on code the key cannot read): never reuse a cached partial for it. */
    uncached?: boolean;
}
/** Options of {@link Scene.wait}. */
export interface WaitOptions {
    /** Seconds to hold (the maximum, when `stopCondition` is given). Only read in the `wait({ ... })` form. Default 1. */
    duration?: number;
    /** Checked after each frame: the hold ends once it returns true. The hold is then not cached. */
    stopCondition?: () => boolean;
    /** true: hold the picture without running updaters or background tasks. Ignored with `stopCondition`. */
    frozenFrame?: boolean;
}
/**
 * How play()/wait() turn a length in seconds into a number of frames.
 *
 * - `"grid"` (the default): every segment ends on frame `round(t * fps)` for
 *   the scene time `t` it ends at, so the video never is more than half a
 *   frame away from `scene.time`, where sounds and voiceovers are placed. A
 *   segment too short to reach the next frame draws none.
 * - `"segment"`: every segment rounds its own length (at least one frame), so
 *   the rounding errors of a scene add up and the video drifts from
 *   `scene.time`.
 */
export type FrameRounding = "segment" | "grid";
/** Configuration accepted by the Scene constructor. */
export interface SceneConfig {
    fps?: number;
    /** See {@link FrameRounding}. Default: the config key `frame_rounding`, else `"grid"`. */
    frameRounding?: FrameRounding;
    /** Seed of the random numbers of this scene, see `random()`. Default: the config key `seed`, else none. */
    seed?: number | null;
    camera?: Camera | null;
    frameHandler?: FrameHandler;
    /** Schema-validated scene params (Remotion-style) — see scene_params.ts. */
    params?: Record<string, any>;
    /** Named time-event durations for waitUntil() (Motion Canvas's editor-
     *  draggable time events, expressed as config): `{ intro: 2.5 }` makes
     *  `waitUntil("intro")` hold 2.5s regardless of its inline fallback. */
    timeEvents?: Record<string, number>;
    /** Timing markers (beat:N, bar:N, section:name, word:N, cue:name) that
     *  play()'s `at` / `until` can anchor to: a list or a sidecar object. */
    markers?: Marker[] | MarkerSidecar;
    [key: string]: any;
}
/** A pure function of scene time driving one channel of a mobject (see Scene.functionTrack). */
export interface FunctionTrack {
    target: Mobject;
    channel: string;
    fn: (t: number) => any;
    /** Where the function lives, so a timeline can point back at the code. */
    ref?: {
        module: string;
        export: string;
    };
    apply: (target: Mobject, value: any) => void;
}
/** Options for Scene.functionTrack(). */
export interface FunctionTrackOptions {
    /** Module path + export name of `fn`, recorded in timeline.json. */
    ref?: {
        module: string;
        export: string;
    };
    /** How to apply a value (default: a built-in applier for the channel, else a property set). */
    apply?: (target: Mobject, value: any) => void;
}
/** Handle to a background task started with Scene.spawn(). */
export interface TaskHandle {
    /** Stop the task where it is (its current animation is left mid-state).
     *  Calls the generator's `return()` once, so its `finally` blocks run; an
     *  error thrown there propagates from cancel() (or from the frame loop when
     *  another task or an updater cancelled it). A no-op once the task is done. */
    cancel(): void;
    /** Emit frames (holding the scene) until the task runs to completion.
     *  Resolves immediately if the task is already done or canceled. */
    join(): Promise<void>;
    /** True once the task's generator is exhausted or cancel() was called. */
    readonly done: boolean;
}
/** What a {@link SceneObserver} is told when a play()/wait() segment starts. */
export interface SceneSegmentStart {
    /** 0-based segment ordinal (same numbering as PlayRecord.index). */
    index: number;
    kind: "play" | "wait";
    /** Frame count when the segment began (its first frame's index). */
    startFrame: number;
    /** Scene clock time when the segment began, in seconds. */
    time: number;
    /** Segment length in seconds (max runTime for a play, duration for a wait). */
    runTime: number;
    /** Its number of frames. A wait() with a stop condition can end before the last one. */
    frames: number;
    /** The animations of a play() segment (empty for a wait). */
    animations: any[];
    /** The trailing play() config object, if one was passed ({} otherwise). */
    config: Record<string, any>;
    /** True when a backend asked for the segment's frames to be skipped. */
    skipped: boolean;
}
/** What a {@link SceneObserver} is told once per frame. */
export interface SceneFrameInfo {
    /** Index of the frame being produced (Scene.frameCount before increment). */
    frame: number;
    /** Scene clock time this frame shows, in seconds. */
    time: number;
    /** The scene's top-level mobjects (live objects: copy if you keep them). */
    mobjects: Mobject[];
    /** True when the frame is counted but not drawn (a skipped segment). */
    skipped: boolean;
}
/**
 * An input event delivered to `scene.on()` listeners. `type` uses the DOM
 * names (`pointerdown`, `pointermove`, `pointerup`, `wheel`, `keydown`,
 * `keyup`); any other string works for events of your own. The fields that
 * apply to an event are set by whoever emits it.
 */
export interface SceneEvent {
    type: string;
    /** Scene time in seconds when the event was delivered. */
    time: number;
    /** The scene the event was emitted on. */
    scene: Scene;
    /** Pointer position in scene coordinates, or null where the camera has no inverse. */
    point?: number[] | null;
    /** Pointer position in canvas pixels. */
    pixel?: [number, number];
    button?: number;
    buttons?: number;
    deltaX?: number;
    deltaY?: number;
    key?: string;
    code?: string;
    altKey?: boolean;
    ctrlKey?: boolean;
    metaKey?: boolean;
    shiftKey?: boolean;
    repeat?: boolean;
    /** The DOM event this came from, when there is one. */
    originalEvent?: unknown;
    [key: string]: unknown;
}
export type SceneEventType = "pointerdown" | "pointermove" | "pointerup" | "wheel" | "keydown" | "keyup" | (string & {});
export type SceneEventHandler = (event: SceneEvent) => void;
/**
 * A listener on the scene clock, attached with Scene.observe(). Used by seek
 * recording (src/scene/seek.ts) and the timeline recorder
 * (src/timeline/recorder.ts). Observers are read-only, with ONE documented
 * exception: the placement stage. An observer may write geometry only when it
 * runs in that stage, that is, when it sets a negative `priority` and
 * `editsGeometry: true` (what `attachPlacementHook` does). The frame is then
 * evaluated in this order: updaters, camera effects, function tracks,
 * placement-stage observers (priority < 0), `stage: "after-placement"`
 * updaters, then every other observer (recorders, inspectors) and drawing.
 */
export interface SceneObserver {
    /**
     * Order among observers for the per-frame hook: lower runs first, ties keep
     * attach order. Default 0. Negative priorities form the placement stage
     * (see the interface comment): they run before the `after-placement`
     * updaters and before every observer with priority >= 0, so recorders
     * attached earlier still see their result.
     */
    priority?: number;
    /** True for a placement-stage observer that writes geometry. Such an observer defeats the repeated-hold-frame shortcut. */
    editsGeometry?: boolean;
    /**
     * Contribution to the partial-movie segment hash: anything that changes what
     * this observer writes (solver identity, options, state) must change this
     * string, or a cached segment can replay stale frames. Observers that write
     * nothing return nothing.
     */
    fingerprint?(): string;
    /**
     * Called once after a play() segment's animations have finished (their final
     * state assigned), before the next segment. A placement-stage observer
     * re-places here, so the state the scene is left in between play() calls is
     * the placed state, not the raw animation end state.
     */
    settled?(info: SceneFrameInfo): void;
    segmentStart?(info: SceneSegmentStart): void;
    frame?(info: SceneFrameInfo): void;
    segmentEnd?(record: PlayRecord): void;
}
export declare class Scene {
    mobjects: Mobject[];
    fps: number;
    camera: Camera | null;
    /** Schema-validated params this render was invoked with (default {}).
     *  Scene subclasses read them in construct() via `this.params`; bare
     *  construct functions receive them as a 2nd argument instead. */
    params: Record<string, any>;
    frameHandler: FrameHandler;
    time: number;
    frameCount: number;
    /** How play()/wait() lengths become frame counts; see {@link FrameRounding}. Set it before the first play(). */
    frameRounding: FrameRounding;
    /** Seed of the random numbers in `construct()` (manim's `random_seed`), or null. */
    randomSeed: number | null;
    sounds: SceneSound[];
    /** waitUntil() duration overrides by event name (see SceneConfig.timeEvents). */
    timeEvents: Record<string, number>;
    /** Chronological record of waitUntil() events: name + the scene time at
     *  which each STARTED (tooling / assertions can read the timeline back). */
    timeEventRecords: Array<{
        name: string;
        time: number;
        duration: number;
    }>;
    private _tasks;
    private _observers;
    private _listeners;
    /**
     * Whether `_emit()` delivers events to `on()` listeners. True by default.
     * The browser recorders (`record`, `recordVideo`, `recordMp4`, ...) set it
     * to false unless called with `liveInput: true`, so a recording does not
     * depend on what the user happened to press while it ran.
     */
    acceptsEvents: boolean;
    /** Timing markers that play()'s `at` / `until` anchor to. */
    markers: MarkerTable;
    /** Function-of-time tracks registered with functionTrack(), applied every frame. */
    functionTracks: FunctionTrack[];
    /** Property-keyframe tracks created via track() (mirrors sounds/sections). */
    keyframeTracks: PlayableKeyframeTrack<any>[];
    sections: SceneSection[];
    private _sectionId;
    playCount: number;
    playRecords: PlayRecord[];
    /**
     * Optional hook invoked by a backend at the start of each play()/wait segment,
     * BEFORE any frames are emitted. It receives a descriptor and returns
     * per-segment directives:
     *   { skip: true }  — don't render this segment's frames (still advance time)
     * Used by node.ts for caching and from/upto animation ranges.
     * `rec.uncached` is true for a segment whose frames must not come from a
     * cache (a `wait()` with a stop condition, or one that runs code the key
     * cannot read, see docs/cli.md); skipping it for another reason
     * (a frame range, another worker's segment) is still fine.
     */
    onSegment?: (rec: {
        index: number;
        kind: string;
        hash: string;
        startFrame: number;
        uncached?: boolean;
    }) => {
        skip?: boolean;
    } | undefined;
    /**
     * Optional observability hook. When set, the Scene emits lightweight,
     * structured log events at interesting moments (play/wait start, section
     * boundaries). DEFAULT-OFF: if unset, `log()` is a no-op and there is no
     * behavior change. Useful for embedding the engine in a playground/UI or for
     * tracing what a construct() is doing without touching stdout.
     */
    onLog?: (level: string, msg: string, data?: any) => void;
    constructor(config?: SceneConfig);
    /** Add (or move) a timing marker, e.g. `addMarker("cue:door", 3.2)`. */
    addMarker(id: string, t: number, label?: string): this;
    /** Add timing markers from a list or a sidecar (`{ beats, bars, sections, words, cues, markers }`). */
    addMarkers(input: Marker[] | MarkerSidecar): this;
    /** Seconds of marker `id`; throws for an unknown id. */
    markerTime(id: string): number;
    /** Resolve seconds, a marker id, or `{ marker, offset }` to seconds of scene clock. */
    resolveTime(ref: TimeRef, offset?: number): number;
    /**
     * Hold the scene until a marker (or an absolute time), plus `offset`
     * seconds. A no-op when the clock is already there; throws when the clock
     * has already passed it, so a late anchor is never silently ignored.
     */
    waitUntilMarker(at: TimeRef, offset?: number): Promise<this>;
    private _anchorFrames;
    private _frameDt;
    /**
     * Frames for the segment about to start, `duration` seconds long: the anchor
     * count if one is set, else by {@link Scene.frameRounding}. 0 is possible in
     * `"grid"` mode only: the segment then moves the clock without a frame.
     * @internal
     */
    protected _segmentFrames(duration: number, atLeast?: number): number;
    private _frameSalt;
    private _holdTo;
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
    functionTrack(target: Mobject, channel: string, fn: (t: number) => any, options?: FunctionTrackOptions): () => void;
    /**
     * Attach an observer to the scene clock (read-only, except a placement-stage
     * observer: see {@link SceneObserver}): it is told when each
     * play()/wait() segment starts and ends, and once per frame (drawn or
     * skipped) just before the frame is handed to the backend. Returns a
     * function that detaches it. With no observer attached the frame loop is
     * unchanged.
     */
    observe(observer: SceneObserver): () => void;
    protected _clockTick(skipped: boolean): void;
    private _runObservers;
    private _settle;
    private _driveMediaLayers;
    private _clockFingerprint;
    private _notifySegmentStart;
    private _notifySegmentEnd;
    /**
     * Listen for an input event on this scene: `pointerdown`, `pointermove`,
     * `pointerup`, `wheel`, `keydown`, `keyup`, or a name of your own. Returns
     * a function that removes the listener. Listeners run in the order they
     * were added. Nothing emits these events in a Node render, so a listener
     * there is never called and the render is unaffected.
     */
    on(type: SceneEventType, handler: SceneEventHandler): () => void;
    /**
     * Remove a listener added with `on()`. Without `handler`, removes every
     * listener of `type`. Removing one that is not there does nothing.
     */
    off(type: SceneEventType, handler?: SceneEventHandler): this;
    /** How many listeners `type` has. */
    listenerCount(type: SceneEventType): number;
    /**
     * Deliver an event to the listeners of `type`. Called by whatever turns
     * real input into scene events (and by tests); `type`, `time` and `scene`
     * are filled in. Returns false, delivering nothing, when there are no
     * listeners or `acceptsEvents` is false. Every listener runs even if one
     * throws; the first error is thrown again afterwards.
     */
    _emit(type: SceneEventType, data?: Record<string, unknown>): boolean;
    /**
     * Emit a structured log event through the optional `onLog` hook. With the
     * config `verbosity: "DEBUG"` it is also printed. Neither is so by default.
     */
    log(level: string, msg: string, data?: any): void;
    /**
     * Start a new section (manim's `self.next_section(...)`). Records the section
     * boundary at the current frame. The backend uses these boundaries to split
     * the rendered video into per-section files + a JSON index.
     */
    nextSection(name?: string, type?: string, skipAnimations?: boolean, notes?: string): this;
    /** Close out the final open section (called by the backend at end of render). */
    finalizeSections(): void;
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
    autoAnimateToNextSection(name: string, buildNext: () => void | Promise<void>, config?: AutoMatchingConfig & {
        type?: string;
        skipAnimations?: boolean;
    }): Promise<this>;
    /**
     * Compute a stable content hash for a set of animations, for caching: what
     * each animation is and holds (see fingerprint.ts), the frame rate, the
     * number of mobjects on screen, and the mobjects none of them animates.
     * Content-addressed (like manim), NOT object identity, so the same
     * construct() re-run produces the same hash and reuses partials.
     */
    hashAnimations(anims: any[], kind: string, print?: Fingerprinter): string;
    /** @internal What a scene class changes from frame to frame by itself (a turning camera), as cache-key text. */
    protected _stateFingerprint(_print: Fingerprinter): string;
    private _uncached;
    /** @internal True while a frame of a play() or wait() is drawn; a frame drawn outside them belongs to no segment. */
    _inSegment: boolean;
    private _emitSegmentFrame;
    addSound(file: string, { timeOffset, gain }?: {
        timeOffset?: number;
        gain?: number;
    }): this;
    /** Create a property-keyframe track (mirrors addSound()'s ergonomic).
     *  Bind it to a mobject property with bindTrack() (src/reactive/keyframes.ts). */
    track<T = number>(keyframes: Keyframe<T>[], options?: KeyframeTrackOptions<T>): PlayableKeyframeTrack<T>;
    add(...mobs: (Mobject | Mobject[])[]): this;
    /** Advance exactly ONE frame (Motion Canvas's bare `yield`): emits a
     *  frame and moves the clock by 1/fps. */
    nextFrame(): Promise<void>;
    /** Motion-Canvas-style logger handle (their `useLogger()`): levels route
     *  through the scene's onLog hook (no-op unless wired) AND the console
     *  for warn/error, so ports keep their shape. The config `verbosity: "DEBUG"`
     *  prints all of them, and `log_to_file` writes those from info up. */
    get logger(): {
        debug: (m: any) => void;
        info: (m: any) => void;
        warn: (m: any) => void;
        error: (m: any) => void;
    };
    /** manim parity (add_foreground_mobject(s)): keep these drawn LAST, above
     *  everything later add()s introduce. */
    addForegroundMobject(...mobs: (Mobject | Mobject[])[]): this;
    /** Alias matching manim's plural spelling. */
    addForegroundMobjects(...mobs: (Mobject | Mobject[])[]): this;
    removeForegroundMobject(...mobs: (Mobject | Mobject[])[]): this;
    private _foreground;
    /** @internal */
    _restackForeground(): void;
    /**
     * Take mobjects out of the scene with all their members, wherever they are in
     * it. When only a part of a group goes, the other members take the place of
     * the group in the scene, and the group object keeps all its members (as in
     * Manim CE); `add()` of the group puts it back whole. A shape with members of
     * its own, such as a square with a label added to it, stays. The part is not
     * drawn any more, but stays in its `submobjects`: it moves with the shape and
     * is back in it when it is added again.
     */
    remove(...mobs: (Mobject | Mobject[])[]): this;
    /** Move the given mobjects to the end of the draw list, in the order given, so they draw on top (manim's `bring_to_front`). */
    bringToFront(...mobs: (Mobject | Mobject[])[]): this;
    /** Move the given mobjects to the start of the draw list, in the order given, so they draw underneath (manim's `bring_to_back`). */
    bringToBack(...mobs: (Mobject | Mobject[])[]): this;
    /** Remove every mobject except the given ones, which are kept (and added if absent) in the order given (ManimGL's `remove_all_except`). */
    removeAllExcept(...mobs: (Mobject | Mobject[])[]): this;
    /**
     * Put `newMobject` where `oldMobject` is, keeping its place in the draw
     * order (manim's `Scene.replace`). Looks through the scene's mobjects and
     * then their submobjects, and replaces the first match. Throws if
     * `oldMobject` is not in the scene. Neither mobject is moved or restyled.
     */
    replace(oldMobject: Mobject, newMobject: Mobject): this;
    /** The scene's mobjects that are not also inside another scene mobject's family (manim's `get_top_level_mobjects`). */
    getTopLevelMobjects(): Mobject[];
    /** Every scene mobject with all its submobjects, depth-first in draw order, each listed once (manim's `get_mobject_family_members`). */
    getMobjectFamilyMembers(): Mobject[];
    clear(): this;
    /**
     * True while a backend is writing this scene's frames to an output (a video
     * or image file). Set by the render backends; `restoreState()` refuses to
     * run then, because frames already written cannot be taken back.
     */
    writingFrames: boolean;
    /**
     * Set by the real-time browser backends: called with the milliseconds the
     * scene waited for something other than scene time (a voiceover clip being
     * synthesized), so that playback does not hurry to make up for them.
     */
    onExternalWait: ((ms: number) => void) | null;
    private _savedState;
    /**
     * Take a snapshot of the scene: a copy of every mobject, the draw order,
     * the camera and the scene clock (ManimGL's `SceneState`). Returns the
     * state and also remembers it as the scene's latest one.
     *
     * It copies every mobject, so call it where you need a checkpoint, not
     * every frame. The copies do not use up mobject ids.
     */
    saveState(): SceneState;
    /**
     * Rewind the scene to `state` (default: the latest `saveState()`): mobjects,
     * draw order, camera and the scene clock (`time`, `frameCount`,
     * `playCount`, and the play / time-event / sound records made since).
     *
     * The ORIGINAL mobjects are kept and get their saved data back, member by
     * member, so references held by the scene code (also to children of a
     * group) stay valid and updaters stay attached. Mobjects added since the
     * save leave the scene; removed ones come back.
     *
     * Throws while a render is writing frames (`writingFrames`): the frames
     * already written cannot be rewound. Also during a `play()`, `wait()` or
     * `moveCamera()` that has not ended, except from the `stopCondition` of a
     * `wait()`. Not restored: a mobject that is not in the scene (add a
     * `ValueTracker` to it to have it saved), sections, background
     * tasks (`spawn`), observers, function tracks and markers.
     *
     * A string is the name of a {@link Scene.checkpoint}. The history of
     * {@link Scene.undo} keeps what lies before the state; `redo()` has nothing
     * left after this.
     */
    restoreState(state?: SceneState | string): this;
    private _rewind;
    private _mayRewind;
    /**
     * How many steps `undo()` can go back. Default 0: nothing is remembered,
     * since every `play()`, `wait()` and `moveCamera()` would copy every mobject
     * of the scene. With a lower number the older steps are dropped at the next
     * step, `undo()` or `redo()`. While frames are written to a file nothing is
     * remembered either. A subclass can set it as a field: `undoDepth = 20`.
     */
    undoDepth: number;
    private _undoStack;
    private _redoStack;
    private _checkpoints;
    /** Steps taken so far: every play(), wait() and moveCamera(). */
    /** @internal */ _steps: number;
    private _running;
    /** A wait() is asking its stopCondition, which may call restoreState(): no frame is half done then. */
    private _inStopCondition;
    /** @internal Before every step, with its animations: what they change may be outside the scene, such as a ValueTracker. */
    _remember(animations?: unknown[]): void;
    /** Drop the steps beyond `undoDepth`, the ones farthest from the current state first. */
    private _trimHistory;
    /** @internal Run a step; until it is over the scene cannot be rewound. */
    _step<T>(run: () => Promise<T>): Promise<T>;
    /**
     * ManimGL `undo()`: rewind the scene to where the last `play()`, `wait()` or
     * `moveCamera()` started, as `restoreState()` does. The mobjects its
     * animations changed go back too when they are not in the scene, such as a
     * `ValueTracker`. Returns false when there is nothing to undo. Set
     * {@link Scene.undoDepth} first. Throws during a `play()` and while a render
     * is writing frames.
     */
    undo(): boolean;
    /** ManimGL `redo()`: take back the last `undo()`. Returns false when there is none, also after a new step. */
    redo(): boolean;
    private _moveInHistory;
    /**
     * Take a snapshot under a name, for `restoreState(name)`; the same name
     * again replaces it. It leaves the state that `restoreState()` without a
     * name goes back to as it is.
     */
    checkpoint(name: string): SceneState;
    construct(): Promise<void>;
    emitFrame(repeatPrevious?: boolean): Promise<void>;
    updateMobjects(dt: number): void;
    hasUpdaters(): boolean;
    /**
     * Play one or more animations in parallel for max(runTime). As in CE, a mobject
     * that they animate and that is not in the scene is added first, and stays,
     * unless the animation removes it (`FadeOut`). A plain object as
     * the last argument sets options for this play: `runTime`, `rateFunc` (a
     * function or a registered name), `lagRatio`, and the anchors `at`, `offset`
     * and `until`.
     *
     * As in CE, the first three are set on every animation given here, in
     * place of its own, and stay set on it. A group (`AnimationGroup`,
     * `Succession`, `LaggedStart`, a matching transform) gets them as a whole:
     * its parts keep their own rate functions, which run inside the group's. An
     * animation that plays backwards (`Uncreate`, `Unwrite`) still does.
     *
     * `lagRatio` spreads one animation over the submobjects of its mobject; it does
     * not make the animations given here start one after the other. As in CE it
     * works for `.animate`, `Transform` and what is like it (`FadeIn`, `FadeOut`,
     * `Rotate`, `Indicate`, the `Grow...` ones), `Create`, `Write`,
     * `DrawBorderThenFill` and their opposites, `Homotopy`, `ApplyWave` and
     * `ShowPassingFlash`. An animation that does not use it warns. A group works
     * out its timing when it is built, so it keeps its own `lagRatio`, as in CE.
     */
    play(...animations: any[]): Promise<this>;
    private _play;
    private _applyAnchors;
    private canRepeatWaitFrame;
    /**
     * Hold for `duration` seconds, running updaters each frame.
     *
     * `options.stopCondition` (Manim's `wait(stop_condition=...)`): called after
     * each frame; the hold ends as soon as it returns true, and after `duration`
     * at the latest. At least one frame is always held. Such a hold is never
     * taken from the partial-movie cache, because its length is only known by
     * running it: it is rendered every time, and `onSegment` gets
     * `uncached: true` for it. On a skipped pass (a frame range, a parallel
     * worker's unassigned segments, a seek) the condition is still evaluated,
     * so the hold has the same length there.
     *
     * `options.frozenFrame: true` (Manim CE's `frozen_frame`): hold the picture
     * as it is, without running updaters or background tasks; the scene clock
     * still advances. Ignored when a `stopCondition` is given, as in Manim.
     *
     * `wait({ duration, stopCondition, frozenFrame })` is the same call with
     * the duration inside the options.
     */
    wait(duration?: number | WaitOptions, options?: WaitOptions): Promise<this>;
    private _wait;
    /**
     * Hold at a NAMED time event (Motion Canvas's `waitUntil`). The hold
     * duration is `timeEvents[name]` from SceneConfig when present, else
     * `fallbackDuration` — the config map is the editor-less equivalent of
     * MC's draggable events: retime a scene without touching construct().
     */
    waitUntil(name: string, fallbackDuration?: number): Promise<this>;
    /**
     * Hold until `stopCondition()` returns true, checked after each frame, and
     * for `maxTime` seconds at the latest (ManimGL's `wait_until`; default 60).
     * The same as `wait(maxTime, { stopCondition })`: see {@link Scene.wait}
     * for how such a hold is cached (it is not) and skipped.
     */
    waitUntil(stopCondition: () => boolean, maxTime?: number): Promise<this>;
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
    spawn(source: (() => Iterator<any> | Iterable<any>) | Iterator<any> | Iterable<any>): TaskHandle;
    /** Sugar over spawn(): run `factory()`'s animation forever (MC's infinite
     *  `loop`). Cancel the returned handle to stop it. */
    loopForever(factory: () => any): TaskHandle;
    private _finishTask;
    /**
     * End every live background task the way cancel() does: mark it done and
     * call its generator's `return()` once, so `finally` blocks run. Called when
     * the scene itself ends (render()/runConstruct() and the render paths built
     * on them), never at the end of a play(): a task may outlive a play(). Every
     * task is cancelled even if one `finally` throws; the first such error is
     * rethrown afterwards. Idempotent.
     */
    dispose(): void;
    private _tickTasks;
    pause(duration?: number): Promise<this>;
    render(): Promise<this>;
}
/**
 * Run `fn` (a scene run), then dispose the scene's still-live background tasks
 * (see Scene.dispose()). If `fn` threw, tasks are still disposed but that
 * error wins over any error from a `finally`.
 */
export declare function runAndDispose(scene: Scene, fn: () => Promise<void>): Promise<void>;
export { fnv1a };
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
 * Camera state that changes during the scene is in each segment's own key
 * (hashAnimations()).
 */
export declare function computeRenderConfigHash(config: {
    pixelWidth: number;
    pixelHeight: number;
    background: string;
    fps: number;
    transparent?: boolean;
    camera?: any;
}): string;
/**
 * Fingerprint a render's scene params for the partial-segment cache key.
 * Params change what construct() builds, but hashAnimations() can miss that
 * (e.g. a param used only in a raster label) — and two personalized renders
 * writing to the same output directory MUST NOT collide on cached partials.
 * Shared by node.ts and node-parallel.ts the same way computeRenderConfigHash
 * is, so parallel and sequential partials stay interchangeable.
 */
export declare function computeParamsHash(params: Record<string, any>): string;
//# sourceMappingURL=Scene.d.ts.map