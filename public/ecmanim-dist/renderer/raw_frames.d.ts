import type { FrameHandler } from "../scene/Scene.ts";
import type { CanvasRenderer } from "./CanvasRenderer.ts";
export declare function readRgbaFrame(ctx: any, width: number, height: number): Buffer;
/** One retained RGBA buffer, reused only when Scene proves a static hold.
 * Writes remain awaited one frame at a time, preserving encoder backpressure. */
export declare function createRgbaFrameHandler(renderer: CanvasRenderer, ctx: any, width: number, height: number, write: (frame: Buffer) => Promise<void>, enabled?: () => boolean): FrameHandler;
export declare function createPartialEncoder(options: any): {
    readonly encoded: number;
    readonly reused: number;
    write(index: number, outPath: string, frame: Buffer): Promise<void>;
    finish: () => Promise<void>;
    abort(): Promise<void>;
};
//# sourceMappingURL=raw_frames.d.ts.map