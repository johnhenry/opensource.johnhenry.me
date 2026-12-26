import type { Code, CodeConfig } from "./mobject/text/code.ts";
export * from "./index.ts";
export { ManimPlayerElement, defineManimPlayer } from "./web-component.ts";
export { loadVideo, LiveVideoProvider, PreCapturedProvider, WebCodecsProvider, webCodecsAvailable } from "./video-browser.ts";
export type { LoadVideoBrowserOptions } from "./video-browser.ts";
export { savePlaybackPosition, restorePlaybackPosition, enablePageTransitionResume, } from "./page_transition.ts";
export type { PlaybackPosition, SavePositionOptions, PageTransitionOptions, PageTransitionHandle, } from "./page_transition.ts";
export { browserVoiceover as voiceover, webSpeechProvider, cancelWebSpeech, clearWebSpeechMeasurements, proportionalWordBoundaries } from "./voiceover/web-speech.ts";
export type { WebSpeechOptions, WebSpeechResult, WebSpeechMeasurement } from "./voiceover/web-speech.ts";
export { openaiBlobProvider, elevenLabsBlobProvider } from "./voiceover/blob-tts.ts";
export type { BlobTTSProvider, BlobTTSProviderOptions, BlobTTSResult } from "./voiceover/blob-tts.ts";
export { parseBookmarks, VoiceoverTracker } from "./voiceover/voiceover.ts";
export type { VoiceoverOptions, Bookmark } from "./voiceover/voiceover.ts";
export { registerTTSProvider, getTTSProvider, listTTSProviders } from "./voiceover/providers.ts";
export type { TTSProvider, TTSResult, TTSSynthesizeOptions, WordBoundary } from "./voiceover/providers.ts";
export interface BrowserOptions {
    canvas?: any;
    background?: string;
    loop?: boolean;
    quality?: string;
    pixelWidth?: number;
    pixelHeight?: number;
    fps?: number;
    camera?: any;
    mimeType?: string;
    bitrate?: number;
    /** Recorders: put `scene.sounds` (addSound(), voiceover()) into the file. Off
     *  by default. record() needs a user gesture on the page first, as any audio
     *  does; recordMp4() does not. GIF, APNG and ZIP have no sound. */
    audio?: boolean;
    /** play() only: aborting stops playback (including `loop: true`) and
     *  rejects play() with `signal.reason`. */
    signal?: AbortSignal;
    /** Recorders only: deliver input events to `scene.on()` listeners while
     *  recording. Off by default, so a recording does not depend on live input. */
    liveInput?: boolean;
    [key: string]: any;
}
export declare function play(sceneOrConstruct: any, options?: BrowserOptions): Promise<{
    canvas: any;
}>;
export declare function loadSVG(url: string, config?: any): Promise<import("./index.ts").SVGMobject>;
/**
 * Fetch a source file into a `Code`. The language comes from the extension in
 * the URL unless `config.language` names one. An error response throws.
 */
export declare function loadCode(url: string | URL, config?: CodeConfig): Promise<Code>;
export declare function loadImage(src: any): Promise<HTMLImageElement | ImageBitmap>;
export declare function record(sceneOrConstruct: any, options?: BrowserOptions): Promise<Blob>;
export declare function downloadWebM(sceneOrConstruct: any, filename?: string, options?: BrowserOptions): Promise<Blob>;
export declare function recordGif(sceneOrConstruct: any, options?: BrowserOptions): Promise<Blob>;
export declare function downloadGif(sceneOrConstruct: any, filename?: string, options?: BrowserOptions): Promise<Blob>;
export declare function recordMp4(sceneOrConstruct: any, options?: BrowserOptions): Promise<Blob>;
export declare function downloadMp4(sceneOrConstruct: any, filename?: string, options?: BrowserOptions): Promise<Blob>;
export declare function recordApng(sceneOrConstruct: any, options?: BrowserOptions): Promise<Blob>;
export declare function recordZip(sceneOrConstruct: any, options?: BrowserOptions): Promise<Blob>;
export declare function downloadApng(sceneOrConstruct: any, filename?: string, options?: BrowserOptions): Promise<Blob>;
export declare function downloadZip(sceneOrConstruct: any, filename?: string, options?: BrowserOptions): Promise<Blob>;
export interface RecordVideoOptions extends BrowserOptions {
    format?: "webm" | "gif" | "mp4" | "apng" | "zip";
}
export declare function recordVideo(sceneOrConstruct: any, options?: RecordVideoOptions): Promise<Blob>;
//# sourceMappingURL=browser.d.ts.map