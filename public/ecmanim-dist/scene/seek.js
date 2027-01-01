// Seek: random access to any frame of a scene by time.
//
// A scene's construct() is an imperative script, so the only faithful way to
// know what the scene looks like at time t is to run that script up to t (the
// existing `sampleSceneAt()` in orchestrate.ts does exactly that, once per
// query). `recordScene()` runs it ONCE with no rasterization and keeps a frozen
// copy of the scene (its top-level mobjects plus the camera) for the frames
// you ask for. After that, the state at any recorded time is an O(log n)
// lookup, so a renderer can draw frame 812, then frame 3, then frame 400,
// without replaying anything. This is the "frame = f(t)" contract the
// pipeline's per-layer seek(t) / renderFrame(t) builds on.
//
// Isomorphic: nothing here touches canvas or the filesystem. The Node seeker
// (createFrameSeeker / renderFrameAt in src/node.ts) rasterizes snapshots with
// the same CanvasRenderer that render() uses, so a seeked frame is
// byte-identical to the same frame reached by playing through.
import { makeScene, runConstruct } from "./orchestrate.js";
import { dropHidden } from "../core/drawn_parts.js";
// Private sentinel for the early stop (never escapes recordScene).
class RecordingDone {
}
const EPS = 1e-9;
/** Copy a camera so later mutation of the live camera can't change the snapshot. */
export function snapshotCamera(camera) {
    if (!camera)
        return camera ?? null;
    const c = Object.create(Object.getPrototypeOf(camera));
    for (const key of Object.keys(camera)) {
        const v = camera[key];
        if (Array.isArray(v)) {
            c[key] = v.map((x) => (Array.isArray(x) ? x.slice() : x && typeof x === "object" ? { ...x } : x));
        }
        else if (v && typeof v === "object" && typeof v.copy === "function" && Array.isArray(v.points)) {
            // A mobject-valued field (MovingCameraScene's camera.frame).
            c[key] = v.copy();
        }
        else {
            c[key] = v;
        }
    }
    return c;
}
/** Deep-copy the scene's top-level mobjects (draw order preserved). */
export function snapshotMobjects(mobjects) {
    const copies = mobjects.map((m) => m.copy());
    // copy() keeps references to other mobjects as they are. A ZoomedScene's
    // display draws its zoomed camera's frame (`_sourceFrame`), which moves on
    // later frames: point the copy at the frame's copy in this snapshot.
    let pairs = null;
    const visit = (o, c) => {
        if (o._sourceFrame) {
            if (!pairs) {
                pairs = new Map();
                const walk = (a, b) => { pairs.set(a, b); a.submobjects.forEach((s, i) => walk(s, b.submobjects[i])); };
                mobjects.forEach((m, i) => walk(m, copies[i]));
            }
            const src = o._sourceFrame;
            c._sourceFrame = pairs.get(src) ?? src.copy();
        }
        o.submobjects.forEach((s, i) => visit(s, c.submobjects[i]));
    };
    mobjects.forEach((m, i) => visit(m, copies[i]));
    return dropHidden(mobjects, copies);
}
/** Binary search: index of the last time <= t (clamped to the valid range). */
export function frameIndexAtTime(frameTimes, t) {
    const n = frameTimes.length;
    if (n === 0)
        return -1;
    if (!(t >= frameTimes[0] - EPS))
        return 0;
    let lo = 0, hi = n - 1;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (frameTimes[mid] <= t + EPS)
            lo = mid;
        else
            hi = mid - 1;
    }
    return lo;
}
function buildScene(sceneOrConstruct, fps, options) {
    return makeScene(sceneOrConstruct, {
        fps,
        ...(options.camera !== undefined ? { camera: options.camera } : {}),
        ...(options.params !== undefined ? { params: options.params } : {}),
    });
}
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
export async function recordScene(sceneOrConstruct, options = {}) {
    const fps = options.fps ?? 30;
    const keep = options.keep ?? "all";
    const keepSet = Array.isArray(keep) ? new Set(keep.map((f) => Math.floor(f))) : null;
    const stopEarly = keepSet != null && keepSet.size > 0 && (options.stopEarly ?? true);
    const wants = (frame, time) => keep === "all" ? true : keepSet ? keepSet.has(frame) : keep(frame, time);
    const scene = options.sceneFactory ? await options.sceneFactory() : buildScene(sceneOrConstruct, fps, options);
    options.onScene?.(scene);
    const frameTimes = [];
    const snapshots = new Map();
    let remaining = keepSet ? keepSet.size : Infinity;
    // The frameHandler receives the exact list the renderer would draw (a
    // ThreeDScene depth-sorts before handing it over), so copy THAT list.
    scene.frameHandler = async (mobjects, frame, time) => {
        frameTimes[frame] = time;
        if (wants(frame, time) && !snapshots.has(frame)) {
            snapshots.set(frame, { frame, time, mobjects: snapshotMobjects(mobjects), camera: snapshotCamera(scene.camera) });
            if (keepSet && --remaining <= 0 && stopEarly)
                throw new RecordingDone();
        }
    };
    // Skipped frames (a backend skip directive) still advance the clock; keep
    // their times so frame indices line up with a full render.
    scene.observe({
        frame(info) {
            if (info.skipped)
                frameTimes[info.frame] = info.time;
        },
    });
    let stoppedEarly = false;
    try {
        await runConstruct(sceneOrConstruct, scene, options.params);
    }
    catch (e) {
        if (!(e instanceof RecordingDone))
            throw e;
        stoppedEarly = true;
    }
    // A scene that never emitted a frame (construct() only add()s) still
    // renders one frame of its final state: render() does this with
    // emitFrame(), so do the same and keep frame indices aligned.
    if (!stoppedEarly && frameTimes.length === 0) {
        try {
            await scene.emitFrame();
        }
        catch (e) {
            if (!(e instanceof RecordingDone))
                throw e;
        }
    }
    const recording = {
        fps: scene.fps,
        frameTimes,
        get frameCount() { return frameTimes.length; },
        get duration() { return frameTimes.length ? frameTimes[frameTimes.length - 1] : 0; },
        stoppedEarly,
        scene,
        frameIndexAt: (t) => frameIndexAtTime(frameTimes, t),
        snapshot: (frame) => snapshots.get(frame),
        snapshotAt: (t) => snapshots.get(frameIndexAtTime(frameTimes, t)),
    };
    return recording;
}
/**
 * Snapshot the single frame showing scene time `t` (the last frame whose time
 * is <= t; frame 0 when t is before the first frame), running construct() only
 * as far as that frame and drawing nothing. Cheaper than recordScene() when
 * you need one frame: only the latest candidate is kept, and construct() stops
 * as soon as the clock passes t.
 */
