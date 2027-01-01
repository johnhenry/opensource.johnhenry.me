import { Mobject } from "./Mobject.ts";
import { VGroup } from "./VMobject.ts";
import type { TextConfig } from "./text/Text.ts";
import type { ColorLike } from "../core/types.ts";
export interface IndexLabelsOptions extends TextConfig {
    /** Height of each label in scene units. Default 0.15 (CE `label_height`). */
    labelHeight?: number;
    /** Width of the outline drawn behind each digit. Default 5 (CE `background_stroke_width`). */
    backgroundStrokeWidth?: number;
    /** Colour of that outline. Default black (CE `background_stroke_color`). */
    backgroundStrokeColor?: ColorLike;
    /**
     * Build each label as a `RasterInteger` (canvas text) instead of vector `Text`.
     * Cheaper for a mobject with hundreds of parts, but canvas text has no
     * outline, so the two `backgroundStroke*` options do nothing.
     */
    raster?: boolean;
}
/**
 * Manim CE `index_labels(mobject, label_height, background_stroke_width,
 * background_stroke_color, **kwargs)`: a `VGroup` holding one small number
 * per submobject of `mobject`, each centred on its submobject, so you can see
 * which index is which (for example the glyphs of a `MathTex` before
 * `TransformMatchingTex`, or the parts of an SVG). `labels.submobjects[i]`
 * labels `mobject.submobjects[i]`. Other options are passed to each label's
 * constructor (`color`, `font`, ...).
 */
export declare function indexLabels(mobject: Mobject, options?: IndexLabelsOptions): VGroup;
/**
 * The family of `mobject` as an indented outline, one line per mobject: its
 * index in its parent, its class, its `name` when that differs from the
 * class, and how many submobjects it has. `printFamily` prints this string.
 *
 * ```
 * VGroup (2 submobjects)
 *   [0] Circle
 *   [1] VGroup "pair" (2 submobjects)
 *     [0] Square
 *     [1] Dot
 * ```
 */
export declare function familyTree(mobject: Mobject, options?: {
    indent?: string;
}): string;
/** Manim's `print_family(mobject)`: log {@link familyTree} to the console. Returns the string it printed. */
export declare function printFamily(mobject: Mobject, options?: {
    indent?: string;
}): string;
//# sourceMappingURL=debug.d.ts.map