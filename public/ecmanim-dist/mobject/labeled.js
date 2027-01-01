// Labeled lines/arrows: a Line or Arrow carrying a label at a proportion along
// it, inside a small background frame; the framed Label on its own, and a
// Polygram with one where it has the most room. Mirrors ManimCommunity's
// manim/mobject/geometry/labeled.py.
import { VGroup } from "./VMobject.js";
import { Line, Arrow } from "./geometry.js";
import { Text } from "./text/Text.js";
import { BackgroundRectangle, SurroundingRectangle } from "./shape_matchers.js";
import { Polygram } from "./polygram.js";
import { polylabel } from "../core/math/polylabel.js";
import * as V from "../core/math/vector.js";
/** Build the label, its box and its optional outline, centred on `point`, and add them to `line`. */
function attachLabel(line, point, config) {
    const given = config.label ?? "";
    const label = typeof given === "string"
        ? new Text(given, { fontSize: config.fontSize ?? 0.4, ...(config.labelConfig ?? {}) })
        : given;
    const frame = new BackgroundRectangle(label, {
        buff: config.labelBuff ?? 0.05,
        color: config.frameFill ?? "#000000",
        fillOpacity: config.frameFillOpacity ?? 0.75,
        ...(config.boxConfig ?? {}),
    });
    const parts = { label, frame };
    if (config.frameConfig) {
        parts.labelFrame = new SurroundingRectangle(label, { color: "#FFFFFF", buff: 0.05, strokeWidth: 0.5, ...config.frameConfig });
    }
    label.moveTo(point);
    frame.moveTo(point);
    parts.labelFrame?.moveTo(point);
    line.add(frame, label, ...(parts.labelFrame ? [parts.labelFrame] : []));
    return parts;
}
/** A Line with a framed label placed at a proportion along its length. */
export class LabeledLine extends Line {
    /** The label. Typed as the default `Text`; it is the mobject you passed when `label` was one. */
    label;
    /** The box behind the label. */
    frame;
    labelPosition;
    constructor(start = V.LEFT, end = V.RIGHT, config = {}) {
        super(start, end, config);
        this.labelPosition = config.labelPosition ?? 0.5;
        const parts = attachLabel(this, this.pointFromProportion(this.labelPosition), config);
        this.label = parts.label;
        this.frame = parts.frame;
        if (parts.labelFrame)
            this.labelFrame = parts.labelFrame;
    }
    _placeLabel() {
        const point = this.pointFromProportion(this.labelPosition);
        this.label.moveTo(point);
        this.frame.moveTo(point);
        this.labelFrame?.moveTo(point);
        return this;
    }
}
/** An Arrow with a framed label placed at a proportion along its length. */
export class LabeledArrow extends Arrow {
    /** The label. Typed as the default `Text`; it is the mobject you passed when `label` was one. */
    label;
    /** The box behind the label. */
    frame;
    labelPosition;
    constructor(start = V.LEFT, end = V.RIGHT, config = {}) {
        super(start, end, config);
        this.labelPosition = config.labelPosition ?? 0.5;
        // CE measures from the start to the tip's point, not along the shaft, which stops at the tip's base.
        const parts = attachLabel(this, V.lerp(this.getStart(), this.getEnd(), this.labelPosition), config);
        this.label = parts.label;
        this.frame = parts.frame;
        if (parts.labelFrame)
            this.labelFrame = parts.labelFrame;
    }
}
/**
 * A label on a box with an outline (CE `Label`). A string is drawn as `Text`,
 * as in `LabeledLine`; pass a `MathTex` for a formula. Unlike `LabeledLine`,
 * the outline is always there.
 */
export class Label extends VGroup {
    /** The text or mobject inside. */
    renderedLabel;
    backgroundRect;
    frame;
    constructor(label, config = {}) {
        super();
        this.renderedLabel = typeof label === "string" ? new Text(label, { fontSize: 0.4, ...(config.labelConfig ?? {}) }) : label;
        this.backgroundRect = new BackgroundRectangle(this.renderedLabel, { buff: 0.05, fillOpacity: 1, strokeWidth: 0.5, ...(config.boxConfig ?? {}) });
        this.frame = new SurroundingRectangle(this.renderedLabel, { color: "#FFFFFF", buff: 0.05, strokeWidth: 0.5, ...(config.frameConfig ?? {}) });
        this.add(this.backgroundRect, this.renderedLabel, this.frame);
    }
}
/**
 * A `Polygram` with a `Label` at its pole of inaccessibility: the point inside
 * it that is furthest from the outline (CE `LabeledPolygram`). Vertex groups
 * inside another are holes.
 */
export class LabeledPolygram extends Polygram {
    label;
    /** Where the label is. */
    pole;
    /** The radius of the largest circle around `pole` inside the polygram. */
    radius;
    constructor(vertexGroups, config) {
        const { label, precision, labelConfig, boxConfig, frameConfig, ...style } = config;
        super(vertexGroups, style);
        this.label = new Label(label, { labelConfig, boxConfig, frameConfig });
        const found = polylabel(vertexGroups, precision);
        this.pole = found.point;
        this.radius = found.distance;
        this.label.moveTo(this.pole);
        this.add(this.label);
    }
}
//# sourceMappingURL=labeled.js.map