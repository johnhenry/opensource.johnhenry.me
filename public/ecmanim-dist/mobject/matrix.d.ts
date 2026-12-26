import { VMobject, VGroup } from "./VMobject.ts";
import { Mobject, Group } from "./Mobject.ts";
import type { ColorLike } from "../core/types.ts";
/** Configuration for the Matrix family of mobjects. */
export interface MatrixConfig {
    v_buff?: number;
    h_buff?: number;
    bracket_h_buff?: number;
    bracket_v_buff?: number;
    left_bracket?: string;
    right_bracket?: string;
    add_background_rectangles_to_entries?: boolean;
    include_background_rectangle?: boolean;
    element_alignment_corner?: number[];
    element_to_mobject?: (element: any) => Mobject;
    element_to_mobject_config?: Record<string, any>;
    bracket_config?: Record<string, any>;
    vBuff?: number;
    hBuff?: number;
    bracketHBuff?: number;
    bracketVBuff?: number;
    leftBracket?: string;
    rightBracket?: string;
    elementAlignmentCorner?: number[];
    elementToMobject?: (element: any) => Mobject;
    elementToMobjectConfig?: Record<string, any>;
    [key: string]: any;
}
/**
 * CE `matrix_to_tex_string(matrix)`: the LaTeX source for a bracketed array,
 * e.g. `\\left[ \\begin{array}{cc}1 & 2 \\\\ 3 & 4\\end{array} \\right]` as a
 * JavaScript string literal. A flat list is a column.
 */
export declare function matrixToTexString(matrix: any[][] | any[]): string;
export declare class Matrix extends VGroup {
    mob_matrix: Mobject[][];
    elements: Mobject[];
    brackets: VGroup;
    v_buff: number;
    h_buff: number;
    bracket_h_buff: number;
    bracket_v_buff: number;
    left_bracket: VMobject;
    right_bracket: VMobject;
    element_alignment_corner: number[];
    constructor(rows: any[][], config?: MatrixConfig);
    private _entriesGroup;
    protected elementToMobject(element: any, config?: Record<string, any>): Mobject;
    addBrackets(leftStr?: string, rightStr?: string): this;
    getRows(): VGroup;
    getColumns(): VGroup;
    getEntries(): VGroup;
    getBrackets(): VGroup;
    getMobMatrix(): Mobject[][];
    /** Row `i` (0-based) as a VGroup of its entries: `getRows().submobjects[i]`. Throws when out of range. */
    getRow(i: number): VGroup;
    /** Column `j` (0-based) as a VGroup of its entries: `getColumns().submobjects[j]`. Throws when out of range. */
    getColumn(j: number): VGroup;
    /** CE `set_row_colors(*colors)`: colour row `i` with `colors[i]`; extra rows or colours are ignored. */
    setRowColors(...colors: any[]): this;
    setColumnColors(...colors: any[]): this;
    /**
     * CE `add_background_to_entries()`: put a `BackgroundRectangle` (black,
     * opacity 0.75 unless given) behind every entry, kept as the entry's
     * `backgroundRectangle`. For a vector entry (the default `MathTex`) it is
     * the entry's first submobject, as in CE; for an entry that draws itself
     * (the raster numbers of `DecimalMatrix` / `IntegerMatrix`, a shape) it is
     * added to the back of the matrix.
     */
    addBackgroundToEntries(color?: ColorLike, opacity?: number): this;
    /** Entries replaced by dots, in the order they were swapped (ManimGL `ellipses`). */
    ellipses?: Mobject[];
    /**
     * ManimGL `swap_entry_for_dots(entry, dots)`: `entry` becomes a copy of
     * `dots` at its own position. It leaves `getEntries()` and is listed by
     * {@link getEllipses}; it keeps its slot in the rows and columns.
     */
    swapEntryForDots(entry: Mobject, dots: Mobject): this;
    /**
     * ManimGL `swap_entries_for_ellipses(row_index, col_index)`: replace row
     * `rowIndex` with vertical dots and / or column `colIndex` with horizontal
     * dots (the entry where they cross becomes diagonal dots). Indices are
     * 0-based and may be negative to count from the end; `null` or an index out
     * of range leaves that direction alone. The dots are `heightRatio` of the
     * average row height tall and `widthRatio` of the average column width wide.
     */
    swapEntriesForEllipses(rowIndex?: number | null, colIndex?: number | null, { heightRatio, widthRatio }?: {
        heightRatio?: number;
        widthRatio?: number;
    }): this;
    /** ManimGL `get_ellipses()`: the entries replaced by dots. */
    getEllipses(): VGroup;
}
/**
 * ManimGL's `TexMatrix`: a matrix of TeX strings. `Matrix` already builds its
 * entries as `MathTex`, so this is the same class.
 */
export declare const TexMatrix: typeof Matrix;
export type TexMatrix = Matrix;
export declare class DecimalMatrix extends Matrix {
    protected elementToMobject(element: any, config?: Record<string, any>): Mobject;
}
export declare class IntegerMatrix extends Matrix {
    protected elementToMobject(element: any, config?: Record<string, any>): Mobject;
}
export declare class MobjectMatrix extends Matrix {
    protected elementToMobject(element: any): Mobject;
}
export declare function get_det_text(matrix: Matrix, determinant?: string | number, backgroundRectangle?: boolean, initialScaleFactor?: number): Group;
export declare function matrix_to_mobject(matrix: any[][], config?: MatrixConfig): Matrix;
//# sourceMappingURL=matrix.d.ts.map