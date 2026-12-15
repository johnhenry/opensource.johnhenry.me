import type { RgbaBytes } from "./png.ts";
export { crc32, crc32Update } from "./crc32.ts";
export { ApngEncoder, msToDelay } from "./apng.ts";
export type { ApngOptions } from "./apng.ts";
export { ZipWriter, ZipSequenceEncoder } from "./zip.ts";
export type { ZipFileOptions, ZipSequenceOptions } from "./zip.ts";
export { GifEncoder } from "./gif.ts";
export type { GifOptions } from "./gif.ts";
export { encodePng } from "./png.ts";
export type { RgbaBytes } from "./png.ts";
/** Common streaming surface of every encoder. */
export interface FrameEncoder {
    addFrame(rgba: RgbaBytes, delayMs?: number): void;
    finish(): Uint8Array;
}
export type FrameEncoderKind = "apng" | "zip" | "gif";
export declare function createFrameEncoder(kind: FrameEncoderKind, opts: {
    width: number;
    height: number;
    fps: number;
    maxColors?: number;
}): Promise<FrameEncoder>;
//# sourceMappingURL=index.d.ts.map