import { VGroup } from "../VMobject.ts";
import type { VMobjectConfig } from "../VMobject.ts";
import type { TextConfig } from "./Text.ts";
import { Animation } from "../../animation/Animation.ts";
import type { AnimationConfig } from "../../animation/Animation.ts";
import { AnimationGroup } from "../../animation/composition.ts";
import type { AutoMatchingConfig } from "../../animation/auto_matching.ts";
export interface CodeConfig extends TextConfig {
    /**
     * `js`, `ts`, `python`, `json`, `bash` (`sh`, `shell`, `zsh`), `rust` (`rs`),
     * `c`, `cpp` (`c++`), `go` (`golang`), `java`, `sql`, `html` (`htm`), `xml`
     * (`svg`) or `css`. Any other name is colored as `js`. Default `js`.
     */
    language?: string;
    tabWidth?: number;
    lineNumbers?: boolean;
    /** Number shown beside the first line (manim's `line_numbers_from`). Default 1. */
    lineNumbersFrom?: number;
    lineSpacing?: number;
    /**
     * A named set of colors, background included: one of {@link Code.themes}, such
     * as `"github-dark"` or `"solarized-light"` (manim's `formatter_style`).
     * `style`, `backgroundColor` and `backgroundConfig.fillColor` win over it.
     */
    theme?: string;
    /** Colors by kind of token: `keyword`, `string`, `comment`, `number`, `default`, and `lineNumber` (default: the comment color). */
    style?: Record<string, string>;
    background?: "rectangle" | "window";
    /** Options of the background's `Rectangle` (manim's `background_config`), and `buff`, the room around the code (default 0.3). */
    backgroundConfig?: VMobjectConfig & {
        buff?: number;
        cornerRadius?: number;
    };
    /** `Text` options for the code and the line numbers that win over the ones given directly (manim's `paragraph_config`). `lineSpacing` is the gap between lines; a color is ignored. */
    paragraphConfig?: TextConfig & {
        lineSpacing?: number;
    };
    backgroundColor?: string;
    cornerRadius?: number;
}
/** The language a file name or URL stands for, for `Code`'s `language` option: `"main.rs"` is `rust`. `undefined` for an unknown extension. */
export declare function codeLanguageOf(fileName: string): string | undefined;
/** A half-open-ish source range in EXPANDED (tab -> spaces) coordinates:
 *  lines are 0-based, cols count characters; end is inclusive of the line,
 *  exclusive of endCol. */
export interface CodeRange {
    startLine: number;
    startCol: number;
    endLine: number;
    endCol: number;
}
/** Whole-line range: `lines(2)` = line 2, `lines(1, 3)` = lines 1-3
 *  (0-based, inclusive) — MC's `lines()` selection helper. */
export declare function lines(from: number, to?: number): CodeRange;
/** Single-word range at (line, col) spanning `length` chars (MC's `word()`). */
export declare function word(line: number, col: number, length?: number): CodeRange;
type CodeEditMarker = {
    __codeEdit: "insert";
    text: string;
} | {
    __codeEdit: "remove";
    text: string;
} | {
    __codeEdit: "edit";
    from: string;
    to: string;
};
/** Marks text ADDED by a `code.edit` template (absent before, present after). */
export declare function insert(text: string): CodeEditMarker;
/** Marks text REMOVED by a `code.edit` template (present before, absent after). */
export declare function remove(text: string): CodeEditMarker;
/** Marks text REPLACED by a `code.edit` template (`from` before, `to` after). */
export declare function edit(from: string, to: string): CodeEditMarker;
/** Result of `code.edit(...)`: play `animation`, then keep using `target`
 *  (same contract as `matchTex`). */
