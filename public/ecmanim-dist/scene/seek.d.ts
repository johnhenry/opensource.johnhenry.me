import { Scene } from "./Scene.ts";
import type { Mobject } from "../mobject/Mobject.ts";
/** One frozen frame of a recorded scene. */
export interface SceneSnapshot {
    /** Output frame index (0-based, same numbering as a rendered sequence). */
    frame: number;
    /** Scene clock time the frame shows, in seconds. */
    time: number;
    /** Deep copies of the scene's top-level mobjects at that frame, in draw order. */
    mobjects: Mobject[];
    /** A copy of the scene camera at that frame (null when the scene has none). */
    camera: any;
}
/** Which frames a recording keeps a snapshot of. */
export type KeepFrames = "all" | number[] | ((frame: number, time: number) => boolean);
export interface RecordSceneOptions {
    /** Frames per second (default 30). */
    fps?: number;
    /** Camera passed to the Scene constructor (a Scene subclass may replace it). */
    camera?: any;
    /** Scene params, as render() takes them. */
    params?: Record<string, any>;
    /** Which frames to keep (default "all"). Frame times are always recorded. */
    keep?: KeepFrames;
    /**
     * Stop running construct() once every frame in `keep` (a non-empty array)
     * has been captured. Default true; ignored for "all", [] or a predicate.
     */
    stopEarly?: boolean;
    /** Called once with the Scene after it is constructed and before construct() runs. */
    onScene?: (scene: Scene) => void;
    /**
     * Build the Scene to drive instead of constructing one from fps/camera/
     * params (a backend uses this to hand over a Scene wired to its camera).
     * snapshotSceneAt() may call it twice (see there).
     */
    sceneFactory?: () => Scene | Promise<Scene>;
}
/** The result of {@link recordScene}: frame times plus the kept snapshots. */
export interface SceneRecording {
    fps: number;
    /** Scene clock time of every frame produced, by frame index. */
    frameTimes: number[];
    /** Number of frames the scene produced (or produced before an early stop). */
    readonly frameCount: number;
    /** Scene duration in seconds (clock time of the last frame; 0 if none). */
    readonly duration: number;
    /** True when construct() was stopped early because every kept frame was captured. */
    stoppedEarly: boolean;
    /** The Scene object that was driven (its final state). */
    scene: Scene;
    /** Index of the frame showing scene time `t`: the last frame whose time is <= t, clamped to [0, frameCount-1]. */
    frameIndexAt(t: number): number;
    /** The kept snapshot for `frame`, or undefined when that frame wasn't kept. */
    snapshot(frame: number): SceneSnapshot | undefined;
    /** The kept snapshot for the frame showing time `t` (see frameIndexAt). */
    snapshotAt(t: number): SceneSnapshot | undefined;
}
/** Copy a camera so later mutation of the live camera can't change the snapshot. */
export declare function snapshotCamera(camera: any): any;
/** Deep-copy the scene's top-level mobjects (draw order preserved). */
export declare function snapshotMobjects(mobjects: Mobject[]): Mobject[];
/** Binary search: index of the last time <= t (clamped to the valid range). */
export declare function frameIndexAtTime(frameTimes: number[], t: number): number;
/**
 * Run a scene's construct() once, without drawing anything, and keep a frozen
 * snapshot of the frames you ask for. The returned recording answers "what
 * does the scene look like at time t" in O(log n) with no replay.
 *
 * ```ts
 * const rec = await recordScene(MyScene, { fps: 30 });
 * const snap = rec.snapshotAt(2.5);   // mobjects + camera as of t = 2.5s
 * ```
 *
 * Snapshots are deep copies, so memory grows with frames kept x scene size;
 * pass `keep` (an array of frame indices or a predicate) for long scenes.
 */
export declare function recordScene(sceneOrConstruct: any, options?: RecordSceneOptions): Promise<SceneRecording>;
/**
 * Snapshot the single frame showing scene time `t` (the last frame whose time
 * is <= t; frame 0 when t is before the first frame), running construct() only
 * as far as that frame and drawing nothing. Cheaper than recordScene() when
 * you need one frame: only the latest candidate is kept, and construct() stops
 * as soon as the clock passes t.
 */
export declare function snapshotSceneAt(sceneOrConstruct: any, t: number, options?: RecordSceneOptions): Promise<SceneSnapshot>;
//# sourceMappingURL=seek.d.ts.map