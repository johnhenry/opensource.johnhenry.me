import type { Note } from "../core/drawn_parts.ts";
import { Mobject } from "../mobject/Mobject.ts";
interface MobjectEntry {
    mobject: Mobject;
    /** Deep copy taken at save time; never added to a scene. */
    copy: Mobject;
}
/** The mobjects animations hold: their own, targets, and those of animations inside them. */
export declare function mobjectsOf(animations: unknown[]): Mobject[];
/**
 * A snapshot returned by `Scene.saveState()`. Opaque: pass it back to
 * `scene.restoreState(state)`. `time`, `playCount` and `frameCount` are
 * readable for tooling.
 */
export declare class SceneState {
    /** Scene clock (seconds) at save time. */
    readonly time: number;
    /** Number of play()/wait() segments seen at save time. */
    readonly playCount: number;
    /** Frames counted at save time. */
    readonly frameCount: number;
    /** @internal */ readonly _steps: number;
    /** @internal Fields of the scene itself, such as a running camera rotation. */ readonly _scene: Record<string, unknown>;
    /** @internal */ readonly _order: Mobject[];
    /** @internal */ readonly _foreground: Mobject[];
    /** @internal What was taken out of its shape or group. */ readonly _rest: Note;
    /** @internal */ readonly _entries: MobjectEntry[];
    /** @internal */ readonly _children: Map<Mobject, Mobject[]>;
    /** @internal */ readonly _camera: Record<string, any> | null;
    /** @internal */ readonly _cameraRef: any;
    /** @internal */ readonly _lengths: {
        playRecords: number;
        timeEventRecords: number;
        sounds: number;
    };
    /** @internal Use `scene.saveState()`. `others` are mobjects to save although they are not in the scene. */
    constructor(scene: any, foreground: Mobject[], others?: Mobject[]);
    /** @internal Use `scene.restoreState(state)`. */
    _restoreMobjects(): void;
    /** @internal */
    _restoreCamera(camera: any): void;
}
export {};
//# sourceMappingURL=scene_state.d.ts.map