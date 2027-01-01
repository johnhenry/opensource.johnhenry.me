import { type RgbaBytes } from "./frame.ts";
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
    /** The frame before the next one: how it is taken away depends on whether that one is clear somewhere. */
    private waiting;
    private n;
    private readonly gif;
    private readonly lib;
    private readonly o;
    private constructor();
    static create(opts: GifOptions): Promise<GifEncoder>;
    get frameCount(): number;
    addFrame(rgba: RgbaBytes, delayMs?: number): void;
    /** A pixel is opaque from an alpha of 50 % up, in its own colour, or clear, as in ffmpeg. `clear` is the place of the clear entry in the palette, -1 without one. */
    private indexed;
    /** Write the frame that waits. It is cleared away when it or the next one is clear somewhere, else it would show through. */
    private write;
    finish(): Uint8Array;
}
//# sourceMappingURL=gif.d.ts.map