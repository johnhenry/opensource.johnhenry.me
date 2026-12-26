// Frame-exact MP4 encoding with WebCodecs: each frame is handed to a
// VideoEncoder with its own timestamp (frame / fps), so the file's timing is
// the scene's timing however long a frame took to draw. Used by
// browser-three's recordMp4(). Browser-only at run time (VideoEncoder,
// VideoFrame, Blob); importing this module needs none of them.
import { AUDIO_SAMPLE_RATE, encodeAudio } from "./scene_audio.js";
/** H.264 first (profiles that cover 720p, 1080p and 4K), then VP9. */
export const MP4_CODEC_CANDIDATES = [
    { codec: "avc1.42001f", muxer: "avc" },
    { codec: "avc1.640028", muxer: "avc" },
    { codec: "avc1.640033", muxer: "avc" },
    { codec: "vp09.00.10.08", muxer: "vp9" },
    { codec: "vp09.00.40.08", muxer: "vp9" },
];
/** The first candidate this browser's VideoEncoder supports at this size, or null. */
export async function pickMp4Codec(width, height, VideoEncoderCtor = globalThis.VideoEncoder) {
    if (typeof VideoEncoderCtor?.isConfigSupported !== "function")
        return MP4_CODEC_CANDIDATES[0];
    for (const candidate of MP4_CODEC_CANDIDATES) {
        const ok = await VideoEncoderCtor.isConfigSupported({ codec: candidate.codec, width, height })
            .then((r) => !!r?.supported).catch(() => false);
        if (ok)
            return candidate;
    }
    return null;
}
export async function createMp4FrameEncoder(options) {
    const VE = globalThis.VideoEncoder;
    const VF = globalThis.VideoFrame;
    if (typeof VE !== "function" || typeof VF !== "function") {
        throw new Error("WebCodecs (VideoEncoder / VideoFrame) is not available in this environment");
    }
    const { width, height, fps } = options;
    if (!(fps > 0))
        throw new RangeError(`fps must be positive, got ${fps}`);
    const picked = await pickMp4Codec(width, height, VE);
    if (!picked)
        throw new Error(`this browser's VideoEncoder supports neither H.264 nor VP9 at ${width}x${height}`);
    const { Muxer, ArrayBufferTarget } = options.muxer ?? await import("mp4-muxer");
    const target = new ArrayBufferTarget();
    const createMuxer = (audio) => new Muxer({
        target,
        video: { codec: picked.muxer, width, height, frameRate: fps },
        ...(audio ? { audio: { codec: audio.muxer, numberOfChannels: 2, sampleRate: AUDIO_SAMPLE_RATE } } : {}),
        fastStart: "in-memory",
    });
    // Tracks are declared up front, but whether the scene has a sound is only
    // known at its end: with `audio`, the video chunks wait for finish().
    const waiting = options.audio ? [] : null;
    const muxer = waiting ? null : createMuxer();
    // An error in the encoder's callback cannot be thrown to the caller from
    // there; keep it and throw it from the next addFrame() / finish().
    let failure = null;
    const encoder = new VE({
        output: (chunk, meta) => {
            try {
                if (waiting)
                    waiting.push({ chunk, meta });
                else
                    muxer.addVideoChunk(chunk, meta);
            }
            catch (e) {
                failure ??= e;
            }
        },
        error: (e) => { failure ??= e; },
    });
    encoder.configure({ codec: picked.codec, width, height, bitrate: options.bitrate ?? 8_000_000, framerate: fps });
    const keyEvery = Math.max(1, Math.round((options.keyframeInterval ?? 2) * fps));
    let frames = 0;
    let closed = false;
    const check = () => { if (failure)
        throw failure instanceof Error ? failure : new Error(String(failure)); };
    return {
        codec: picked.codec,
        get frames() { return frames; },
        async addFrame(source) {
            check();
            // Whole microseconds from the frame number, so the error never adds up.
            const timestamp = Math.round((frames * 1_000_000) / fps);
            const duration = Math.round(((frames + 1) * 1_000_000) / fps) - timestamp;
            const frame = new VF(source, { timestamp, duration, alpha: "discard" });
            try {
                encoder.encode(frame, { keyFrame: frames % keyEvery === 0 });
            }
            finally {
                frame.close();
            }
            frames++;
            // Let the encoder catch up instead of queueing every frame in memory.
            while (encoder.encodeQueueSize > 4 && !failure)
                await new Promise((r) => setTimeout(r, 0));
            check();
        },
        async finish(mix) {
            check();
            if (frames === 0)
                throw new Error("no frames were encoded");
            await encoder.flush();
            check();
            encoder.close();
            closed = true;
            if (!waiting) {
                muxer.finalize();
                return new Blob([target.buffer], { type: `video/mp4; codecs="${picked.codec}"` });
            }
            const audio = mix ? options.audio : undefined;
            const sound = audio ? await encodeAudio(mix, audio) : [];
            const out = createMuxer(audio);
            // In time order, so a player finds sound and picture of a moment close together.
            let a = 0;
            for (const v of waiting) {
                while (a < sound.length && sound[a].chunk.timestamp <= v.chunk.timestamp) {
                    out.addAudioChunk(sound[a].chunk, sound[a].meta);
                    a++;
                }
                out.addVideoChunk(v.chunk, v.meta);
            }
            for (; a < sound.length; a++)
                out.addAudioChunk(sound[a].chunk, sound[a].meta);
            out.finalize();
            return new Blob([target.buffer], { type: `video/mp4; codecs="${picked.codec}${audio ? `, ${audio.codec}` : ""}"` });
        },
        abort() {
            if (closed)
                return;
            closed = true;
            try {
                encoder.close();
            }
            catch { /* already closed */ }
        },
    };
}
//# sourceMappingURL=webcodecs_mp4.js.map