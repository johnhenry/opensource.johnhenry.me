import { VGroup } from "./VMobject.ts";
import { Mobject } from "./Mobject.ts";
import { Polygon } from "./geometry.ts";
import type { Animation, AnimationConfig } from "../animation/Animation.ts";
import { AnimationGroup } from "../animation/composition.ts";
import type { ColorLike } from "../core/types.ts";
/** Configuration for the Table family of mobjects. */
export interface TableConfig {
    row_labels?: any[];
    col_labels?: any[];
    top_left_entry?: any;
    v_buff?: number;
    h_buff?: number;
    include_outer_lines?: boolean;
    add_background_rectangles_to_entries?: boolean;
    include_background_rectangle?: boolean;
    line_config?: Record<string, any>;
    element_to_mobject?: (element: any) => Mobject;
    element_to_mobject_config?: Record<string, any>;
    arrange_in_grid_config?: Record<string, any>;
    rowLabels?: any[];
    colLabels?: any[];
    topLeftEntry?: any;
    vBuff?: number;
    hBuff?: number;
    includeOuterLines?: boolean;
    lineConfig?: Record<string, any>;
    elementToMobject?: (element: any) => Mobject;
    elementToMobjectConfig?: Record<string, any>;
    [key: string]: any;
}
/** An animation class (`Create`) or a function `(mobject, config) => animation`. */
export type TableAnimationFactory = (new (mobject: any, config?: any) => Animation) | ((mobject: any, config?: any) => Animation);
/** Options for {@link Table.create}. Keys not listed here are passed to every animation as its config (`runTime`, `rateFunc`, ...). */
export interface TableCreateOptions extends AnimationConfig {
    /** Lag ratio between the steps. Default 1: one after another. */
    lagRatio?: number;
    /** Animation for the grid lines. Default `Create`. */
    lineAnimation?: TableAnimationFactory;
    /** Animation for the row / column labels and the top-left entry. Default `Write`. */
    labelAnimation?: TableAnimationFactory;
    /** Animation for the body entries. Default `Create`. */
    elementAnimation?: TableAnimationFactory;
    /** Animation for anything else in the table: highlighted cells, entry backgrounds. Default `FadeIn`. */
    entryAnimation?: TableAnimationFactory;
    /** Set this z-index on the body entries first (CE's `create()` always sets 2). Default: leave it. */
    elementZIndex?: number;
}
/**
 * The animation {@link Table.create} returns: an AnimationGroup over parts of
 * the table that introduces the table itself, so the scene ends up holding the
 * table (once) and not the temporary groups the steps animate.
 */
export declare class TableCreation extends AnimationGroup {
    table: Table;
    options: TableCreateOptions;
    constructor(table: Table, animations: Animation[], options: TableCreateOptions);
    getMobjectsToIntroduce(): Mobject[];
    getMobjectsToRemove(): Mobject[];
    _copyWith(memo: Map<any, any>): this;
}
export declare class Table extends VGroup {
    mob_table: Mobject[][];
    elements: Mobject[];
    row_labels: Mobject[] | null;
    col_labels: Mobject[] | null;
    top_left_entry: Mobject | null;
    v_buff: number;
    h_buff: number;
    include_outer_lines: boolean;
    line_config: Record<string, any>;
    horizontal_lines: VGroup;
    vertical_lines: VGroup;
    private _entriesGroup;
    private _nRows;
    private _nCols;
    constructor(table: any[][], config?: TableConfig);
    protected elementToMobject(element: any, config?: Record<string, any>): Mobject;
    addGridLines(): this;
    getRows(): VGroup;
    getColumns(): VGroup;
    getEntries(): VGroup;
    /** CE `set_row_colors(*colors)`: colour row `i` (labels included) with `colors[i]`; extras are ignored. */
    setRowColors(...colors: any[]): this;
    /** CE `set_column_colors(*colors)`: colour column `j` (labels included) with `colors[j]`; extras are ignored. */
    setColumnColors(...colors: any[]): this;
    /** CE `get_labels()`: the top-left entry (if one was given), then the column labels, then the row labels. */
    getLabels(): VGroup;
    /**
     * CE `get_entries_without_labels(pos=None)`: the body entries in row-major
     * order, without row labels, column labels or the top-left entry. With
     * `pos = [row, col]` (1-based, counted within the body) it returns that entry.
     */
    getEntriesWithoutLabels(): VGroup;
    getEntriesWithoutLabels(pos: [number, number]): Mobject;
    getHorizontalLines(): VGroup;
    getVerticalLines(): VGroup;
    getCellByIndices(pos: [number, number]): Mobject;
    getRowLabels(): VGroup;
    getColLabels(): VGroup;
    getCell(pos: [number, number], buff?: number): Polygon;
    /**
     * CE `get_highlighted_cell(pos, color)`: the filled highlight polygon for a
     * cell (1-indexed, labels counted), not added to the table. It is what
     * {@link addHighlightedCell} adds.
     */
    getHighlightedCell(pos: [number, number], color?: any, opacity?: number): Polygon;
    addHighlightedCell(pos: [number, number], color?: any, opacity?: number): Polygon;
    /**
     * CE `add_background_to_entries(color=BLACK)`: put a `BackgroundRectangle`
     * (opacity 0.75) behind every entry, labels included. Each is kept as the
     * entry's `backgroundRectangle`. For a vector entry (the default `MathTex`
     * of a `MathTable`, vector `Text`) the rectangle is the entry's first
     * submobject, as in CE; for an entry that draws itself (raster text, a
     * shape) it is added to the back of the table.
     */
    addBackgroundToEntries(color?: ColorLike, opacity?: number): this;
    /**
     * As `VGroup.scale`. `h_buff` and `v_buff` are scaled too, as in CE, so
     * {@link getCell} and the highlights still match the grid. With
     * `scaleStroke: true` the grid lines' stroke widths are scaled by the same
     * factor (CE `Table.scale(scale_stroke=True)`).
     */
    scale(factor: number | {
        scaleFactor: number;
        aboutPoint?: number[];
        scaleStroke?: boolean;
    }, opts?: {
        aboutPoint?: number[];
        scaleStroke?: boolean;
    }): this;
    /** As `VGroup.interpolate`, and the cell padding goes with the grid, so {@link getCell} also fits after an animated scale. */
    interpolate(start: any, target: any, alpha: number): this;
    /**
     * CE `Table.create()`: an animation that builds the table up: the grid
     * lines are drawn (`Create`), then the body entries (`Create`), then the
     * labels (`Write`), then anything else in the table such as highlighted
     * cells or entry backgrounds (`FadeIn`). `await scene.play(table.create())`.
     *
     * The table itself is what gets added to the scene, so it does not matter
     * whether it was added before, and `scene.remove(table)` removes all of it.
     * Other options (`runTime`, `rateFunc`, ...) go to every step. CE also sets
     * z-index 2 on the body entries; here that happens only with
     * `elementZIndex`.
     */
    create(options?: TableCreateOptions): TableCreation;
}
export declare class MathTable extends Table {
    protected elementToMobject(element: any, config?: Record<string, any>): Mobject;
}
export declare class IntegerTable extends Table {
    protected elementToMobject(element: any, config?: Record<string, any>): Mobject;
}
export declare class DecimalTable extends Table {
    protected elementToMobject(element: any, config?: Record<string, any>): Mobject;
}
export declare class MobjectTable extends Table {
    protected elementToMobject(element: any): Mobject;
}
//# sourceMappingURL=table.d.ts.map