import type { Mobject } from "../mobject/Mobject.ts";
import type { Scene } from "../scene/Scene.ts";
/** The first stack frame that is not ecmanim's own, as `path:line` (relative to `cwd` when inside it). */
export declare function callerLocation(stack: string | undefined | null, cwd?: string): string | null;
export interface CapturedSegment {
    index: number;
    kind: "play" | "wait";
    startFrame: number;
    time: number;
    /** `file:line` of the author's call, or null when it could not be read. */
    source: string | null;
    /** Short descriptions of the segment's animations, e.g. `Create(Circle#3)` (empty for a wait). */
    animations: string[];
}
export interface SourceCapture {
    /** Object id -> `file:line` of the first play/wait that showed it. Live: grows as the scene runs. */
    readonly locations: Map<string, string>;
    readonly segments: CapturedSegment[];
    detach(): void;
}
/** `Create(Circle#3)`: the animation class and the id of the object it targets, where known. */
export declare function describeAnimation(a: any, idOf?: (m: Mobject) => string): string;
export declare function captureSources(scene: Scene, opts?: {
    ids?: (m: Mobject) => string;
    cwd?: string;
}): SourceCapture;
//# sourceMappingURL=sources.d.ts.map