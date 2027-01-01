import { VGroup } from "../VMobject.ts";
import type { TextConfig } from "./Text.ts";
type Alignment = "left" | "center" | "right";
export interface ParagraphConfig extends TextConfig {
    lineSpacing?: number;
    alignment?: Alignment;
}
export declare class Paragraph extends VGroup {
    lines: VGroup;
    chars: VGroup;
    alignment: string;
    lineSpacing: number;
    constructor(...args: any[]);
    /**
     * Align every line to the left, the centre or the right of the paragraph (CE
     * `set_all_lines_alignments`). Lines keep their height; the paragraph has to be level.
     */
    setAllLinesAlignments(alignment: Alignment): this;
    /** Align one line, counted from 0, or from -1 for the last (CE `set_line_alignment`). */
    setLineAlignment(alignment: Alignment, lineNo: number): this;
    private _applyAlignment;
}
export {};
//# sourceMappingURL=paragraph.d.ts.map