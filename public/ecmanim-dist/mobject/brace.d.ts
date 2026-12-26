import { VMobject } from "./VMobject.ts";
import { Mobject, Group } from "./Mobject.ts";
import { Text } from "./text/Text.ts";
import { MathTex } from "./mathtex.ts";
import type { Arc, Line } from "./geometry.ts";
import { AnimationGroup } from "../animation/composition.ts";
/** Configuration for a Brace. */
export interface BraceConfig {
    direction?: number[];
    buff?: number;
    /**
     * `"stroke"`: a curly line of constant width. `"filled"`: Manim CE's brace, a
     * filled outline with thick shoulders and thin ends (`strokeWidth` 0 and
     * `fillOpacity` 1 unless given). Default `"stroke"`; `ArcBrace` and
     * `LineBrace` default to `"filled"`.
     */
    glyph?: "stroke" | "filled";
    /** How tight the curls are, for the `"filled"` glyph (default 2, as in CE): lower is rounder. The `"stroke"` glyph ignores it. */
    sharpness?: number;
    strokeColor?: any;
    fillColor?: any;
    color?: any;
    [key: string]: any;
}
export declare class Brace extends VMobject {
    direction: number[];
    buff: number;
    glyph: "stroke" | "filled";
    protected _tipIndex: number | null;
    private _endIndices;
    private _tip;
    private _span;
    constructor(mobject: Mobject | number[][], config?: BraceConfig);
    getTip(): number[];
    /**
     * Unit vector the brace points in (CE's `Brace.get_direction()`; here
     * `getDirection()` is VMobject's winding, "CW" or "CCW"). For the
     * `"filled"` glyph it is read from the outline, so it follows a brace that
     * was turned. CE measures from the center of the bounding box to the tip,
     * which is a few degrees off for a brace that is not level or upright.
     */
    getBraceDirection(): number[];
    putAtTip(mob: Mobject, buff?: number): this;
    getTex(...tex: string[]): MathTex;
    getText(...text: string[]): Text;
}
export interface BraceLabelConfig {
    braceDirection?: number[];
    buff?: number;
    labelBuff?: number;
    labelConstructor?: (text: string) => Mobject;
    /** Options for the {@link Brace} itself, e.g. `{ glyph: "filled" }` (CE's `brace_config`). */
    braceConfig?: BraceConfig;
    [key: string]: any;
}
export declare class BraceLabel extends Group {
    brace: Brace;
    label: Mobject;
    private _braceConfig;
    private _labelBuff;
    private _labelConstructor;
    constructor(mobject: Mobject, text: string, config?: BraceLabelConfig);
    /**
     * Replace the brace with one around `mobject` (a mobject, or several) and
     * move the label to its tip. The new brace takes the options this one was
     * built with; `config` overrides them.
     */
    shiftBrace(mobject: Mobject | Mobject[], config?: BraceConfig): this;
    /** Replace the label with a new one made from `text`, at the brace's tip. */
    changeLabel(text: string): this;
    /** {@link BraceLabel.shiftBrace} and {@link BraceLabel.changeLabel} in one call. */
    changeBraceLabel(mobject: Mobject | Mobject[], text: string): this;
    /** An animation that brings in the brace and the label together: `scene.play(label.creationAnim())`. */
    creationAnim(labelAnim?: new (mobject: any) => any, braceAnim?: new (mobject: any) => any): AnimationGroup;
    private _swap;
    getBrace(): Brace;
    getLabel(): Mobject;
}
export declare class BraceText extends BraceLabel {
    constructor(mobject: Mobject, text: string, config?: BraceLabelConfig);
}
export interface BraceBetweenPointsConfig extends BraceConfig {
    direction?: number[];
}
export declare class BraceBetweenPoints extends Brace {
    constructor(p1: number[], p2: number[], config?: BraceBetweenPointsConfig);
}
/**
 * A brace bent around an `Arc` (CE's `ArcBrace`): built straight, as long as the
 * arc, then wrapped with the complex exponential. `direction` is `RIGHT` for the
 * outside of the arc (the default) and `LEFT` for the inside. As in CE it gets
 * smaller with the arc's radius.
 */
export declare class ArcBrace extends Brace {
    constructor(arc?: Arc | null, config?: BraceConfig);
}
/**
 * A brace along a `Line`, on the side `direction` points to as seen with the
 * line laid flat (ManimGL's `LineBrace`): `UP`, the default, is the left side
 * going from start to end.
 */
export declare class LineBrace extends Brace {
    constructor(line: Line, config?: BraceConfig);
}
//# sourceMappingURL=brace.d.ts.map