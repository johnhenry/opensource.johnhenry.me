import { Mobject } from "../mobject/Mobject.ts";
import { Camera } from "../renderer/CanvasRenderer.ts";
import type { AutoMatchingConfig } from "../animation/auto_matching.ts";
import { PlayableKeyframeTrack } from "../reactive/keyframes.ts";
import type { Keyframe, KeyframeTrackOptions } from "../animation/keyframe_track.ts";
import { MarkerTable } from "../timeline/markers.ts";
import type { Marker, MarkerSidecar, TimeRef } from "../timeline/markers.ts";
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
}
/** Configuration accepted by the Scene constructor. */
export interface SceneConfig {
    fps?: number;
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
     */
    onSegment?: (rec: {
        index: number;
        kind: string;
        hash: string;
        startFrame: number;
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
     * Emit a structured log event through the optional `onLog` hook. A no-op when
     * `onLog` is unset (default), so this is safe to sprinkle through the engine
     * without any behavior or performance cost in the common case.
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
     * Compute a stable content hash for a set of animations for caching. Based on
     * class names, target mobject ids/point counts, runTime, and the current
     * scene mobject count (so an added mobject invalidates downstream segments).
     */
    hashAnimations(anims: any[], kind: string): string;
    private _sceneContentFingerprint;
    private _untouchedMobjectsFingerprint;
    private _mobjectFingerprint;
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
     *  for warn/error, so ports keep their shape. */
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
    private _restackForeground;
    remove(...mobs: (Mobject | Mobject[])[]): this;
    bringToFront(mob: Mobject): this;
    clear(): this;
    construct(): Promise<void>;
    emitFrame(repeatPrevious?: boolean): Promise<void>;
    updateMobjects(dt: number): void;
    hasUpdaters(): boolean;
    play(...animations: any[]): Promise<this>;
    private _applyAnchors;
    private canRepeatWaitFrame;
    wait(duration?: number): Promise<this>;
    /**
     * Hold at a NAMED time event (Motion Canvas's `waitUntil`). The hold
     * duration is `timeEvents[name]` from SceneConfig when present, else
     * `fallbackDuration` — the config map is the editor-less equivalent of
     * MC's draggable events: retime a scene without touching construct().
     */
    waitUntil(name: string, fallbackDuration?: number): Promise<this>;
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
/** FNV-1a 32-bit hash, returned as an 8-char hex string. Deterministic + fast.
 *  Exported so callers outside Scene (e.g. node.ts's render-config cache-key
 *  fingerprint) can reuse the same algorithm instead of duplicating it. */
export declare function fnv1a(str: string): string;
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