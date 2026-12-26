import type { Camera } from "../renderer/CanvasRenderer.ts";
import type { PickResult } from "./interactive.ts";
/** A rectangle in canvas pixels. */
export interface ScreenRect {
    x: number;
    y: number;
    width: number;
    height: number;
}
export interface SelectionOptions {
    /** The mobjects that can be selected, back to front (a list, or a function read on every use so it follows the scene). */
    mobjects: any[] | (() => any[]);
    camera: Camera;
    /** Called after every change of the selection. */
    onChange?: (selected: ReadonlyArray<any>) => void;
}
export interface SelectionHighlight {
    mobject: any;
    /** Index in the candidate list, or -1 when it is no longer there. */
    index: number;
    /** Screen-space bounding box, in canvas pixels. */
    rect: ScreenRect;
}
export interface CopyAsCodeOptions {
    /** "moveTo" (default): the new centre. "shift": the offset from where the mobject was when it was selected. */
    form?: "moveTo" | "shift";
    /** Also emit mobjects that have not moved since they were selected (default false). */
    includeUnmoved?: boolean;
}
export interface SelectionSession {
    /** The selected mobjects, in the order they were selected. */
    readonly selected: ReadonlyArray<any>;
    isSelected(mobject: any): boolean;
    /** Replace the selection (one mobject, several, or null for none). */
    select(mobjects: any | any[] | null): void;
    add(...mobjects: any[]): void;
    remove(...mobjects: any[]): void;
    toggle(mobject: any): void;
    clear(): void;
    selectAll(): void;
    /**
     * A click at a canvas pixel. Plain: select the topmost mobject there, or
     * clear the selection on empty space. With `toggle` (a shift-click): add
     * the mobject there, or remove it if it is selected; empty space changes
     * nothing. Returns what was hit.
     */
    clickAt(px: number, py: number, opts?: {
        toggle?: boolean;
    }): PickResult | null;
    /**
     * A selection rectangle between two canvas pixels (any two opposite
     * corners). Selects the mobjects whose screen box touches it ("touch", the
     * default, as ManimGL) or lies wholly inside it ("contain"). With `add`
     * they join the selection, otherwise they replace it. Returns them.
     */
    selectInRect(x0: number, y0: number, x1: number, y1: number, opts?: {
        add?: boolean;
        mode?: "touch" | "contain";
    }): any[];
    /** One screen rectangle per selected mobject, for a highlight overlay. */
    highlights(): SelectionHighlight[];
    /** The screen rectangle around the whole selection, or null when it is empty. */
    bounds(): ScreenRect | null;
    /** World-space centre each selected mobject had when it was selected (the "was" of copy-as-code). */
    originOf(mobject: any): number[] | null;
    /**
     * Statements that reproduce where the selected mobjects were moved to since
     * they were selected, one per mobject. A mobject whose `name` was set by
     * the scene (not the default class name), is a usable identifier and is not
     * shared with another candidate is addressed by that name. Any other gets
     * the placeholder `mob`, with its class and its index in the candidate list
     * in a comment, for the author to replace.
     */
    copyAsCode(opts?: CopyAsCodeOptions): string;
}
/** Screen-space bounding box of a mobject: its world box's corners through `camera.toPixel()`, as `pickAt()` tests it. Null when it has no box. */
export declare function screenRectOf(mobject: any, camera: Camera): ScreenRect | null;
/** Create a selection over `opts.mobjects`, seen through `opts.camera`. */
export declare function createSelection(opts: SelectionOptions): SelectionSession;
export interface SelectionOverlayStyle {
    /** Stroke of each selected mobject's box (default "#58C4DD"). */
    color?: string;
    lineWidth?: number;
    /** Pixels between a mobject's box and its highlight (default 4). */
    padding?: number;
    /** Dash pattern (default solid). */
    dash?: number[];
}
/**
 * Draw the selection's highlight boxes on a 2D context that shares the
 * canvas's pixel space (an overlay canvas, or the scene canvas after the
 * frame). Draws nothing for an empty selection. Returns the boxes drawn.
 */
export declare function renderSelectionOverlay(ctx: any, session: SelectionSession, style?: SelectionOverlayStyle): ScreenRect[];
//# sourceMappingURL=selection.d.ts.map