import type { Format, Provider } from "./formats.ts";
import type { QualityGate } from "./quality.ts";
import { PoseLibrary } from "../animation/pose.ts";
import type { BoneSpec, PartialPose } from "../mobject/skeleton_model.ts";
export declare const POSE_NAMES: readonly ["neutral", "wave", "point", "think", "excited", "shrug", "celebrate"];
export declare const CUE_DOS: readonly ["point", "pose", "camera", "fx", "show", "highlight"];
export declare const CAMERA_KINDS: readonly ["impact", "pulse", "shake"];
export declare const FX_KINDS: readonly ["aura", "explosion", "smoke", "beam"];
export declare const VISUAL_KINDS: readonly ["text", "math", "diagram", "chart", "shape"];
export declare const VISUAL_REGIONS: readonly ["right", "top", "bottom"];
export type PoseName = (typeof POSE_NAMES)[number];
export type CueDo = (typeof CUE_DOS)[number];
export type CameraKind = (typeof CAMERA_KINDS)[number];
export type FxKind = (typeof FX_KINDS)[number];
export type VisualKind = (typeof VISUAL_KINDS)[number];
export type VisualRegion = (typeof VISUAL_REGIONS)[number];
/** Seconds before the end of the narration at which an `at: "end"` cue fires. */
export declare const END_LEAD = 0.5;
export interface CharacterVisual {
    id: string;
    kind: VisualKind;
    /** text/math/diagram: a string. chart: `[{ label, value }, ...]`. shape: a ShapeSpec (see geometry-figures.md), e.g. `{ type: "rhombus" }`. */
    content: any;
    at?: VisualRegion;
}
export interface CharacterCue {
    /** A bookmark name from the beat's narration, or "start" | "end". */
    at: string;
    do: CueDo;
    /** point / fx / highlight / show: a visual id; for shapes `id.part` (e.g. `tri.a`, `rh.AB`, `rh.ticks`; see GeometryFigure parts) also works (not for show). */
    target?: string;
    pose?: PoseName;
    camera?: CameraKind;
    fx?: FxKind;
}
export interface CharacterBeat {
    /** May contain `<bookmark mark="x"/>` tags. */
    narration: string;
    /** Visual ids revealed in this beat. */
    show?: string[];
    cues?: CharacterCue[];
}
export interface CharacterExplainerPlan {
    title: string;
    visuals: CharacterVisual[];
    beats: CharacterBeat[];
    /** Voiceover provider: silent | system | openai | elevenlabs. */
    tts: string;
    style?: string;
    /** Repairs / fallbacks applied while building this plan (never thrown). */
    warnings?: string[];
}
/**
 * Defensively extract a JSON value from model output: objects pass through;
 * strings may be wrapped in code fences or followed by chatter. Returns
 * undefined (never throws) when nothing parses.
 */
export declare function parseModelJSON(raw: unknown): unknown;
export interface ValidationResult {
    /** True when at least one valid beat survived. */
    usable: boolean;
    plan: CharacterExplainerPlan & {
        warnings: string[];
    };
}
/** Math repair: strip $..$ / \(..\) delimiters, Unicode super/subscripts -> ^{..} / _{..} (runs merged). */
export declare function normalizeMath(src: string): {
    value: string;
    notes: string[];
};
/**
 * Diagram repair: returns the (possibly rewritten) DSL, or null if it is not a
 * usable diagram. `A --> B --> C` chains are split into one edge per line.
 */
export declare function normalizeDiagram(src: string): {
    value: string;
    changed: boolean;
} | null;
/** Text repair: cap length at a word boundary. */
export declare function capText(src: string): {
    value: string;
    truncated: boolean;
};
/** Split a cue target `id.part` (an exact visual id wins over splitting on a dot). */
export declare function splitTarget(target: string, ids?: Iterable<string>): {
    id: string;
    part?: string;
};
/** The canonical part name of a shape visual for `part` (aliases resolve), or undefined if it has no such part. */
export declare function resolveVisualPart(v: CharacterVisual, part: string): string | undefined;
/** Does `target` ("id" or "id.part") name a visual (and an existing part) of the plan? */
export declare function isValidTarget(visuals: CharacterVisual[], target: string): boolean;
/**
 * Validate + repair a raw plan (from params or a model). Invalid cues, visuals
 * and references are dropped with a message in `plan.warnings`; this never
 * throws. `usable` is false when no beat survives (caller should fall back).
 */
