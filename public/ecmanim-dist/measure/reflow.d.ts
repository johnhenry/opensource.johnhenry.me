import { Text } from "../mobject/text/Text.ts";
import type { TextConfig } from "../mobject/text/Text.ts";
import type { FailureCategory } from "./geometry.ts";
/** Authored content, kept apart from any arrangement of it. */
export interface ReflowSource {
    text: string;
    /** Style passed to `Text` (font size default 0.7 and line spacing default 1.2, as in `Text`). `width` here is the authored wrap width. */
    config?: TextConfig;
    /** Optional content may be hidden by a `hide` step; mandatory content never is. */
    optional?: boolean;
}
/** The readability budget, in world units of the measured text. */
export interface ReflowBudget {
    maxWidth: number;
    maxHeight?: number;
    /** Smallest readable font size; `shrink` never goes below it. */
    minFontSize?: number;
}
export type ReflowStrategy = 
/** Wrap at `width` (default: the budget width). */
{
    kind: "wrap";
    width?: number;
}
/** Tighten line spacing down to `min` (default 1) in `step`s (default 0.1). */
 | {
    kind: "line-spacing";
    min?: number;
    step?: number;
}
/** `Text` has no tracking: always reported as unsupported. */
 | {
    kind: "tracking";
}
/** Let the container grow up to these limits; reports the size needed. */
 | {
    kind: "grow";
    maxWidth?: number;
    maxHeight?: number;
}
/** Shrink the font by `factor` (default 0.9) per step, never below `minFontSize` (default: the budget's; one of the two is required, there is no implicit floor). */
 | {
    kind: "shrink";
    minFontSize?: number;
    factor?: number;
}
/** Cut the content at a word (or grapheme) boundary and add an ellipsis. */
 | {
    kind: "ellipsize";
    maxLines?: number;
}
/** Hide the content, only if the source is `optional`. */
 | {
    kind: "hide";
}
/** Give up explicitly; nothing after it runs. */
 | {
    kind: "reject";
};
export interface ReflowOptions {
    /** Upper bound on tries, each one a measurement. Default 60. Breaking CJK text measures its parts once more. */
    maxIterations?: number;
}
export interface ReflowMeasure {
    width: number;
    height: number;
    lineCount: number;
    /** The measurement is an estimate (no vector font, missing glyphs, ...). */
    provisional: boolean;
}
export interface ReflowStep {
    /** Index into the strategy list, or -1 for the authored attempt. */
    index: number;
    strategy: ReflowStrategy["kind"] | "authored";
    applied: boolean;
    fits: boolean | null;
    measured: ReflowMeasure | null;
    /** What this attempt tried (`fontSize`, `lineSpacing`, `width`, `chars`). */
    params: Record<string, number | string | boolean | null>;
    /** False when the attempt changed nothing measurable relative to the previous one. */
    progress?: boolean;
    /** Why the step was not applied or did not run: `unsupported`, `not-optional`, `cycle`, `at-limit`, `no-fit`. */
    reason?: string;
}
export interface ReflowLoss {
    /** Content was cut. */
    truncated: boolean;
    removedChars: number;
    removedText: string;
    /** The authored font size when it was reduced, else null. */
    shrunkFrom: number | null;
    /** The content is not shown at all. */
    hidden: boolean;
}
/** The fields every result has. */
export interface ReflowBody {
    version: 1;
    /** The strategy that made it fit; null when authored or failed. */
    selected: {
        kind: ReflowStrategy["kind"];
        index: number;
    } | null;
    stopped: "fit" | "exhausted" | "iteration-limit" | "cycle" | "no-progress";
    /** The authored content, untouched. */
    original: {
        text: string;
        config: TextConfig;
        optional: boolean;
    };
    /** The content to display (differs from the original when ellipsized, or when CJK text was given explicit line breaks). */
    text: string;
    /** The effective configuration (the authored one on failure). */
    config: TextConfig & {
        fontSize: number;
        lineSpacing: number;
    };
    hidden: boolean;
    /** Final (or, on failure, authored) measurement. */
    measured: ReflowMeasure | null;
    /** Size the container must grow to, when the `grow` step was selected. */
    container: {
        width: number;
        height: number;
    } | null;
    loss: ReflowLoss;
    steps: ReflowStep[];
    iterations: number;
    budget: ReflowBudget;
}
export type ReflowFailureReason = "no-strategy-fit" | "rejected" | "iteration-limit" | "invalid-budget" | "min-font-size-required";
/**
 * A result is a discriminated union on `ok`: success is `authored` (fit as
 * written), `adjusted` or `hidden`; failure is `rejected` with the `reason` and
 * `category` of the shared failure contract (docs/measurement.md).
 */
export type ReflowResult = ReflowBody & ({
    ok: true;
    outcome: "authored" | "adjusted" | "hidden";
} | {
    ok: false;
    outcome: "rejected";
    reason: ReflowFailureReason;
    category: FailureCategory;
    detail?: unknown;
    message?: string;
});
/**
 * Try the strategies in order, cumulatively, remeasuring after each attempt,
 * until the text fits the budget. Pure and bounded; see the module comment.
 */
export declare function reflowText(source: ReflowSource, budget: ReflowBudget, strategies: ReadonlyArray<ReflowStrategy>, opts?: ReflowOptions): ReflowResult;
/**
 * Build the `Text` a result describes (null when hidden). For a failed result
 * this is the authored text, so the caller decides what to do with it.
 */
export declare function buildReflowedText(result: ReflowResult, opts?: {
    point?: number[];
}): Text | null;
//# sourceMappingURL=reflow.d.ts.map