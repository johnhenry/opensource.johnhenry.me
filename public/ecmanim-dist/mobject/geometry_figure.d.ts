import { VMobject, VGroup } from "./VMobject.ts";
import { Animation } from "../animation/Animation.ts";
import { Succession } from "../animation/composition.ts";
import type { ShapeSpec, ShapeType, PlanarLayout } from "./geometry_spec.ts";
export interface GeometryFigureConfig {
    /** Largest extent of the figure (planar: bounding box; solid: diameter) in world units. Default 3. */
    size?: number;
    color?: string;
    strokeWidth?: number;
    fillOpacity?: number;
    markColor?: string;
    labelColor?: string;
    /** Default type when the spec has none (default "right-triangle"). */
    fallbackType?: ShapeType;
}
export interface FigurePart {
    name: string;
    kind: "vertex" | "side" | "angle" | "group" | "square" | "line" | "face" | "edge" | "circle";
    /** The mobjects that make up the part (some may be invisible placeholders). */
    mobs: VMobject[];
    /** A good point to aim at / attach to (current world position). */
    anchor: number[];
    center: number[];
    width: number;
    height: number;
    /** How a pointer should target it: at `anchor` ("point") or at the nearest point of the box ("box"). */
    aim: "point" | "box";
}
export declare class GeometryFigure extends VGroup {
    spec: ShapeSpec;
    /** Messages from spec normalisation (invalid params replaced by defaults, ...). */
    notes: string[];
    size: number;
    layout: PlanarLayout | null;
    /** Local-to-world affine frame (origin, +x, +y) kept in sync with group transforms. */
    private _frame;
    private _cfg;
    private _parts;
    private _partMobs;
    private _stage;
    private _solid;
    private _faceMobs;
    private _edgeMobs;
    private _vertDots;
    private _time;
    /** Solids: reveal progress 0..1 (1 = fully shown); scales every element's opacity. */
    private _ra;
    private _frameReady;
    constructor(rawSpec: unknown, config?: GeometryFigureConfig);
    applyToPoints(fn: (p: number[]) => number[]): this;
    /** Names of every addressable part. */
    partNames(): string[];
    /**
     * A part by name (see shapePartNames; aliases like "a" / "AC" / "squarec"
     * resolve). Returns undefined for an unknown part.
     */
    part(name: string): FigurePart | undefined;
    private _register;
    private _buildPlanar;
    private _sideLabelText;
    private _buildSolid;
    /** Solids: set the reveal progress (0 hidden .. 1 shown). Used by reveal(); pure in `a`. */
    setRevealProgress(a: number): this;
    /** Solids: set the time (seconds) driving the spin. Pure: same t, same frame. Planar shapes ignore it. */
    setTime(t: number): this;
    private _project;
    /**
     * Staged reveal: outline (and fill) first, then the marks, then the labels,
     * then (triangles) the squares one at a time. Solids fade in. Play it with
     * `scene.play(fig.reveal())`; the figure is introduced to the scene by it.
     */
    reveal(config?: {
        runTime?: number;
    }): GeometryReveal;
    /** A there-and-back flash of a part (restyles it in place; works on invisible placeholders too). */
    highlight(name: string, config?: {
        color?: string;
        runTime?: number;
    }): Animation;
}
/** Reveal animation of a GeometryFigure (a Succession that introduces the figure itself). */
export declare class GeometryReveal extends Succession {
    figure: GeometryFigure;
    constructor(figure: GeometryFigure, stages: Animation[], runTime?: number);
    /** The whole figure is in the scene from the start, so every stage hides its part from the start. */
    get _oneByOne(): boolean;
    getMobjectsToIntroduce(): any[];
    getMobjectsToRemove(): any[];
    _hashExtra(): string;
}
/** Flash a figure part: restyle (yellow, thicker, opaque) and restore. Does not suspend the figure's updaters. */
export declare class HighlightPart extends Animation {
    private mobs;
    private color;
    private saved;
    private kind;
    private scaleNow;
    constructor(figure: GeometryFigure, mobs: VMobject[], kind: string, config?: {
        color?: string;
        runTime?: number;
    });
    begin(): this;
    interpolateMobject(a: number): void;
    finish(): this;
    _hashExtra(): string;
}
//# sourceMappingURL=geometry_figure.d.ts.map