import { VGroup } from "../VMobject.ts";
import { Text } from "./Text.ts";
import type { TextConfig } from "./Text.ts";
import type { ColorLike } from "../../core/types.ts";
/** A list item: a line of text, or a nested sub-list under the preceding item. */
export type ListItem = string | ListItem[];
export type MarkerFn = (index: number, depth: number) => string;
export interface TextListConfig extends TextConfig {
    /** Marker glyph for every item, or a function of (index, depth) -- e.g.
     *  `(i) => \`${i + 1}.\`` for an ordered list. Defaults to a depth-cycled
     *  bullet (•, then ◦, then ▪ for depth 2+), matching common outline style. */
    marker?: string | MarkerFn;
    /** Horizontal shift per nesting depth, in world units. */
    indent?: number;
    /** Vertical gap between rows. */
    buff?: number;
    /** Horizontal gap between a row's marker and its text. */
    markerBuff?: number;
    markerColor?: ColorLike;
}
interface Row {
    group: VGroup;
    marker: Text;
    content: Text;
    depth: number;
}
export declare class TextList extends VGroup {
    items: VGroup;
    rows: Row[];
    buff: number;
    indent: number;
    markerBuff: number;
    marker: string | MarkerFn;
    constructor(items: ListItem[], config?: TextListConfig);
    /** The marker Text mobject for row `i` (in document order, depth-first). */
    getMarker(i: number): Text;
    /** The content Text mobject for row `i` (in document order, depth-first). */
    getContent(i: number): Text;
}
export {};
//# sourceMappingURL=text_list.d.ts.map