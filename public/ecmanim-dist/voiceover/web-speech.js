// A live voiceover provider for the browser, on the Web Speech API
// (`speechSynthesis`). It SPEAKS the narration through the device; it does not
// produce an audio file. The browser gives no way to route `speechSynthesis`
// output into Web Audio or `MediaRecorder`, so this speech is never part of a
// recording (`record()`, `recordMp4()`, ...): see docs/voiceover.md.
//
// `synthesize()` starts speaking at once and returns an ESTIMATED duration, as
// the real one is only known when the utterance ends. While it speaks, the
// browser's `boundary` events are timed; once an utterance has finished, its
// measured duration and word timings are kept for this page, so the next
// `synthesize()` of the same text and settings (a looped `play()`, a replay)
// returns them up front.
//
// Import-safe anywhere: nothing here touches `speechSynthesis` until
// `available()` or `synthesize()` runs.
import { registerTTSProvider, getTTSProvider } from "./providers.js";
import { voiceover } from "./voiceover.js";
const measured = new Map();
const active = new Set();
function estimateSeconds(text, wordsPerSecond, rate) {
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    const r = Number.isFinite(rate) && rate > 0 ? rate : 1;
    return Math.max(0.4, words / (wordsPerSecond * r));
}
/** Word timings spread over `durationSeconds` by character position: the fallback when no `boundary` event arrives. */
export function proportionalWordBoundaries(text, durationSeconds) {
    const out = [];
    const len = text.length;
    if (!len)
        return out;
    const ms = durationSeconds * 1000;
    for (const m of text.matchAll(/\S+/g)) {
        const at = m.index ?? 0;
        out.push({ word: m[0], startMs: (at / len) * ms, endMs: ((at + m[0].length) / len) * ms });
    }
    return out;
}
function synthOf(opts) {
    return opts.speechSynthesis ?? globalThis.speechSynthesis;
}
function utteranceOf(opts) {
    return opts.SpeechSynthesisUtterance ?? globalThis.SpeechSynthesisUtterance;
}
/** Stop every utterance this provider started that is still speaking or queued. */
export function cancelWebSpeech() {
    for (const a of Array.from(active))
        a.cancel();
}
/** Forget the measured durations and word timings kept from earlier utterances. */
export function clearWebSpeechMeasurements() {
    measured.clear();
}
/**
 * Live narration through the browser's `speechSynthesis`. Registered as
 * `"web-speech"` by `@johnhenry/ecmanim/browser` and `/browser-three`.
 * Not muxed into recordings.
 */
export const webSpeechProvider = {
    name: "web-speech",
    available() {
        const g = globalThis;
        return typeof g.speechSynthesis?.speak === "function" && typeof g.SpeechSynthesisUtterance === "function";
    },
    async synthesize(text, opts = {}) {
        const synth = synthOf(opts);
        const Utterance = utteranceOf(opts);
        if (typeof synth?.speak !== "function" || typeof Utterance !== "function") {
            throw new Error('voiceover: the "web-speech" provider needs speechSynthesis and SpeechSynthesisUtterance (a browser)');
        }
        const now = opts.now ?? (() => globalThis.performance?.now?.() ?? Date.now());
        const rate = opts.rate ?? 1;
        const key = JSON.stringify([text, opts.voice ?? null, opts.language ?? null, rate, opts.pitch ?? null]);
        const prior = measured.get(key);
        const u = new Utterance(text);
        if (opts.language)
            u.lang = opts.language;
        if (opts.rate != null)
            u.rate = opts.rate;
        if (opts.pitch != null)
            u.pitch = opts.pitch;
        if (opts.volume != null)
            u.volume = opts.volume;
        if (opts.voice) {
            let voices = [];
            try {
                voices = synth.getVoices?.() ?? [];
            }
            catch { /* no voice list */ }
            const v = voices.find((x) => x?.name === opts.voice || x?.voiceURI === opts.voice);
            if (v)
                u.voice = v;
        }
        const words = [];
        let t0 = now();
        let settled = false;
        let resolveFinished;
        const finished = new Promise((r) => { resolveFinished = r; });
        const handle = { cancel() { try {
                synth.cancel?.();
            }
            catch { /* nothing to stop */ } settle(false); } };
        function settle(completed) {
            if (settled)
                return;
            settled = true;
            active.delete(handle);
            const durationSeconds = Math.max(0, (now() - t0) / 1000);
            if (words.length)
                words[words.length - 1].endMs = Math.max(words[words.length - 1].startMs, durationSeconds * 1000);
            const m = words.length
                ? { durationSeconds, wordBoundaries: words, boundarySource: "boundary-events", completed }
                : { durationSeconds, wordBoundaries: proportionalWordBoundaries(text, durationSeconds), boundarySource: "proportional", completed };
            if (completed)
                measured.set(key, m);
            resolveFinished(m);
        }
        u.onstart = () => { t0 = now(); };
        u.onboundary = (e) => {
            if (settled || (e?.name != null && e.name !== "word"))
                return;
            const at = Number(e?.charIndex) || 0;
            const length = Number(e?.charLength) > 0 ? Number(e.charLength) : (text.slice(at).match(/^\S+/)?.[0].length ?? 0);
            // Our own clock: `elapsedTime` is seconds in the spec and milliseconds in some browsers.
            const startMs = Math.max(0, now() - t0);
            if (words.length)
                words[words.length - 1].endMs = startMs;
            words.push({ word: text.slice(at, at + length), startMs, endMs: startMs });
        };
        u.onend = () => settle(true);
        u.onerror = () => settle(false);
        active.add(handle);
        synth.speak(u);
        return {
            file: "",
            live: true,
            durationSeconds: prior?.durationSeconds ?? estimateSeconds(text, opts.speed ?? 2.6, rate),
            durationSource: prior ? "measured" : "estimated",
            // Only real boundary events count as word timings; a proportional split adds nothing voiceover() does not do itself.
            wordBoundaries: prior?.boundarySource === "boundary-events" ? prior.wordBoundaries.map((w) => ({ ...w })) : undefined,
            finished,
            cancel: () => handle.cancel(),
        };
    },
};
registerTTSProvider(webSpeechProvider);
/**
 * `voiceover()` for the browser entries: the same call as on `./node`, with the
 * live `"web-speech"` provider as the default. `options.provider` may name any
 * registered provider. Unlike the Node call it does not fall back to another
 * provider (the built-in ones need Node): it throws when the chosen one cannot
 * run here.
 */
export async function browserVoiceover(scene, text, callback, options = {}) {
    const name = options.provider ?? "web-speech";
    const provider = getTTSProvider(name);
    if (!provider)
        throw new Error(`voiceover: no provider "${name}" is registered`);
    if (!(await provider.available())) {
        throw new Error(`voiceover: the "${name}" provider is not available here` + (name === "web-speech" ? " (no speechSynthesis)" : ""));
    }
    // Available, so resolveTTSProvider() picks it and never reaches its Node-only fallbacks.
    return voiceover(scene, text, callback, { ...options, provider: name });
}
//# sourceMappingURL=web-speech.js.map