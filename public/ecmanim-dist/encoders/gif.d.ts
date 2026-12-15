import { type RgbaBytes } from "./png.ts";
export interface GifOptions {
    width: number;
    height: number;
    fps?: number;
    /** Default per-frame delay in ms (wins over fps). Default 100. */
    defaultDelayMs?: number;
    /** Per-frame palette size cap, 2-256 (default 256). */
    maxColors?: number;
    /** Loop count; 0 (default) = forever. */
    loops?: number;
}
export declare class GifEncoder {
    private done;
    private n;
    private readonly gif;
    private readonly lib;
    private readonly o;
    private constructor();
    static create(opts: GifOptions): Promise<GifEncoder>;
    get frameCount(): number;
    addFrame(rgba: RgbaBytes, delayMs?: number): void;
    finish(): Uint8Array;
}
//# sourceMappingURL=gif.d.ts.map