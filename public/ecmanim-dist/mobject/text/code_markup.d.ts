/** What the pieces of a line are; `default` is anything without a color of its own. */
export type MarkupKind = "keyword" | "string" | "comment" | "number" | "default";
export interface MarkupToken {
    text: string;
    kind: MarkupKind;
}
/** Reads one line after another, keeping what the last one left open. */
export type LineReader = (line: string) => MarkupToken[];
export declare function cssReader(): LineReader;
/**
 * HTML, or XML when `script` is not given. `script` splits a line of what is
 * inside `<script>`; `<style>` is read as CSS.
 */
export declare function markupReader(script?: LineReader): LineReader;
//# sourceMappingURL=code_markup.d.ts.map