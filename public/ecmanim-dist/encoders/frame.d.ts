/** Accepted pixel buffers: RGBA bytes, row-major, top-left origin. */
export type RgbaBytes = Uint8Array | Uint8ClampedArray;
export declare function checkFrame(rgba: RgbaBytes, width: number, height: number): void;
export declare function checkDims(width: number, height: number): void;
//# sourceMappingURL=frame.d.ts.map