import type { AudioCodec } from "./scene_audio.ts";
/** H.264 first (profiles that cover 720p, 1080p and 4K), then VP9. */
export declare const MP4_CODEC_CANDIDATES: ReadonlyArray<{
    codec: string;
    muxer: "avc" | "vp9";
}>;
export interface Mp4FrameEncoderOptions {
    width: number;
    height: number;
    fps: number;
    bitrate?: number;
    /** Seconds between forced keyframes. Default 2. */
    keyframeInterval?: number;
    /** The `mp4-muxer` module; imported when omitted. */
    muxer?: any;
    /** Encode the mix given to finish() with this codec (from `pickAudioCodec()`). Without it the file is video only. */
    audio?: AudioCodec;
}
export interface Mp4FrameEncoder {
    /** The WebCodecs codec string in use, e.g. `avc1.640028` or `vp09.00.10.08`. */
    readonly codec: string;
    /** Frames added so far. */
    readonly frames: number;
    /** Encode what `source` (a canvas) shows now as the next frame. */
    addFrame(source: any): Promise<void>;
    /** Flush the encoder and return the MP4, typed `video/mp4; codecs="..."`. `mix` becomes its audio track; needs the `audio` option. */
    finish(mix?: AudioBuffer | null): Promise<Blob>;
    /** Stop without producing a file. */
    abort(): void;
}
/** The first candidate this browser's VideoEncoder supports at this size, or null. */
export declare function pickMp4Codec(width: number, height: number, VideoEncoderCtor?: any): Promise<{
    codec: string;
    muxer: "avc" | "vp9";
} | null>;
export declare function createMp4FrameEncoder(options: Mp4FrameEncoderOptions): Promise<Mp4FrameEncoder>;
//# sourceMappingURL=webcodecs_mp4.d.ts.map