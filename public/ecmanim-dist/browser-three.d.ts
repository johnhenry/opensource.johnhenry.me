import { ThreeRenderer } from "./renderer/ThreeRenderer.ts";
export * from "./index.ts";
export { ThreeRenderer };
export { browserVoiceover as voiceover, webSpeechProvider, cancelWebSpeech, clearWebSpeechMeasurements, proportionalWordBoundaries } from "./voiceover/web-speech.ts";
export type { WebSpeechOptions, WebSpeechResult, WebSpeechMeasurement } from "./voiceover/web-speech.ts";
export { openaiBlobProvider, elevenLabsBlobProvider } from "./voiceover/blob-tts.ts";
export type { BlobTTSProvider, BlobTTSProviderOptions, BlobTTSResult } from "./voiceover/blob-tts.ts";
export { parseBookmarks, VoiceoverTracker } from "./voiceover/voiceover.ts";
export type { VoiceoverOptions, Bookmark } from "./voiceover/voiceover.ts";
export { registerTTSProvider, getTTSProvider, listTTSProviders } from "./voiceover/providers.ts";
export type { TTSProvider, TTSResult, TTSSynthesizeOptions, WordBoundary } from "./voiceover/providers.ts";
export interface ThreeOptions {
    canvas?: any;
    background?: string;
    /** false: draw a background that is not opaque without its alpha. By default the canvas, and what record() makes of it, keep the alpha. */
    alpha?: boolean;
    loop?: boolean;
    quality?: string;
    pixelWidth?: number;
    pixelHeight?: number;
    fps?: number;
    camera?: any;
    mode?: string;
    antialias?: boolean;
    /** Shade fills with real GPU lights (default false: unlit, colours as on the
     *  CPU renderer). Needed for light mobjects to have an effect. */
    lit?: boolean;
    bitrate?: number;
    three?: any;
    /** recordMp4() only: the `mp4-muxer` module, when the page cannot import it by name. */
    mp4Muxer?: any;
    /** Put `scene.sounds` (addSound(), voiceover()) into the recording, and play
     *  them in play(). Off by default. record() needs a user gesture on the page
     *  first, as any audio does; recordMp4() does not. */
    audio?: boolean;
    /** play() only: aborting stops playback (including `loop: true`) and
     *  rejects play() with `signal.reason`. */
    signal?: AbortSignal;
    /** record() only: deliver input events to `scene.on()` listeners while
     *  recording. Off by default, so a recording does not depend on live input. */
    liveInput?: boolean;
    postProcessing?: import("./renderer/three_post.ts").PostProcessingConfig;
    [key: string]: any;
}
export declare function play(sceneOrConstruct: any, options?: ThreeOptions): Promise<{
    canvas: any;
    renderer: ThreeRenderer;
}>;
export declare function record(sceneOrConstruct: any, options?: ThreeOptions): Promise<Blob>;
export declare function recordMp4(sceneOrConstruct: any, options?: ThreeOptions): Promise<Blob>;
//# sourceMappingURL=browser-three.d.ts.map