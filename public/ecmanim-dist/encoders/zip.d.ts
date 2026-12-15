import { type RgbaBytes } from "./png.ts";
export interface ZipFileOptions {
    /** "store" (default for already-compressed data you opt in with) or "deflate". Default "deflate". */
    method?: "store" | "deflate";
    /** Modification time; default is the DOS epoch (1980-01-01) for reproducible bytes. */
    date?: Date;
}
export declare class ZipWriter {
    private readonly parts;
    private readonly central;
    private readonly names;
    private offset;
    private done;
    get entryCount(): number;
    addFile(name: string, data: Uint8Array, opts?: ZipFileOptions): void;
    finish(): Uint8Array;
}
export interface ZipSequenceOptions {
    width: number;
    height: number;
    fps: number;
    /** zlib level for the PNG frames (default 6). */
    level?: number;
}
/**
 * Numbered PNG frames (`frame-000001.png` ...) plus an `animation.json`
 * manifest: { fps, width, height, frameCount, pattern, frames[, delaysMs] }.
 * `delaysMs` appears only if some frame's delay differs from 1000/fps.
 */
export declare class ZipSequenceEncoder {
    private readonly zip;
    private readonly names;
    private readonly delays;
    private done;
    private readonly opts;
    constructor(opts: ZipSequenceOptions);
    get frameCount(): number;
    addFrame(rgba: RgbaBytes, delayMs?: number): void;
    finish(): Uint8Array;
}
//# sourceMappingURL=zip.d.ts.map