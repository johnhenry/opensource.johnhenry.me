import { VMobject, VGroup } from "./VMobject.ts";
import { TransformMatchingTex } from "../animation/transform_matching.ts";
import type { ColorLike } from "../core/types.ts";
import type { TexTemplate } from "./tex_template.ts";
/** Configuration accepted by MathTex / Tex / texToVGroup. */
export interface MathTexConfig {
    color?: ColorLike;
    fillColor?: ColorLike;
    strokeColor?: ColorLike;
    fillOpacity?: number;
    strokeWidth?: number;
    strokeOpacity?: number;
    fontSize?: number;
    point?: number[];
    /** Environment the string is wrapped in, e.g. "align*" (math) or "center". */
    texEnvironment?: string;
    /** Substrings that MathTex should isolate as their own addressable parts. */
    substringsToIsolate?: string[];
    /** Alias accepted by manim; merged with substringsToIsolate. */
    isolate?: string[];
    /** Map of tex substring -> color, applied to matching parts on construction. */
    texToColorMap?: Record<string, ColorLike>;
    /** Separator joined between the individual tex string args. */
    argSeparator?: string;
    /**
     * CE `tex_template`. The macro definitions in the template's preamble
     * (`\newcommand`, `\def`, `\DeclareMathOperator`, ...) are available to this
     * mobject's TeX and to nothing built after it. Without one, nothing changes.
     */
    texTemplate?: TexTemplate;
    [key: string]: any;
}
export declare function initMathTex(): Promise<any>;
export declare function texToSVG(tex: string, config?: MathTexConfig): Promise<string>;
export declare const domAdaptor: {
    kind: (n: any) => string | undefined;
    getAttribute: (n: any, name: string) => string | null;
    childNodes: (n: any) => any[];
};
/**
 * Build glyph VMobjects directly from a real browser `<svg>` Element (as
 * produced by CDN MathJax's `tex2svg()`), via the domAdaptor shim above.
 * Exported so this is independently testable with a hand-built fake element
 * tree -- see test/mathtex-cdn-glyphs.test.ts.
 */
export declare function glyphsFromDomSvg(svgElement: any, config?: MathTexConfig): VMobject[];
/** @internal Turn the glyph-record memo on or off (tests); turning it off empties it. */
export declare function _setMathTexMemo(enabled: boolean): void;
/** @internal Size, bound and counters of the glyph-record memo (tests). */
export declare function _mathTexMemoInfo(): {
    enabled: boolean;
    size: number;
    max: number;
    hits: number;
    misses: number;
    bypassed: number;
    clears: number;
};
export declare function texToVGroup(tex: string, config?: MathTexConfig): VGroup;
export declare class SingleStringMathTex extends VGroup {
    tex: string;
    texEnvironment: string;
    constructor(texString?: string, config?: MathTexConfig);
    setStyle(style: any): this;
}
/** What the `...ByTex` part selectors accept: a substring, a RegExp, or an array of either. */
export type TexSelector = string | RegExp | ReadonlyArray<string | RegExp>;
/** @internal The height of a formula as TeX set it. Two formulas whose `fontSize` is in this proportion have letters of one size. */
export declare function _naturalHeight(formula: MathTex): number;
export declare class MathTex extends VGroup {
    tex: string;
    texStrings: string[];
    texEnvironment: string;
    argSeparator: string;
    substringsToIsolate: string[];
    texToColorMap: Record<string, ColorLike>;
    /** Each entry is a VGroup of the glyphs belonging to one addressable part. */
    parts: VGroup[];
    /** CE `tex_template`: the template given as `texTemplate`. Not set when none was given. */
    texTemplate?: TexTemplate;
    private _partTex;
    /** Backing value of {@link MathTex.fontSize}. */
    private _fontSizeValue;
    /**
     * The size the formula was built at, in scene units: the `fontSize` option
     * (default 0.7), which is the height the whole formula is scaled to, not a
     * per-glyph size. Assigning a new size scales the formula about its centre
     * by `new / old` (as Manim CE's `font_size` setter rescales). The value is
     * the size last given: `scale()` does not change it. A size that is not a
     * positive finite number throws a `RangeError`.
     */
    get fontSize(): number;
    set fontSize(size: number);
    /** The TeX source: the strings the formula was built from, joined by its separator (ManimGL's `get_tex()`). Same as the `tex` field. */
    getTex(): string;
    /** Manim CE's name for {@link MathTex.getTex} (`get_tex_string()`). */
    getTexString(): string;
    constructor(...args: any[]);
    protected defaultArgSeparator(): string;
    protected preprocessTex(tex: string): string;
    glyphs(): VMobject[];
    private _partMatches;
    getPartsByTex(tex: TexSelector): VGroup[];
    getPartByTex(tex: TexSelector, config?: {
        substringToIsolate?: string;
    }): VGroup | null;
    indexOfPart(part: VGroup): number;
    indexOfPartByTex(tex: string): number;
    setColorByTex(tex: TexSelector, color: ColorLike): this;
    setColorByTexToColorMap(map: Record<string, ColorLike>): this;
    setOpacityByTex(tex: TexSelector, opacity?: number): this;
    sortAlphabetically(): this;
    setStyle(style: any): this;
}
export declare class Tex extends MathTex {
    constructor(...args: any[]);
    protected defaultArgSeparator(): string;
    protected preprocessTex(tex: string): string;
}
/**
 * ManimGL's name for the text-mode class. In ManimGL `Tex` is math mode and
 * `TexText` is text mode; here (as in Manim CE) `MathTex` is math mode and
 * `Tex` is text mode, so a GL scene's `TexText(...)` is this library's `Tex`.
 */
export declare const TexText: typeof Tex;
export type TexText = Tex;
/** Parse MC-style `{{group}}` markers: returns the tex with markers stripped
 *  plus the list of isolated group strings. */
export declare function parseTexGroups(tex: string): {
    tex: string;
    isolate: string[];
};
export interface MatchTexResult {
    animation: TransformMatchingTex;
    target: MathTex;
}
/**
 * Build the target MathTex for `newTexString` (with `{{...}}` groups
 * isolated, MC-style) and a TransformMatchingTex morphing `old` into it.
 * Extra isolate keys and the old mobject's isolate list are honored so
 * shared substrings pair up. Usage:
 *
 * ```ts
 * const { animation, target } = matchTex(eq, "{{a^2}} + {{b^2}} = c^2");
 * await scene.play(animation);   // `target` is now on screen
 * ```
 */
export declare function matchTex(old: MathTex, newTexString: string, config?: MathTexConfig & {
    keyMap?: Record<string, string>;
    runTime?: number;
}): MatchTexResult;
//# sourceMappingURL=mathtex.d.ts.map