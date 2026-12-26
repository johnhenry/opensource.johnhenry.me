import type { TTSProvider, TTSResult, TTSSynthesizeOptions } from "./providers.ts";
export interface BlobTTSProviderOptions {
    /** Name to register under. Default `"openai"` / `"elevenlabs"`, which replaces the Node provider of that name in this page. */
    name?: string;
    /**
     * Where requests go, without a trailing path: default
     * `https://api.openai.com/v1` / `https://api.elevenlabs.io/v1`. Point it at a
     * route of your own server that forwards to that address and adds the key.
     */
    baseUrl?: string;
    /**
     * The API key, or a function that returns it. Anyone who can open the page can
     * read a key it holds, so use this for local tools and keys the visitor typed
     * in, never in a published page. Not needed when `baseUrl` adds it.
     */
    apiKey?: string | (() => string | Promise<string>);
    /** Extra request headers (a session token for your own route). */
    headers?: Record<string, string>;
    /** Default voice and model; the same options on a `voiceover()` call win. */
    voice?: string;
    model?: string;
}
/** A synthesized clip held in memory. */
export interface BlobTTSResult extends TTSResult {
    /** A `blob:` URL, valid until the page closes or the provider's `clear()`. */
    file: string;
    /** The audio itself, to save or upload. */
    blob: Blob;
}
export interface BlobTTSProvider extends TTSProvider {
    synthesize(text: string, opts?: TTSSynthesizeOptions): Promise<BlobTTSResult>;
    /** Forget the finished clips and revoke their Blob URLs; a request under way is kept. Scenes that still name one can no longer play or record it. */
    clear(): void;
}
/** OpenAI text to speech for a page: see {@link BlobTTSProviderOptions}. No word timings. */
export declare function openaiBlobProvider(options?: BlobTTSProviderOptions): BlobTTSProvider;
/** ElevenLabs text to speech for a page: see {@link BlobTTSProviderOptions}. `timestamps: true` on the call returns word timings. */
export declare function elevenLabsBlobProvider(options?: BlobTTSProviderOptions): BlobTTSProvider;
//# sourceMappingURL=blob-tts.d.ts.map