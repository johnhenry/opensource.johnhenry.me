import type { VoiceoverOptions, VoiceoverTracker } from "./voiceover.ts";
import type { TTSProvider, TTSResult, TTSSynthesizeOptions, WordBoundary } from "./providers.ts";
export interface WebSpeechOptions extends TTSSynthesizeOptions {
    /** A voice's `name` or `voiceURI` from `speechSynthesis.getVoices()`. Unknown names fall back to the default voice. */
    voice?: string;
    /** BCP 47 language tag for the utterance (`"en-GB"`). */
    language?: string;
    /** Utterance rate, 0.1 to 10 (default 1). Also scales the duration estimate. */
    rate?: number;
    pitch?: number;
    volume?: number;
    /** Words per second at rate 1, for the duration estimate (default 2.6, as the `silent` provider). */
    speed?: number;
    /** The `SpeechSynthesis` to speak with (default `globalThis.speechSynthesis`). */
    speechSynthesis?: any;
    /** The utterance constructor (default `globalThis.SpeechSynthesisUtterance`). */
    SpeechSynthesisUtterance?: any;
    /** Clock in milliseconds (default `performance.now`). */
    now?: () => number;
}
/** What one finished (or stopped) utterance measured. */
export interface WebSpeechMeasurement {
    /** Seconds from the utterance's `start` event to its `end`. */
    durationSeconds: number;
    wordBoundaries: WordBoundary[];
    /** "boundary-events": timed from the browser's `boundary` events. "proportional": the browser sent none, so words are spread by character position. */
    boundarySource: "boundary-events" | "proportional";
    /** False when the utterance was cancelled or failed before its end. */
    completed: boolean;
}
/** The result of the live provider: a `TTSResult` with no file, plus the handle on the running speech. */
export interface WebSpeechResult extends TTSResult {
    /** Always empty: live speech has no audio file, and nothing is added to the scene's sounds. */
    file: "";
    /** Marks a result whose audio plays live and is not in any export. */
    live: true;
    /** "estimated": `durationSeconds` is a guess from the word count. "measured": taken from an earlier run of the same text and settings. */
    durationSource: "estimated" | "measured";
    /** Resolves when the utterance ends, is cancelled or fails. Never rejects. */
    finished: Promise<WebSpeechMeasurement>;
    /** Stop this utterance (and anything else queued on the same `SpeechSynthesis`). */
    cancel(): void;
}
/** Word timings spread over `durationSeconds` by character position: the fallback when no `boundary` event arrives. */
export declare function proportionalWordBoundaries(text: string, durationSeconds: number): WordBoundary[];
/** Stop every utterance this provider started that is still speaking or queued. */
export declare function cancelWebSpeech(): void;
/** Forget the measured durations and word timings kept from earlier utterances. */
export declare function clearWebSpeechMeasurements(): void;
/**
 * Live narration through the browser's `speechSynthesis`. Registered as
 * `"web-speech"` by `@johnhenry/ecmanim/browser` and `/browser-three`.
 * Not muxed into recordings.
 */
export declare const webSpeechProvider: TTSProvider & {
    synthesize(text: string, opts?: WebSpeechOptions): Promise<WebSpeechResult>;
};
/**
 * `voiceover()` for the browser entries: the same call as on `./node`, with the
 * live `"web-speech"` provider as the default. `options.provider` may name any
 * registered provider. Unlike the Node call it does not fall back to another
 * provider (the built-in ones need Node): it throws when the chosen one cannot
 * run here.
 */
export declare function browserVoiceover(scene: any, text: string, callback: (tracker: VoiceoverTracker) => Promise<void> | void, options?: VoiceoverOptions & WebSpeechOptions): Promise<VoiceoverTracker>;
//# sourceMappingURL=web-speech.d.ts.map