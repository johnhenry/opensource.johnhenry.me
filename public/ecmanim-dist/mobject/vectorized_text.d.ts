import { VGroup } from "./VMobject.ts";
import type { ColorLike } from "../core/types.ts";
/** Configuration accepted by VText. */
export interface VTextConfig {
    fontSize?: number;
    font?: any;
    color?: ColorLike;
    fillColor?: ColorLike;
    strokeColor?: ColorLike;
    fillOpacity?: number;
    strokeWidth?: number;
    strokeOpacity?: number;
    point?: number[];
    [key: string]: any;
}
type NodeFontAutoLoader = () => any;
export declare function registerNodeFontAutoLoader(fn: NodeFontAutoLoader): void;
export declare function getDefaultFont(): any;
export declare function setDefaultFont(source: any): Promise<any>;
export declare function setDefaultFontSync(font: any): any;
/**
 * Register an already parsed opentype.js font under a family name
 * (case-insensitive). Registering the same name again replaces the font.
 * Mobjects built before the call keep the font they were built with.
 */
export declare function registerFontSync(font: any, family: string): any;
/**
 * Load a font and register it under a family name, so `new Text("hi", { font:
 * family })` draws with it. `source` is a URL (fetched), an `ArrayBuffer` /
 * typed array of font bytes, or an already parsed opentype.js font. Vector text
 * only; in Node import `registerFont` from `@johnhenry/ecmanim/node` instead,
 * which also accepts a file path and registers the family with the canvas.
 */
export declare function registerFont(source: any, family: string): Promise<any>;
/** The font registered under `family` (case-insensitive), or undefined. */
export declare function getRegisteredFont(family: string): any;
/** The names given to `registerFont`, in alphabetical order (Manim's `Text.font_list()`, but only for registered fonts). */
export declare function fontList(): string[];
/** Remove a registered family. Returns whether it was registered. */
export declare function unregisterFont(family: string): boolean;
export declare class VText extends VGroup {
    text: string;
    fontSize: number;
    constructor(text?: string, config?: VTextConfig);
    _buildGlyphs(font: any, config: VTextConfig): void;
    setStyle(style: any): this;
}
export declare function setStyle(): void;
export {};
//# sourceMappingURL=vectorized_text.d.ts.map