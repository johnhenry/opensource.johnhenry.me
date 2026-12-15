import { type RgbaBytes } from "./png.ts";
export interface ApngOptions {
    width: number;
    height: number;
    /** Frames per second; sets the default per-frame delay (1000/fps ms). */
    fps?: number;
    /** Default delay in ms for frames added without one. Wins over `fps`. Default 100. */
    defaultDelayMs?: number;
    /** Loop count; 0 (default) = forever. */
    loops?: number;
    /** zlib level 0-9 (default 6). */
    level?: number;
}
/** Express `ms` as an APNG delay_num/delay_den pair (both uint16). */
export declare function msToDelay(ms: number): [number, number];
/** Streaming APNG writer: `addFrame(rgba, delayMs?)` then `finish()`. */
export declare class ApngEncoder {
    readonly width: number;
    readonly height: number;
    private readonly loops;
    private readonly level;
    private readonly defaultDelayMs;
    private readonly frames;
    private done;
    constructor(opts: ApngOptions);
    get frameCount(): number;
    addFrame(rgba: RgbaBytes, delayMs?: number): void;
    finish(): Uint8Array;
}
//# sourceMappingURL=apng.d.ts.map