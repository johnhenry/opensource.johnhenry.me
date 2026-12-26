import { VGroup } from "../mobject/VMobject.ts";
import { Scene } from "../scene/Scene.ts";
import type { CoordinateSpace, Rect } from "./geometry.ts";
import type { CameraLike } from "./spaces.ts";
import type { CapturedSegment } from "./sources.ts";
import type { FrameSnapshot, InspectCheck, InspectOptions, InspectSeverity, SkippedItem } from "./inspect.ts";
export type MotionCheck = InspectCheck | "jitter" | "abrupt-move" | "side-flip";
export type MotionSampling = 
/** Every frame in the range. */
{
    mode: "exact";
}
/** Every `stride`-th frame (the first and last frame of the range are always included). */
 | {
    mode: "stride";
    stride: number;
}
/** About one frame per `seconds`. */
 | {
    mode: "interval";
    seconds: number;
}
/** The first frame at or after each listed time. `end: true` also measures the scene's final frame and runs to the end. */
 | {
    mode: "times";
    times: ReadonlyArray<number>;
    end?: boolean;
}
/** The last frame of every play() and wait() segment (the settled state between calls). */
 | {
    mode: "segments";
};
export interface MotionExemption {
    /** Checks exempted (default: all). */
    checks?: ReadonlyArray<MotionCheck>;
    /** Exempt only findings whose objects are all in this list (default: any). */
    ids?: ReadonlyArray<string>;
    /** Scene-time window, inclusive (default: the whole range). */
    from?: number;
    to?: number;
    reason: string;
}
export interface MotionThresholds {
    /**
     * A speed between consecutive frames above this many visible-frame WIDTHS PER
     * SECOND is `abrupt-move`. Per second, not per frame, so 15, 30 and 60 fps agree
     * (a teleport is still caught: it is a huge speed over one frame interval).
     * Default 9 (what 0.3 of the frame width per frame is at 30 fps).
     */
    abruptMove?: number;
    /** Movement above this many visible-frame HEIGHTS PER SECOND counts toward `jitter`. Default 0.15 (0.005 per frame at 30 fps). */
    jitterAmplitude?: number;
    /** Consecutive direction reversals that make jitter. Default 3. */
    jitterReversals?: number;
    /**
     * Returns to a side the object already left (left, right, left is one) between two nearby objects that
     * make `side-flip`. A single pass (left, then above, then right) is never a flip. The history
     * resets whenever the two are not nearby. Default 2.
     */
    sideFlips?: number;
    /** Objects closer than this (scene units of an 8-high frame, scaled with the frame) are "nearby" for `side-flip`. Default 1. */
    proximity?: number;
}
export interface MotionOptions extends InspectOptions {
    /** Frames per second when the scene is built from a class or function (default 30). */
    fps?: number;
    params?: Record<string, any>;
    /** Build the Scene to drive (see `recordScene`). */
    sceneFactory?: () => Scene | Promise<Scene>;
    /** Scene-time window to inspect (default: the whole scene). */
    range?: {
        from?: number;
        to?: number;
    };
    /** Abort the inspection: the run stops at the next frame and the promise rejects with an `AbortError`. */
    signal?: AbortSignal;
    /** Default `{ mode: "exact" }`. */
    sampling?: MotionSampling;
    exempt?: ReadonlyArray<MotionExemption>;
    thresholds?: MotionThresholds;
    /**
     * Record the `file:line` of each play()/wait() call and credit objects to the
     * play that first showed them (see `captureSources`). Default true; ignored when
     * `locations` is given.
     */
    sources?: boolean;
    /**
     * Also list every sample a problem was seen at, as the problem's `all`
     * (default false: only `first`, `last` and `worst`). A storyboard uses it to
     * box a problem on every frame that shows it.
     */
    allOccurrences?: boolean;
}
/** One place and time a problem was seen. */
export interface MotionOccurrence {
    time: number;
    frame: number;
    /** Camera-space rects involved at that sample. */
    bounds: Rect[];
    /** How bad it was (overlap fraction, distance past the edge, jump as a frame fraction, ...). */
    magnitude: number;
}
export interface MotionProblem {
    key: string;
    check: MotionCheck;
    severity: InspectSeverity;
    message: string;
    objects: Array<{
        id: string;
        name: string;
        source: string | null;
    }>;
    first: MotionOccurrence;
    last: MotionOccurrence;
    worst: MotionOccurrence;
    /** Number of samples showing the problem. */
    samples: number;
    /** Separate runs of consecutive offending samples. */
    occurrences: number;
    /** The problem began after the first sample and ended before the last: the endpoints are clean. */
    transient: boolean;
    threshold: number;
    evidence: Record<string, number | string | boolean | null>;
    /** Every sample the problem was seen at, in time order (only with `allOccurrences: true`). */
    all?: MotionOccurrence[];
}
export interface MotionReport {
    version: 1;
    space: CoordinateSpace;
    fps: number;
    sampling: MotionSampling;
    /** First and last sampled time. */
    range: {
        from: number;
        to: number;
    } | null;
    /** The frames that were measured. */
    samples: Array<{
        frame: number;
        time: number;
        final?: true;
    }>;
    /** Seconds the scene ran for (null when it was stopped before its end or analysed from snapshots). */
    sceneDuration: number | null;
    /** Requested times (`times` sampling) the scene never reached: it ended earlier, or the range stopped before them. */
    unreached: number[];
    /** Frames the scene produced inside the range, measured or not. */
    framesInRange: number;
    problems: MotionProblem[];
    /** Findings removed by an exemption or an intentional-overlap setting, counted by samples. */
    suppressed: Array<{
        key: string;
        check: MotionCheck;
        reason: string;
        samples: number;
        objects: string[];
    }>;
    /** Checks that are not implemented at all. */
    skipped: Array<{
        check: InspectCheck;
        reason: string;
    }>;
    /** Items or per-item checks that could not be evaluated on some samples. */
    skippedItems: Array<SkippedItem & {
        samples: number;
    }>;
    notes: string[];
    /** play()/wait() segments with their authoring `file:line` and animation descriptions (when `sources` is on). */
    segments?: CapturedSegment[];
    proof: {
        /** Every frame in the range was measured. */
        everyFrame: boolean;
        /** Every frame was measured and none showed a problem. Frames between samples are never proven. */
        clearanceProven: boolean;
        note: string;
    };
    ok: boolean;
    counts: {
        error: number;
        warning: number;
        note: number;
    };
}
/**
 * Aggregate measured samples into a motion report. Pure: use it to analyse
 * snapshots you took yourself (the samples need consecutive `frame` numbers for
 * the jump and jitter checks).
 */
