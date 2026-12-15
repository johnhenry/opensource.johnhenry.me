// Isomorphic raw encoders (no node:* imports, no canvas): RGBA frames in,
// Uint8Array out. Exposed as the `@johnhenry/ecmanim/encoders` subpath and used
// by Node render() (`encoder: "js"`, formats "apng" | "zip" | "gif") and by the
// browser recordApng()/recordZip().
import { ApngEncoder } from "./apng.js";
import { ZipSequenceEncoder } from "./zip.js";
import { GifEncoder } from "./gif.js";
export { crc32, crc32Update } from "./crc32.js";
export { ApngEncoder, msToDelay } from "./apng.js";
export { ZipWriter, ZipSequenceEncoder } from "./zip.js";
export { GifEncoder } from "./gif.js";
export { encodePng } from "./png.js";
export async function createFrameEncoder(kind, opts) {
    switch (kind) {
        case "apng": return new ApngEncoder(opts);
        case "zip": return new ZipSequenceEncoder(opts);
        case "gif": return GifEncoder.create(opts);
        default: throw new Error(`createFrameEncoder(): unknown encoder kind ${JSON.stringify(kind)} (expected "apng" | "zip" | "gif")`);
    }
}
//# sourceMappingURL=index.js.map