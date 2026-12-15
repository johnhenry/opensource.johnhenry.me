export declare const PNG_SIGNATURE: Uint8Array<ArrayBuffer>;
/** Accepted pixel buffers: RGBA bytes, row-major, top-left origin. */
export type RgbaBytes = Uint8Array | Uint8ClampedArray;
export declare function ascii(s: string): Uint8Array;
/** length(4) | type(4) | data | crc(4 over type+data). */
export declare function pngChunk(type: string, data: Uint8Array): Uint8Array;
export declare function ihdr(width: number, height: number): Uint8Array;
/** Scanlines with filter type 0 (None) prefixed to each row, zlib-compressed. */
export declare function compressRgba(rgba: RgbaBytes, width: number, height: number, level: number): Uint8Array;
export declare function checkFrame(rgba: RgbaBytes, width: number, height: number): void;
export declare function checkDims(width: number, height: number): void;
export declare function concat(parts: Uint8Array[]): Uint8Array;
/** Single-image PNG (IHDR, IDAT, IEND). */
export declare function encodePng(rgba: RgbaBytes, width: number, height: number, level?: number): Uint8Array;
//# sourceMappingURL=png.d.ts.map