export declare function analyzeMotion(samplesIn: ReadonlyArray<{
    frame: number;
    time: number;
    snapshot: FrameSnapshot;
    final?: boolean;
}>, opts: MotionOptions & {
    fps: number;
    framesInRange?: number;
    segments?: CapturedSegment[];
    sceneDuration?: number;
    unreached?: number[];
}): MotionReport;
/**
 * Run a scene without drawing and check its motion. Measures the live scene at
 * the sampled frames, so object IDs are stable across samples. Pass a Scene
 * subclass, a construct function, or `sceneFactory`.
 */
export declare function inspectMotion(sceneOrConstruct: any, opts?: MotionOptions): Promise<MotionReport>;
/** Where one play()/wait() segment ends. */
export interface SegmentEnd {
    /** The segment's index, as in `MotionReport.segments`. */
    index: number;
    kind: "play" | "wait";
    /** Scene time at which the segment ends: the next segment's start, or the scene's duration for the last one. */
    time: number;
    /** The segment's last frame, or null when it has none (see `frames`) or its end is not known. */
    frame: number | null;
    /** Frames in the segment (0 for a segment that produced none, such as a skipped wait); null when not known. */
    frames: number | null;
    source: string | null;
    animations: string[];
}
/**
 * The end of every captured segment. A captured segment records where it
 * starts; it ends where the next one starts, and the last one ends with the
 * scene (`sceneDuration`, from the same report). Without a duration the last
 * segment is left out, because its end is not known. `lastFrame` is the index
 * of the scene's final frame when you have it; it only fills in the last
 * segment's `frame` and `frames`.
 */
export declare function segmentEnds(segments: ReadonlyArray<CapturedSegment>, sceneDuration?: number | null, lastFrame?: number | null): SegmentEnd[];
/** One picture of a storyboard: which frame to draw and what to caption it with. */
export interface StoryboardFrame {
    /** Index of the play()/wait() segment the frame belongs to (-1 when the report has no segments). */
    index: number;
    frame: number;
    time: number;
    /** `file:line` of that segment's play()/wait() call, or null when it is not known. */
    source: string | null;
}
/**
 * The frames a storyboard of `report` shows. With `times` sampling (`-t`) it
 * is the sampled frames, as asked for (`explicit: true`). Otherwise it is the
 * last frame of every play() and wait() segment, which needs the report's
 * `segments` (`sources` on, the default). A state that has no frame of its own
 * (something add()ed after the last play/wait, reported as a `final` sample)
 * cannot be drawn and is left out. `window` keeps only the frames whose time
 * is inside `[from, to]` (either end may be left out).
 */
export declare function storyboardFrames(report: Pick<MotionReport, "samples" | "sampling" | "segments" | "sceneDuration">, window?: {
    from?: number;
    to?: number;
} | null): {
    explicit: boolean;
    frames: StoryboardFrame[];
};
/** A problem as a storyboard marks it. */
export interface NumberedProblem {
    /** The problem's place in the report, from 1: `report.problems[number - 1]`, and the order of the text report. */
    number: number;
    /** The problem's `key`, its id in the JSON report. */
    key: string;
    check: MotionCheck;
    severity: InspectSeverity;
    /** Camera-space rects of the problem at this frame. */
    bounds: Rect[];
}
/**
 * The problems a report saw at one frame, each with its number (its place in
 * `report.problems`, from 1). Take the report with `allOccurrences: true` to
 * know every frame a problem was seen at; without it only its `first`, `last`
 * and `worst` frames are known.
 */
export declare function problemsAtFrame(report: Pick<MotionReport, "problems">, frame: number): NumberedProblem[];
/**
 * Diagnostic overlay for a report: a red outline for the bounds of each
 * problem at its `first`, `last` or `worst` occurrence, as an ordinary VGroup.
 * Report bounds are in camera space; the outlines are placed in world space
 * through `camera` (the camera they will be drawn with, as it was when the
 * sample was taken), so they land on the right pixels under a panned, zoomed or
 * rolled camera. Without a camera the default one is assumed, where the two
 * spaces coincide. It is a separate object: inspection never adds it to a scene.
 */
export declare function motionOverlay(report: Pick<MotionReport, "problems">, opts?: {
    at?: "first" | "last" | "worst";
    color?: string;
    strokeWidth?: number;
    camera?: CameraLike | null;
}): VGroup;
//# sourceMappingURL=motion.d.ts.map