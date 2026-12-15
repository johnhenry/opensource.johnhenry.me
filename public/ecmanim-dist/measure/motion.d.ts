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