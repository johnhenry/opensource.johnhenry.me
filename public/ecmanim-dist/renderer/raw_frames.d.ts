import type { FrameHandler } from "../scene/Scene.ts";
import type { CanvasRenderer } from "./CanvasRenderer.ts";
export declare function readRgbaFrame(ctx: any, width: number, height: number): Buffer;
/**
 * Puts the pixels that are not opaque over the background colour, in place.
 * The frame is what counts, not the background: a mobject with
 * `compositeOperation: "destination-out"` cuts a hole in an opaque one, and a
 * blur of the whole frame fades at its edges.
 */
export declare function flattenFrame(data: Uint8Array, background: any): void;
/** One retained RGBA buffer, reused only when Scene proves a static hold.
 * Writes remain awaited one frame at a time, preserving encoder backpressure.
 * `flatten`: for a video without alpha, see flattenFrame(). */
export declare function createRgbaFrameHandler(renderer: CanvasRenderer, ctx: any, width: number, height: number, write: (frame: Buffer) => Promise<void>, enabled?: () => boolean, flatten?: boolean): FrameHandler;
export declare function createPartialEncoder(options: any): {
    readonly encoded: number;
    readonly reused: number;
    write(index: number | string, outPath: string, frame: Buffer): Promise<void>;
    finish: () => Promise<void>;
    abort(): Promise<void>;
};
//# sourceMappingURL=raw_frames.d.ts.map