export interface WordBoundary {
    word: string;
    startMs: number;
    endMs: number;
}
export interface TTSResult {
    /** Path to the synthesized audio file. */
    file: string;
    durationSeconds: number;
    /** Per-word timings, if the provider supplies them (enables precise bookmarks). */
    wordBoundaries?: WordBoundary[];
    /** True when `file` is a hand-recorded clip found in the cache directory, not synthesized audio. */
    recorded?: boolean;
}
export interface TTSSynthesizeOptions {
    voice?: string;
    speed?: number;
    language?: string;
    cacheDir?: string;
    /**
     * Name new clips `<slug>-<hash>.<ext>` (the slug is the start of the text)
     * instead of `<hash>.<ext>`, so clips kept in a project can be told apart.
     * A clip already cached under the plain hash name is still used. Default
     * false: the plain hash name, as before.
     */
    readableNames?: boolean;
    /**
     * ElevenLabs only: ask for character timings (the `/with-timestamps`
     * endpoint) and return them as `wordBoundaries`, which makes bookmarks
     * word-exact. Default false: the plain audio endpoint, as before.
     */
    timestamps?: boolean;
    [key: string]: any;
}
export interface TTSProvider {
    name: string;
    /** Whether this provider can run here (binary/key present). */
    available(): boolean | Promise<boolean>;
    synthesize(text: string, opts?: TTSSynthesizeOptions): Promise<TTSResult>;
}
export declare function registerTTSProvider(p: TTSProvider): void;
export declare function getTTSProvider(name: string): TTSProvider | undefined;
export declare function listTTSProviders(): string[];
/** Pick the first available provider from `preferred` (falls back to "silent"). */
export declare function resolveTTSProvider(preferred?: string): Promise<TTSProvider>;
/** @internal Request headers that are safe to give to fetch(): its own error for a value it cannot send quotes the value, which may be the API key. */
export declare function ttsHeaders(label: string, headers: Record<string, string>): Record<string, string>;
/** @internal A voice id as one path segment. "." and ".." survive escaping and would send the request, with the key, to another path. */
export declare function voiceSegment(label: string, voice: unknown): string;
/** @internal The JSON of a response. The parser's own error quotes the body, so it is not passed on. */
export declare function ttsJson(label: string, resp: Response): Promise<any>;
/** Audio duration (seconds) via ffprobe. */
export declare function audioDurationSeconds(file: string): Promise<number>;
/** The JSON kept beside a clip: `<clip name>.json`. */
export interface VoiceTimingSidecar {
    version: 1;
    /** File name of the audio the timings belong to. When present it must match the clip, so timings of a synthesized clip are not applied to a recording that replaced it. */
    file?: string;
    durationSeconds?: number;
    wordBoundaries?: WordBoundary[];
}
/** Path of the timing JSON for an audio file: same name, `.json` extension. */
export declare function timingSidecarPath(audioFile: string): string;
/**
 * Read the timing JSON beside `audioFile`. Returns null when there is none,
 * it is not valid, or it names another audio file.
 */
export declare function readTimingSidecar(audioFile: string): Promise<VoiceTimingSidecar | null>;
/** Write the timing JSON beside `audioFile`. Returns its path, or null when it could not be written. */
export declare function writeTimingSidecar(audioFile: string, timing: {
    durationSeconds?: number;
    wordBoundaries?: WordBoundary[];
}): Promise<string | null>;
/** The default clip cache directory: `<os temp dir>/ecmanim-voiceover`. */
export declare function defaultVoiceCacheDir(): Promise<string>;
/**
 * Group ElevenLabs character timings into words (split at whitespace;
 * punctuation stays with its word).
 */
export declare function wordsFromCharacterTimings(alignment: {
    characters?: string[];
    character_start_times_seconds?: number[];
    character_end_times_seconds?: number[];
} | null | undefined): WordBoundary[];
/** No-key fallback: a silent clip of the estimated duration (timing/offline). */
export declare const silentProvider: TTSProvider;
/** System TTS: macOS `say` or Linux `espeak-ng`. */
export declare const systemProvider: TTSProvider;
/** OpenAI TTS (uses OPENAI_API_KEY). No word timings. */
export declare const openaiProvider: TTSProvider;
/**
 * ElevenLabs TTS (uses ELEVENLABS_API_KEY). No word timings by default; with
 * `timestamps: true` it calls `/with-timestamps` and returns `wordBoundaries`
 * (kept in the clip's timing JSON, so a cache hit has them too).
 */
export declare const elevenLabsProvider: TTSProvider;
//# sourceMappingURL=providers.d.ts.map