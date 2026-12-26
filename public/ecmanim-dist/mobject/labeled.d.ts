import { VGroup } from "./VMobject.ts";
import type { VMobjectConfig } from "./VMobject.ts";
import type { Mobject } from "./Mobject.ts";
import { Line, Arrow } from "./geometry.ts";
import type { LineConfig, ArrowConfig } from "./geometry.ts";
import { Text } from "./text/Text.ts";
import { BackgroundRectangle, SurroundingRectangle } from "./shape_matchers.ts";
import type { BackgroundRectangleConfig, SurroundingRectangleConfig } from "./shape_matchers.ts";
import { Polygram } from "./polygram.ts";
export interface LabeledLineConfig extends LineConfig {
    /** A string, drawn as `Text`, or a mobject such as a `MathTex` / `Tex`, used as it is. */
    label?: string | Mobject;
    labelPosition?: number;
    fontSize?: number;
    frameFill?: string;
    frameFillOpacity?: number;
    labelBuff?: number;
    /** Options for the `Text` built from a string label (CE `label_config`); they win over `fontSize`. */
    labelConfig?: Record<string, any>;
    /** Options for the box behind the label (CE `box_config`); they win over `frameFill`, `frameFillOpacity` and `labelBuff`. */
    boxConfig?: BackgroundRectangleConfig;
    /** Draws an outline around the label with these options (CE `frame_config`,
     *  defaults white, `buff` 0.05, `strokeWidth` 0.5). No outline unless given. */
    frameConfig?: SurroundingRectangleConfig;
}
/** A Line with a framed label placed at a proportion along its length. */
export declare class LabeledLine extends Line {
    /** The label. Typed as the default `Text`; it is the mobject you passed when `label` was one. */
    label: Text;
    /** The box behind the label. */
    frame: BackgroundRectangle;
    /** The outline around the label, when `frameConfig` was given. */
    labelFrame?: SurroundingRectangle;
    labelPosition: number;
    constructor(start?: number[], end?: number[], config?: LabeledLineConfig);
    protected _placeLabel(): this;
}
export interface LabeledArrowConfig extends ArrowConfig, LabeledLineConfig {
}
/** An Arrow with a framed label placed at a proportion along its length. */
export declare class LabeledArrow extends Arrow {
    /** The label. Typed as the default `Text`; it is the mobject you passed when `label` was one. */
    label: Text;
    /** The box behind the label. */
    frame: BackgroundRectangle;
    /** The outline around the label, when `frameConfig` was given. */
    labelFrame?: SurroundingRectangle;
    labelPosition: number;
    constructor(start?: number[], end?: number[], config?: LabeledArrowConfig);
}
export interface LabelConfig {
    /** Options for the `Text` built from a string (CE `label_config`). */
    labelConfig?: Record<string, any>;
    /** Options for the box behind the label (CE `box_config`; default black and opaque, `buff` 0.05, `strokeWidth` 0.5). */
    boxConfig?: BackgroundRectangleConfig;
    /** Options for the outline around it (CE `frame_config`; default white, `buff` 0.05, `strokeWidth` 0.5). */
    frameConfig?: SurroundingRectangleConfig;
}
/**
 * A label on a box with an outline (CE `Label`). A string is drawn as `Text`,
 * as in `LabeledLine`; pass a `MathTex` for a formula. Unlike `LabeledLine`,
 * the outline is always there.
 */
export declare class Label extends VGroup {
    /** The text or mobject inside. */
    renderedLabel: Mobject;
    backgroundRect: BackgroundRectangle;
    frame: SurroundingRectangle;
    constructor(label: string | Mobject, config?: LabelConfig);
}
export interface LabeledPolygramConfig extends VMobjectConfig, LabelConfig {
    label: string | Mobject;
    /** How close to the best place the label must be, in scene units. Default 0.01. */
    precision?: number;
}
/**
 * A `Polygram` with a `Label` at its pole of inaccessibility: the point inside
 * it that is furthest from the outline (CE `LabeledPolygram`). Vertex groups
 * inside another are holes.
 */
export declare class LabeledPolygram extends Polygram {
    label: Label;
    /** Where the label is. */
    pole: number[];
    /** The radius of the largest circle around `pole` inside the polygram. */
    radius: number;
    constructor(vertexGroups: number[][][], config: LabeledPolygramConfig);
}
export type { VMobjectConfig };
//# sourceMappingURL=labeled.d.ts.map