export declare function validateCharacterPlan(raw: unknown, defaults?: {
    title?: string;
    tts?: string;
    style?: string;
}): ValidationResult;
/** A deterministic plan built only from the topic (the zero-network, zero-LLM path). */
export declare function buildFallbackPlan(topic: string, opts?: {
    tts?: string;
    style?: string;
}): CharacterExplainerPlan;
/** The system + user prompt for a model: schema, allowed vocabularies, one short example. */
export declare function buildPlanPrompt(topic: string): {
    system: string;
    prompt: string;
};
export interface CueEvent {
    /** Seconds from the start of the beat's narration. */
    time: number;
    /** Index into `beat.cues`. */
    index: number;
    cue: CharacterCue;
}
/**
 * Turn a beat's cues into time-ordered events. `bookmarkTimes` are the
 * tracker's bookmark times in seconds from the start of the narration (exact
 * when the TTS provider has word boundaries). Bookmarks missing from it fall
 * back to a proportional estimate from their character position. "start" = 0,
 * "end" = duration - END_LEAD (so the gesture lands as the line ends).
 * Unresolvable cues are skipped. Ties keep authoring order.
 */
export declare function scheduleCues(beat: CharacterBeat, bookmarkTimes: Record<string, number> | undefined, duration: number): CueEvent[];
export interface Box {
    cx: number;
    cy: number;
    maxW: number;
    maxH: number;
}
/** The stage (right of the presenter) in world units; the frame is 14.22 x 8. */
/** The region visuals are laid out in (world units). */
export interface Stage {
    left: number;
    right: number;
    top: number;
    bottom: number;
}
export declare const STAGE: Stage;
/**
 * Place visible visuals in boxes. "top" / "bottom" visuals take a strip; the
 * "right" (default) visuals share what is left, stacked vertically in order.
 */
export declare function layoutVisuals(items: Array<{
    id: string;
    at?: VisualRegion;
    weight?: number;
}>, stage?: Stage): Record<string, Box>;
/** Presenter bones (y-up; angles relative to the parent, radians). Right = toward the visuals. */
export declare const PRESENTER_BONES: BoneSpec[];
/** The named poses of the vocabulary, as partial poses over PRESENTER_BONES. */
export declare const PRESENTER_POSES: Record<PoseName, PartialPose>;
/** A PoseLibrary with the vocabulary's poses. */
export declare function createPresenterPoseLibrary(): PoseLibrary;
/** Extra gates for runQualityGates(ctx, extra): targets_exist (error), beat_has_cue (warn). */
export declare function characterExplainerGates(plan: CharacterExplainerPlan): QualityGate[];
/** Default per-request timeout of ollamaLLMProvider (15 minutes). */
export declare const DEFAULT_OLLAMA_TIMEOUT_MS: number;
export interface OllamaOptions {
    model?: string;
    baseUrl?: string;
    /** Abort a request after this many ms. Default 15 minutes: a 3B model on a loaded CPU-only host runs at ~1-2 tok/s. */
    timeoutMs?: number;
    /** How long Ollama keeps the model loaded after a call (default "15m"). */
    keepAlive?: string;
    /** Ollama `options` (num_predict, num_ctx, temperature, ...). Defaults: `{ num_predict: 1024 }`. Yours are merged over the defaults. */
    options?: Record<string, unknown>;
    /** Inject a fetch (tests). Default: the global fetch. */
    fetch?: typeof fetch;
}
/**
 * An `llm` Provider backed by a local Ollama server (`/api/generate`). Runs
 * fully offline. `invoke({ prompt, system?, json? })` returns parsed JSON when
 * `json` is true (rejects if the model's output is not JSON), else the text.
 */
export declare function ollamaLLMProvider(opts?: OllamaOptions): Provider;
export declare const characterExplainerFormat: Format;
//# sourceMappingURL=character_explainer.d.ts.map