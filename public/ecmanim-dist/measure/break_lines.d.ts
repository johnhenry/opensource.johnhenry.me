export declare function graphemes(s: string): string[];
export declare const CJK: RegExp;
/** `par` cut at its break opportunities: whitespace, and either side of a CJK character. */
export declare function pieces(par: string): string[];
/**
 * Break each paragraph into lines at most `limit` wide, by the width
 * of its {@link pieces}. A word is broken only when it is wider than `whole`, a
 * whole line. No kinsoku rules (closing punctuation can begin a line).
 */
export declare function breakLines(content: string, limit: number, whole: number, widthOf: (piece: string) => number): string;
//# sourceMappingURL=break_lines.d.ts.map