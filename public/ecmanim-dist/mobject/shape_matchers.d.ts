import { VMobject } from "./VMobject.ts";
import type { VMobjectConfig } from "./VMobject.ts";
import { Mobject } from "./Mobject.ts";
import { Rectangle, Line } from "./geometry.ts";
import type { ColorLike } from "../core/types.ts";
export interface SurroundingRectangleConfig extends VMobjectConfig {
    /** Space around the target: one number, or `[x, y]` for the sides and for the top and bottom. */
    buff?: number | [number, number];
    /** One radius, or one per corner: upper left, lower left, lower right, upper right (repeated as needed). */
    cornerRadius?: number | number[];
}
/**
 * A Rectangle sized to enclose `mobject`'s bounds, expanded by `buff`. Pass an
 * array to enclose several mobjects (CE `SurroundingRectangle(*mobjects)`).
 */
export declare class SurroundingRectangle extends Rectangle {
    /** The buff; with `buff: [x, y]`, the x part (`buffY` has the other). */
    buff: number;
    /** The buff above and below. */
    buffY: number;
    constructor(mobject: Mobject | Mobject[], config?: SurroundingRectangleConfig);
}
export interface BackgroundRectangleConfig extends VMobjectConfig {
    /** Space around the target, default 0: one number, or `[x, y]`. */
    buff?: number | [number, number];
}
/**
 * A filled rectangle placed behind `mobject`, or behind several given as an
 * array. The default colour is `config.background` when it is built, at 75%
 * opacity: black unless you set another background there. A background given
 * only to one `render()` call is not seen; pass `color` then.
 */
export declare class BackgroundRectangle extends SurroundingRectangle {
    originalFillOpacity: number;
    constructor(mobject: Mobject | Mobject[], config?: BackgroundRectangleConfig);
    setStyleForFadeIn(): this;
    getFillOpacity(): number;
}
export interface CrossConfig extends VMobjectConfig {
    stroke_width?: number;
    strokeWidth?: number;
    scaleFactor?: number;
    /** Colour of the two lines (CE `stroke_color`). Wins over `color`; default RED. */
    strokeColor?: ColorLike;
}
/** An "X" (two crossing lines) sized to `mobject` (or unit size if none). */
export declare class Cross extends VMobject {
    constructor(mobject?: Mobject | null, config?: CrossConfig);
}
export interface UnderlineConfig extends VMobjectConfig {
    buff?: number;
}
/** A horizontal Line placed just under `mobject`, spanning its width. */
export declare class Underline extends Line {
    constructor(mobject: Mobject, config?: UnderlineConfig);
}
//# sourceMappingURL=shape_matchers.d.ts.map