import { existsSync } from "node:fs";
import { createFfmpegEncoder } from "./ffmpeg.js";
import { backgroundRgb } from "../core/background.js";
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
const LITTLE_ENDIAN = new Uint8Array(Uint32Array.of(1).buffer)[0] === 1;
/** The straight-alpha pixel at byte `i`, put over an opaque colour. */
function blendPixel(data, i, under) {
    const a = data[i + 3];
    for (let c = 0; c < 3; c++)
        data[i + c] = Math.round((data[i + c] * a + under[c] * (255 - a)) / 255);
    data[i + 3] = 255;
}
/**
 * Puts the pixels that are not opaque over the background colour, in place.
 * The frame is what counts, not the background: a mobject with
 * `compositeOperation: "destination-out"` cuts a hole in an opaque one, and a
 * blur of the whole frame fades at its edges.
 */
export function flattenFrame(data, background) {
    if (!LITTLE_ENDIAN || data.byteOffset % 4 !== 0) {
        const under = backgroundRgb(background);
        for (let i = 0; i < data.length; i += 4)
            if (data[i + 3] !== 255)
                blendPixel(data, i, under);
        return;
    }
    // A pixel at a time; its alpha is the high byte.
    const pixels = new Uint32Array(data.buffer, data.byteOffset, data.length >> 2);
    const n = pixels.length;
    let i = 0;
    // Most frames are opaque: find that out eight pixels at a time.
    while (i + 8 <= n && (pixels[i] & pixels[i + 1] & pixels[i + 2] & pixels[i + 3]
        & pixels[i + 4] & pixels[i + 5] & pixels[i + 6] & pixels[i + 7]) >>> 24 === 255)
        i += 8;
    if (i === n)
        return;
    const under = backgroundRgb(background);
    const empty = (0xff000000 | (under[2] << 16) | (under[1] << 8) | under[0]) >>> 0;
    for (; i < n; i++) {
        const alpha = pixels[i] >>> 24;
        if (alpha === 0)
            pixels[i] = empty;
        else if (alpha !== 255)
            blendPixel(data, i * 4, under);
    }
}
/** One retained RGBA buffer, reused only when Scene proves a static hold.
 * Writes remain awaited one frame at a time, preserving encoder backpressure.
 * `flatten`: for a video without alpha, see flattenFrame(). */
export function createRgbaFrameHandler(renderer, ctx, width, height, write, enabled = () => true, flatten = false) {
    let previous;
    const handler = async (mobjects) => {
        if (!enabled())
            return;
        renderer.renderScene(mobjects);
        previous = readRgbaFrame(ctx, width, height);
        if (flatten)
            flattenFrame(previous, renderer.camera.background);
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