export interface CodeEditResult {
    animation: AnimationGroup;
    target: Code;
}
export declare class Code extends VGroup {
    codeString: string;
    language: string;
    tabWidth: number;
    showLineNumbers: boolean;
    style: Record<string, string>;
    codeLines: VGroup;
    lineNumbers: VGroup;
    codeTokens: VGroup;
    background: any;
    private _tokenLoc;
    private _config;
    /** The names `theme` takes. */
    static readonly themes: readonly string[];
    constructor(codeOrConfig?: string | CodeConfig, config?: CodeConfig);
    private _seedMatchIds;
    private _takeOver;
    /**
     * Morph this Code's tokens into `other`'s via TransformMatchingAuto (the
     * Reveal.js Auto-Animate / Framer Motion layoutId idea), reusing the
     * matching machinery as-is -- every token is already a `Text` mobject
     * keyed by its own literal string, so no new engine code is needed, just
     * disambiguating repeated tokens via `matchId` before matching.
     *
     * Known, deliberate limitation: because the key includes literal
     * `line:col`, inserting or removing a line shifts every later token's
     * key, so content below the change fades out/in rather than morphing --
     * the same trade-off real manim's own `TransformMatchingTex` has. This is
     * not a bug to fix here; a true diff/patience-alignment algorithm would be
     * a separate, larger feature.
     *
     * When `this` is in the scene it is the code of `other` once the animation is
     * over: it has the tokens (its own where they matched, copies of the new
     * ones), the lines, the source and the style of `other`, and the next
     * `diffTo()` starts from there. Make that one after this one was played.
     * `other` is not in the scene then, and what is done to one of the two does
     * not reach the other. The line numbers stay those of `this`.
     *
     * In one `Succession` with another diff that goes on from `other`
     * (`a.diffTo(b)`, `b.diffTo(c)`), each target takes the place of its source
     * in the scene, and the last one is there at the end.
     *
     * FadeOut-vs-nested-token bug (found via extracted golden-parity frames,
     * showcase-parity/01-hackreels -- was mistaken at first glance for a pure
     * positioning issue, since it also happened to coincide with a real
     * positioning bug fixed above): `FadeOut.finish()` (Animation.ts)
     * deliberately RESTORES a faded mobject's original opacity once its
     * animation completes, on the documented assumption that "the mobject has
     * left the scene, so this is invisible" -- true for a top-level
     * `scene.play(new FadeOut(mob))`, where `Scene.remove()` actually strips
     * `mob` from the scene. It's FALSE here: `buildMatchingFromKeyed()` (used
     * by `TransformMatchingAuto` above) `FadeOut`s individual TOKENS nested
     * inside `this.codeTokens`, but only the whole `Code` (`this`) is ever a
     * top-level scene member -- `Scene.remove(token)` on a non-top-level
     * mobject is a no-op. So right as the diff's animation completes,
     * `finish()` silently un-fades every unmatched token back to full
     * opacity, and it STAYS that way (not just during the crossfade) for as
     * long as `this` remains in the scene -- old and new content stay
     * permanently double-exposed. Undone below by re-zeroing those specific
     * tokens' opacity after the group's own `finish()` runs.
     */
    diffTo(other: Code, config?: AutoMatchingConfig): AnimationGroup;
    /** The source with tabs expanded — the coordinate space CodeRange,
     *  findFirstRange() and replace() all use. */
    expandedCode(): string;
    /**
     * Motion Canvas's `code().edit(duration)\`...\`` as a tagged template:
     * plain template text is unchanged, `${insert(x)}` appears only after,
     * `${remove(y)}` only before, `${edit(a, b)}` swaps a -> b. Returns the
     * diffTo-based animation plus the resulting Code (anchored at this
     * Code's top-left):
     *
     * ```ts
     * const { animation, target } = code.edit(0.8)\`const x = \${edit("1", "2")};\`;
     * await scene.play(animation);
     * ```
     */
    edit(duration?: number): (strings: TemplateStringsArray, ...subs: Array<CodeEditMarker | string>) => CodeEditResult;
    private _tokenInRange;
    /**
     * Highlight a range (or ranges) by dimming everything else — MC's
     * `code.selection(lines(5, 8), 0.3)`. Pass `null` to clear (everything
     * back to full opacity). Returns an Animation to play():
     *
     * ```ts
     * await scene.play(code.selection(lines(1, 2)));
     * await scene.play(code.selection(code.findFirstRange("return")!));
     * await scene.play(code.selection(null)); // reset
     * ```
     */
    selection(sel: CodeRange | CodeRange[] | null, duration?: number, config?: AnimationConfig & {
        dimOpacity?: number;
    }): Animation;
    /** First occurrence of `pattern` (string or RegExp) in the expanded
     *  source, as a CodeRange — MC's `findFirstRange()`. Null if absent. */
    findFirstRange(pattern: string | RegExp): CodeRange | null;
    /**
     * Rebuild this Code IN PLACE around new source (identity-preserving, like
     * PieChart.setValues): same styling config, background top-left stays
     * anchored. The instant counterpart of edit() — use inside updaters or
     * between animations.
     */
    setCode(code: string): this;
    /** Replace `range` (expanded coordinates) with `text`, instantly.
     *  Also still accepts a Mobject (manim's replace-in-space) — the two
     *  signatures share a name by dispatch, MC's vs manim's `replace`. */
    replace(range: CodeRange, text: string): this;
    replace(other: any, config?: {
        dimToMatch?: number;
        stretch?: boolean;
    }): this;
    /** Prepend text to the source, instantly (MC's `code.prepend()`). */
    prepend(text: string): this;
    /** Append text to the source, instantly (MC's `code.append()`). */
    append(text: string): this;
}
export {};
//# sourceMappingURL=code.d.ts.map