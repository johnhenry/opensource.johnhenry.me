import type { Scene, SceneObserver, SceneSegmentStart, SceneFrameInfo, PlayRecord } from "../scene/Scene.ts";
import type { TimeRef } from "./markers.ts";
export declare const TIMELINE_SCHEMA_VERSION = "0.1.0";
type Value = number | number[] | string;
/** One keyframe in timeline.json. `ease` eases the segment arriving at this key. */
export interface TimelineKey {
    t: number;
    v: Value;
    ease?: string;
    easeOut?: string;
}
export interface TimelineKeyframesTrack {
    kind: "keyframes";
    keys: TimelineKey[];
}
export interface TimelineFunctionTrack {
    kind: "function";
    ref?: {
        module: string;
        export: string;
    };
    sampleRate: number;
    keys: TimelineKey[];
}
export type TimelineTrack = TimelineKeyframesTrack | TimelineFunctionTrack;
export interface TimelineLayer {
    id: string;
    type: string;
    name?: string;
    source?: Record<string, any>;
    timeRange: [TimeRef, TimeRef];
    tracks: Record<string, TimelineTrack>;
    blend: string;
    mask: null | {
        layer: string;
        mode?: string;
        invert?: boolean;
    };
}
export interface TimelineSegment {
    index: number;
    kind: "play" | "wait";
    start: number;
    end: number;
    animations?: string[];
    at?: TimeRef;
    offset?: number;
    until?: TimeRef;
}
export interface TimelineDocument {
    schemaVersion: string;
    generator?: {
        name: string;
        version?: string;
    };
    fps: number;
    duration: number;
    frameCount: number;
    firstFrameTime: number;
    size?: {
        width: number;
        height: number;
    };
    frame?: {
        width: number;
        height: number;
    };
    markers: Array<{
        id: string;
        t: number;
        label?: string;
    }>;
    segments: TimelineSegment[];
    layers: TimelineLayer[];
}
/** Options for {@link TimelineRecorder}. */
export interface TimelineRecorderOptions {
    /**
     * Leave out the frames and segments a backend skipped (`info.skipped`), so
     * the timeline describes only the frames that reach the output. Use it when
     * skipped frames are not in the video, as with an animation range
     * (`fromAnimationNumber`/`uptoAnimationNumber`, CLI `-n`). Times stay
     * scene-clock seconds; `firstFrameTime`, `frameCount` and `duration` then
     * describe the emitted frames. Default false: every clock tick is recorded,
     * skipped or not (a cached segment is skipped but still in the video).
     */
    omitSkippedFrames?: boolean;
}
export interface TimelineBuildOptions {
    generator?: {
        name: string;
        version?: string;
    };
    /** Output size in pixels, recorded as `size`. */
    size?: {
        width: number;
        height: number;
    };
}
/** Records a scene run into a timeline document (see recordTimeline()). */
export declare class TimelineRecorder implements SceneObserver {
    scene: Scene;
    private _layers;
    private _segs;
    private _frameTimes;
    private _detach;
    private _orderCounter;
    private _omitSkipped;
    private _outIndex;
    constructor(scene: Scene, options?: TimelineRecorderOptions);
    /** Stop recording (the document can still be built). */
    detach(): void;
    segmentStart(info: SceneSegmentStart): void;
    private _startSample;
    private _pending;
    private _pendingStart;
    segmentEnd(record: PlayRecord): void;
    frame(info: SceneFrameInfo): void;
    private _layerOf;
    /** Build the timeline document from everything recorded so far. */
    build(options?: TimelineBuildOptions): TimelineDocument;
}
/**
 * Start recording a scene's timeline. Attach BEFORE construct() runs; call
 * `.build()` afterwards for the timeline document.
 *
 * ```ts
 * const scene = new MyScene({ fps: 30 });
 * const rec = recordTimeline(scene);
 * await scene.render();
 * const doc = rec.build();
 * ```
 */
export declare function recordTimeline(scene: Scene, options?: TimelineRecorderOptions): TimelineRecorder;
/**
 * Bake any function of time (a simulation, a noise field) into linear keys at
 * `fps`, simplified within `tolerance`. For stateful simulations, step them
 * in order inside `fn` -- it is called with increasing t exactly once each.
 */
export declare function bakeKeyframes(fn: (t: number) => number | number[], start: number, end: number, fps: number, tolerance?: number): TimelineKey[];
/**
 * Evaluate a timeline track at time `t` (seconds of scene clock): keys hold
 * before the first and after the last, segments interpolate linearly unless
 * the arriving key names an `ease` (any ecmanim rate-function name) or the
 * leaving key says `easeOut: "hold"`. Colors (#rrggbb) interpolate per RGB
 * channel. Two keys at the same `t` are a jump (the first is the value at `t`).
 * This is the reference reading of a track that the recorder's
 * compression is checked against.
 */
export declare function trackValueAt(track: TimelineTrack, t: number): Value;
export {};
//# sourceMappingURL=recorder.d.ts.map