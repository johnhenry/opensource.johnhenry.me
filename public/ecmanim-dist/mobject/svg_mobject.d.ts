import { VMobject, VGroup } from "./VMobject.ts";
import type { VMobjectConfig } from "./VMobject.ts";
import type { ColorLike } from "../core/types.ts";
/** A parsed XML element node. */
export interface XmlNode {
    tag: string;
    attrs: Record<string, string>;
    children: XmlNode[];
    /** Concatenated direct character data (entity-decoded), for <text>/<tspan>
     *  extraction. Element children's text is NOT included. */
    text?: string;
}
/** Configuration accepted by SVGMobject. */
export interface SVGMobjectConfig {
    height?: number;
    width?: number;
    point?: number[];
    fillColor?: ColorLike;
    strokeColor?: ColorLike;
    color?: ColorLike;
    /**
     * What to do where the file does not say. By default ecmanim's own look is
     * kept: round line caps and joins, stroke width 4, each renderer's fill rule,
     * and `height`/`width` as the size of the drawn shapes. `"svg"` uses the SVG
     * defaults (butt caps, miter joins up to 4 stroke widths, stroke width 1,
     * `nonzero` fills) and
     * makes `height`/`width`/`point` size and place the file's
     * `viewBox`/`width`/`height` box, so its margins are kept.
     */
    fidelity?: "svg" | (string & {});
    /**
     * CE `should_center`. `false` leaves the middle of the drawing where the file
     * has it (with y as in the file: `(50, 20)` stays `(50, 20)`), instead of at
     * the origin. The drawing is turned upright and scaled about it. Without effect together
     * with `point` or `fidelity: "svg"`.
     */
    shouldCenter?: boolean;
    /** CE `stroke_width`: the width of every line, instead of the file's. */
    strokeWidth?: number;
    /**
     * Make the lines as wide in the picture as they are in the file: their
     * widths follow the size of the drawing. Default false: the number in the
     * file is taken as an ecmanim stroke width. `strokeWidth` is not scaled. Under
     * a `transform` that scales x and y differently a line has one, mean width.
     */
    scaleStroke?: boolean;
    [key: string]: any;
}
/** A row-major 2x3 affine [a,b,c,d,e,f]. */
type Affine = [number, number, number, number, number, number];
export declare function parseXML(str: string): XmlNode;
export declare function compose(parent: Affine, child: Affine): Affine;
export declare function parseTransform(str: string): Affine;
export declare class SVGMobject extends VGroup {
    config: SVGMobjectConfig;
    /** Drawable mobjects keyed by their SVG element id (or nearest ancestor
     *  <g id>). One id can map to several mobjects (a <g id> containing many
     *  drawables). Ids inside <defs>/<clipPath>/... never appear here -- those
     *  are consumed for url(#id) resolution, not rendered content. What a <use>
     *  draws is listed under the <use>'s id (or its nearest ancestor's), not
     *  under the ids of the elements it copies. */
    readonly ids: Map<string, VMobject[]>;
    /** Bounds of the parsed geometry in the SVG's OWN (y-down) coordinate
     *  space, before the y-flip / world fit. Lets loaders (mermaid text
     *  extraction) map additional SVG coordinates through the same transform
     *  the geometry received. Null when the SVG had no drawable geometry. */
    readonly sourceBounds: {
        minX: number;
        minY: number;
        maxX: number;
        maxY: number;
    } | null;
    constructor(svgString?: string, config?: SVGMobjectConfig);
    hasId(id: string): boolean;
    /** The mobjects for an SVG element id (or nearest <g id>), wrapped in a
     *  VGroup so `svg.byId("sun").setColor(...)` / `.animate` compose
     *  naturally. The children are the SAME instances already in this
     *  SVGMobject's tree -- style/transform mutations show up in place. */
    byId(id: string): VGroup;
}
/**
 * CE `VMobjectFromSVGPath`: one mobject from the `d` of an SVG `<path>`, with
 * the numbers as they are. SVG's y axis points down, so what `SVGMobject`
 * shows upright is upside down here; `flip([1, 0, 0])` turns it over.
 *
 * ```ts
 * new VMobjectFromSVGPath("M 0 0 L 2 0 L 1 2 Z", { color: BLUE, fillOpacity: 1 });
 * ```
 */
export declare class VMobjectFromSVGPath extends VMobject {
    /** The path it was made from. */
    readonly pathData: string;
    constructor(pathData: string, config?: VMobjectConfig);
}
export default SVGMobject;
//# sourceMappingURL=svg_mobject.d.ts.map