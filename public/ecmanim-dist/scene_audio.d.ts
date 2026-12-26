/** One entry of `scene.sounds`. */
export interface PlacedSound {
    file: string;
    time?: number;
    gain?: number;
}
export declare const AUDIO_SAMPLE_RATE = 48000;
/** Decode audio bytes. Needs no user gesture: an OfflineAudioContext may always decode. The bytes are copied first, as decoding detaches them. */
export declare function decodeAudioBytes(bytes: ArrayBuffer): Promise<AudioBuffer>;
/**
 * Mix `sounds` into one stereo buffer of `duration` seconds: each starts at its
 * `time` (before 0 counts as 0, as in the Node render) with its `gain`, and what
 * runs past the end is cut. Null when no sound starts within the duration.
 */
export declare function mixSounds(sounds: PlacedSound[], duration: number): Promise<AudioBuffer | null>;
/** Play one sound now, through an <audio> element. Undefined where there is none. */
export declare function playSound(s: PlacedSound): HTMLAudioElement | undefined;
export interface AudioCodec {
    codec: string;
    muxer: "aac" | "opus";
}
/** AAC where this browser encodes it, else Opus, else null. */
export declare function pickAudioCodec(): Promise<AudioCodec | null>;
export interface EncodedPart {
    chunk: any;
    meta: any;
}
/** {@link pickAudioCodec} for a recorder: fails before the scene runs, not after. */
export declare function requireAudioCodec(): Promise<AudioCodec>;
/** Encode a mix from {@link mixSounds} with WebCodecs. */
export declare function encodeAudio(buffer: AudioBuffer, codec: AudioCodec): Promise<EncodedPart[]>;
export interface RecordSceneOptions {
    canvas: any;
    fps: number;
    /** Draw the scene on `canvas`. Called right before the frame is captured. */
    render(mobjects: any): void;
    mimeType?: string;
    bitrate?: number;
}
/**
 * Run a scene in real time and record canvas and `scene.sounds` into one WebM.
 * The AudioContext is the clock for both: frame `n` is captured when it reaches
 * `n / fps`, and each sound starts at its scene time on it. Whatever makes the
 * scene wait for something other than time (a narration being synthesized, a
 * sound being decoded) pauses recorder and clock together, so it is not in the
 * file and nothing drifts.
 */
export declare function recordSceneWithAudio(scene: any, run: () => Promise<void>, options: RecordSceneOptions): Promise<Blob>;
//# sourceMappingURL=scene_audio.d.ts.map