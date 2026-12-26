import { Group, Mobject } from "./Mobject.ts";
import type { CopyOptions } from "./Mobject.ts";
export type ClipMode = "loop" | "once-hold" | "once-hide" | "single-frame";
/** A builder is called with the clip's local time and the clip itself. */
export type ClipBuilder = (t: number, clip: Clip) => void;
export type ClipContent = Mobject | ClipBuilder;
export interface ClipConfig {
    /** Playback mode (default "loop"). */
    mode?: ClipMode;
    /** Length of the content's timeline in seconds (> 0). Required to loop/hold/hide. */
    duration?: number;
    /** Playback rate multiplier (default 1; negative plays backwards). */
    speed?: number;
    /** Content time (seconds) at clip time 0 (default 0). */
    startOffset?: number;
    /** Render the content into its own offscreen layer (CompositeGroup behaviour). Canvas backends only. Default false. */
    isolate?: boolean;
}
export declare class Clip extends Group {
    mode: ClipMode;
    duration: number | undefined;
    speed: number;
    startOffset: number;
    /** The clip's own clock (seconds): advanced by update(dt), set by setTime/seek. */
    clock: number;
    private _builders;
    /** Content stashed while a once-hide clip is hidden (renders nothing). */
    private _stash;
    private _driver;
    constructor(content: ClipContent | ClipContent[], config?: ClipConfig);
    /** The driver updater advances the clock and re-evaluates; hashExtra salts wait() fingerprints. */
    private _armDriver;
    private _raw;
    /** Pure: content time for clip time `t`. */
    localTime(t: number): number;
    /** Pure: is the content shown at clip time `t`? (Only once-hide with a duration ever hides.) */
    isVisibleAt(t: number): boolean;
    /** Set the clip's clock to `t` and evaluate the content (deterministic). */
    setTime(t: number): this;
    /** Alias of setTime(). */
    seek(t: number): this;
    private _evaluate;
    /**
     * Runs this clip's own updaters (including the clock driver) but does NOT
     * recurse into time-driven children: the default recursion would hand them
     * the scene's unscaled dt. Children without `setTime` keep their normal
     * update recursion. Honors `updatingSuspended` (so `play()` pauses the clock
     * unless the animation sets `suspendMobjectUpdating: false`; `seek()` still works).
     */
    update(dt: number): this;
    /** Deep copy with an independent clock; `Mobject.copy()` alone drops the driver updater. */
    copy(options?: CopyOptions): this;
}
//# sourceMappingURL=clip.d.ts.map