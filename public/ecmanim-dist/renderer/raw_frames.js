import { existsSync } from "node:fs";
import { createFfmpegEncoder } from "./ffmpeg.js";
export function readRgbaFrame(ctx, width, height) {
    // data() flushes/consolidates @napi-rs/canvas's deferred draw recordings;
    // getImageData() alone retains old composite-layer snapshots indefinitely.
    // This is a zero-copy view, used only for its flush (no PNG encoding).
    // See canvas v0.1.100 src/lib.rs:data and src/ctx.rs:Context::flush.
    ctx.canvas.data();
    // canvas.data() exposes premultiplied Skia pixels; ffmpeg expects straight
    // alpha. getImageData matches the pixels the old PNG path delivered.
    const data = ctx.getImageData(0, 0, width, height).data;
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
}
/** One retained RGBA buffer, reused only when Scene proves a static hold.
 * Writes remain awaited one frame at a time, preserving encoder backpressure. */
export function createRgbaFrameHandler(renderer, ctx, width, height, write, enabled = () => true) {
    let previous;
    const handler = async (mobjects) => {
        if (!enabled())
            return;
        renderer.renderScene(mobjects);
        previous = readRgbaFrame(ctx, width, height);
        await write(previous);
    };
    handler.repeat = async (...args) => {
        if (!enabled())
            return;
        if (previous)
            await write(previous);
        else
            await handler(...args);
    };
    return handler;
}
export function createPartialEncoder(options) {
    let activeIndex;
    let encoder;
    let encoded = 0, reused = 0;
    async function finish() {
        if (encoder) {
            await encoder.finish();
            encoder = undefined;
            encoded++;
        }
    }
    return {
        get encoded() { return encoded; },
        get reused() { return reused; },
        async write(index, outPath, frame) {
            if (index !== activeIndex) {
                await finish();
                activeIndex = index;
                // Recheck AFTER the preceding segment is committed: identical
                // consecutive segments may share a hash, as may concurrent workers.
                if (existsSync(outPath))
                    reused++;
                else
                    encoder = createFfmpegEncoder({ ...options, outPath, inputFormat: "rgba" });
            }
            await encoder?.write(frame);
        },
        finish,
        async abort() { await encoder?.abort(); },
    };
}
//# sourceMappingURL=raw_frames.js.map