export async function snapshotSceneAt(sceneOrConstruct, t, options = {}) {
    if (typeof t !== "number" || Number.isNaN(t))
        throw new TypeError(`snapshotSceneAt: t must be a number of seconds (got ${t})`);
    const fps = options.fps ?? 30;
    // A frame step is always < 1.5/fps when a segment rounds its own length and
    // at most 2/fps on the frame grid, so the last frame at or before t is
    // within 3/fps of t: copy only those.
    const first = await snapshotPass(sceneOrConstruct, t, fps, options, 3);
    if (first)
        return first;
    // t is past the end and the final frame fell outside the window: one more
    // pass that keeps every candidate (rare; only for out-of-range t).
    return (await snapshotPass(sceneOrConstruct, t, fps, options, Infinity));
}
async function snapshotPass(sceneOrConstruct, t, fps, options, framesBack) {
    const scene = options.sceneFactory ? await options.sceneFactory() : buildScene(sceneOrConstruct, fps, options);
    options.onScene?.(scene);
    const span = framesBack / scene.fps;
    let latest = null;
    let emitted = false;
    scene.frameHandler = async (mobjects, frame, time) => {
        emitted = true;
        if ((time <= t + EPS && time > t - span) || (latest == null && time > t + EPS)) {
            latest = { frame, time, mobjects: snapshotMobjects(mobjects), camera: snapshotCamera(scene.camera) };
        }
        if (time > t + EPS)
            throw new RecordingDone();
    };
    try {
        await runConstruct(sceneOrConstruct, scene, options.params);
    }
    catch (e) {
        if (!(e instanceof RecordingDone))
            throw e;
    }
    if (latest == null && !emitted) {
        // A scene that never emitted a frame renders one frame of its final
        // state, emitted the way render() emits it (emitFrame() runs the clock
        // hooks and hands over the backend's draw order).
        scene.frameHandler = async (mobjects, frame, time) => {
            latest = { frame, time, mobjects: snapshotMobjects(mobjects), camera: snapshotCamera(scene.camera) };
        };
        await scene.emitFrame();
    }
    return latest;
}
//# sourceMappingURL=seek.js.map