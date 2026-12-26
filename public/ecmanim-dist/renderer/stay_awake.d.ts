import type { Scene } from "../scene/Scene.ts";
/**
 * Runs a scene (`run`) and gives the longest time it went without a new frame, in seconds.
 *
 * After the note Node is not kept alive any longer, until the next frame: a program
 * that has given up on the render can end. `ecmanim render` keeps itself alive.
 *
 * `known`, for a worker thread of renderParallel(): the longest such time in the
 * main thread, which ran the scene before. The note comes that much later. A worker
 * that then ends is reported by renderParallel().
 */
export declare function stayAwake(scene: Scene, run: () => Promise<unknown>, known?: number): Promise<number>;
//# sourceMappingURL=stay_awake.d.ts.map