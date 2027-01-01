// Matrix mobjects: a grid of element mobjects wrapped in a pair of tall square
// brackets. Ported from ManimCommunity's manim/mobject/matrix.py. Elements are
// laid out in a grid via arrangeInGrid, then bracket VMobjects are built as
// square-bracket outlines sized to the grid's height.
import { VMobject, VGroup } from "./VMobject.js";
import { Mobject, Group } from "./Mobject.js";
import { MathTex } from "./mathtex.js";
import { DecimalNumber, Integer } from "./value_tracker.js";
import * as V from "../core/math/vector.js";
import { _addEntryBackground } from "./entry_background.js";
/**
 * CE `matrix_to_tex_string(matrix)`: the LaTeX source for a bracketed array,
 * e.g. `\\left[ \\begin{array}{cc}1 & 2 \\\\ 3 & 4\\end{array} \\right]` as a
 * JavaScript string literal. A flat list is a column.
 */
export function matrixToTexString(matrix) {
    const rows = matrix.map((row) => (Array.isArray(row) ? row : [row]));
    const nCols = rows.length ? rows[0].length : 0;
    const prefix = `\\left[ \\begin{array}{${"c".repeat(nCols)}}`;
    const suffix = "\\end{array} \\right]";
    return prefix + rows.map((row) => row.map(String).join(" & ")).join(" \\\\ ") + suffix;
}
const DEFAULT_V_BUFF = 0.8;
const DEFAULT_H_BUFF = 1.3;
const DEFAULT_BRACKET_H_BUFF = 0.25;
const DEFAULT_BRACKET_V_BUFF = 0.25;
// Convert a plain string / number into a MathTex mobject. Anything already a
// Mobject is returned unchanged (used by MobjectMatrix).
function defaultElementToMobject(element, config = {}) {
    if (element instanceof Mobject)
        return element;
    return new MathTex(String(element), config);
}
export class Matrix extends VGroup {
    mob_matrix;
    elements;
    brackets; // built during construction
    v_buff;
    h_buff;
    bracket_h_buff;
    bracket_v_buff;
    left_bracket;
    right_bracket;
    element_alignment_corner;
    constructor(rows, config = {}) {
        super();
        this.v_buff = config.v_buff ?? config.vBuff ?? DEFAULT_V_BUFF;
        this.h_buff = config.h_buff ?? config.hBuff ?? DEFAULT_H_BUFF;
        this.bracket_h_buff = config.bracket_h_buff ?? config.bracketHBuff ?? DEFAULT_BRACKET_H_BUFF;
        this.bracket_v_buff = config.bracket_v_buff ?? config.bracketVBuff ?? DEFAULT_BRACKET_V_BUFF;
        this.element_alignment_corner = config.element_alignment_corner ?? config.elementAlignmentCorner ?? V.DR;
        const toMob = config.element_to_mobject ?? config.elementToMobject ?? this.elementToMobject.bind(this);
        const elemConfig = config.element_to_mobject_config ?? config.elementToMobjectConfig ?? {};
        // Build the 2D matrix of element mobjects.
        const nRows = rows.length;
        const nCols = nRows > 0 ? rows[0].length : 0;
        this.mob_matrix = [];
        this.elements = [];
        for (let i = 0; i < nRows; i++) {
            const rowMobs = [];
            for (let j = 0; j < nCols; j++) {
                const mob = toMob(rows[i][j], elemConfig);
                rowMobs.push(mob);
                this.elements.push(mob);
            }
            this.mob_matrix.push(rowMobs);
        }
        // Group all elements and arrange them into a grid.
        const elementsGroup = new VGroup(...this.elements);
        if (this.elements.length > 0) {
            elementsGroup.arrangeInGrid({
                rows: nRows,
                cols: nCols,
                buff: [this.h_buff, this.v_buff],
                uniformCells: true,
            });
        }
        this.add(elementsGroup);
        this._entriesGroup = elementsGroup;
        // Build and add the brackets.
        this.addBrackets(config.left_bracket ?? config.leftBracket ?? "[", config.right_bracket ?? config.rightBracket ?? "]");
        this.center();
    }
    _entriesGroup;
    // Subclasses override this to choose the element mobject type.
    elementToMobject(element, config = {}) {
        return defaultElementToMobject(element, config);
    }
    // Build tall square brackets flanking the entries. Each bracket is a VMobject
    // whose outline is a square-bracket shape ( "[" style: three straight edges ).
    addBrackets(leftStr = "[", rightStr = "]") {
        const bbox = this._entriesGroup.getBoundingBox();
        const height = bbox.max[1] - bbox.min[1] + 2 * this.bracket_v_buff;
        const width = Math.max(0.2, height * 0.15);
        const half = height / 2;
        // Left bracket "[": top -> left -> bottom (open to the right).
        const left = new VMobject({ strokeWidth: 0, fillOpacity: 1 });
        left.setPointsAsCorners([
            [width, half, 0],
            [0, half, 0],
            [0, -half, 0],
            [width, -half, 0],
        ]);
        // Right bracket "]": mirror of the left (open to the left).
        const right = new VMobject({ strokeWidth: 0, fillOpacity: 1 });
        right.setPointsAsCorners([
            [-width, half, 0],
            [0, half, 0],
            [0, -half, 0],
            [-width, -half, 0],
        ]);
        // Give the brackets a visible stroke so they draw like manim's LaTeX brackets.
        for (const b of [left, right]) {
            b.setStroke("#FFFFFF", 4, 1);
            b.setFill("#FFFFFF", 0);
        }
        // Position the brackets just outside the entries.
        const cy = (bbox.max[1] + bbox.min[1]) / 2;
        left.moveTo([bbox.min[0] - this.bracket_h_buff - width / 2, cy, 0]);
        right.moveTo([bbox.max[0] + this.bracket_h_buff + width / 2, cy, 0]);
        this.left_bracket = left;
        this.right_bracket = right;
        this.brackets = new VGroup(left, right);
        this.add(this.brackets);
        return this;
    }
    // --- accessors ----------------------------------------------------------
    // Rows as a VGroup of VGroups (one per matrix row).
    getRows() {
        const rows = new VGroup();
        for (const rowMobs of this.mob_matrix) {
            rows.add(new VGroup(...rowMobs));
        }
        return rows;
    }
    // Columns as a VGroup of VGroups (one per matrix column).
    getColumns() {
        const cols = new VGroup();
        const nCols = this.mob_matrix.length > 0 ? this.mob_matrix[0].length : 0;
        for (let j = 0; j < nCols; j++) {
            const colMobs = [];
            for (let i = 0; i < this.mob_matrix.length; i++)
                colMobs.push(this.mob_matrix[i][j]);
            cols.add(new VGroup(...colMobs));
        }
        return cols;
    }
    // Flat VGroup of every entry mobject (row-major order).
    getEntries() {
        return new VGroup(...this.elements);
    }
    getBrackets() {
        return this.brackets;
    }
    getMobMatrix() {
        return this.mob_matrix;
    }
    /** Row `i` (0-based) as a VGroup of its entries: `getRows().submobjects[i]`. Throws when out of range. */
    getRow(i) {
        const row = this.mob_matrix[i];
        if (!row)
            throw new RangeError(`Matrix.getRow(${i}): the matrix has ${this.mob_matrix.length} row(s)`);
        return new VGroup(...row);
    }
    /** Column `j` (0-based) as a VGroup of its entries: `getColumns().submobjects[j]`. Throws when out of range. */
    getColumn(j) {
        const nCols = this.mob_matrix.length > 0 ? this.mob_matrix[0].length : 0;
        if (!Number.isInteger(j) || j < 0 || j >= nCols)
            throw new RangeError(`Matrix.getColumn(${j}): the matrix has ${nCols} column(s)`);
        return new VGroup(...this.mob_matrix.map((row) => row[j]));
    }
    /** CE `set_row_colors(*colors)`: colour row `i` with `colors[i]`; extra rows or colours are ignored. */
    setRowColors(...colors) {
        for (let i = 0; i < this.mob_matrix.length && i < colors.length; i++) {
            for (const mob of this.mob_matrix[i])
                mob.setColor(colors[i]);
        }
        return this;
    }
    // Set the color of every entry (not the brackets).
    setColumnColors(...colors) {
        const cols = this.getColumns();
        for (let j = 0; j < cols.submobjects.length && j < colors.length; j++) {
            cols.submobjects[j].setColor(colors[j]);
        }
        return this;
    }
    /**
     * CE `add_background_to_entries()`: put a `BackgroundRectangle` (black,
     * opacity 0.75 unless given) behind every entry, kept as the entry's
     * `backgroundRectangle`. For a vector entry (the default `MathTex`) it is
     * the entry's first submobject, as in CE; for an entry that draws itself
     * (the raster numbers of `DecimalMatrix` / `IntegerMatrix`, a shape) it is
     * added to the back of the matrix.
     */
    addBackgroundToEntries(color = "#000000", opacity = 0.75) {
        for (const entry of [...this.mob_matrix.flat()].reverse())
            _addEntryBackground(this, entry, { color, fillOpacity: opacity });
        return this;
    }
    /**
     * ManimGL `swap_entry_for_dots(entry, dots)`: `entry` becomes a copy of
     * `dots` at its own position. It leaves `getEntries()` and is listed by
     * {@link getEllipses}; it keeps its slot in the rows and columns.
     */
    swapEntryForDots(entry, dots) {
        dots.moveTo(entry.getCenter());
        entry.become(dots);
        this.elements = this.elements.filter((m) => m !== entry);
        const list = this.ellipses ?? (this.ellipses = []);
        if (!list.includes(entry))
            list.push(entry);
        return this;
    }
    /**
     * ManimGL `swap_entries_for_ellipses(row_index, col_index)`: replace row
     * `rowIndex` with vertical dots and / or column `colIndex` with horizontal
     * dots (the entry where they cross becomes diagonal dots). Indices are
     * 0-based and may be negative to count from the end; `null` or an index out
     * of range leaves that direction alone. The dots are `heightRatio` of the
     * average row height tall and `widthRatio` of the average column width wide.
     */
    swapEntriesForEllipses(rowIndex, colIndex, { heightRatio = 0.65, widthRatio = 0.4 } = {}) {
        const nRows = this.mob_matrix.length;
        const nCols = nRows > 0 ? this.mob_matrix[0].length : 0;
        if (nRows === 0 || nCols === 0)
            return this;
        const vdotsHeight = heightRatio * (this.getRows().getHeight() / nRows);
        const hdotsWidth = widthRatio * (this.getColumns().getWidth() / nCols);
        const inRange = (i, n) => i != null && Number.isInteger(i) && -n <= i && i < n;
        const useVdots = inRange(rowIndex, nRows);
        const useHdots = inRange(colIndex, nCols);
        const r = useVdots ? (rowIndex + nRows) % nRows : -1;
        const c = useHdots ? (colIndex + nCols) % nCols : -1;
        if (useVdots) {
            for (let j = 0; j < nCols; j++) {
                const dots = new MathTex("\\vdots");
                dots.setHeight(vdotsHeight);
                this.swapEntryForDots(this.mob_matrix[r][j], dots);
            }
        }
        if (useHdots) {
            for (let i = 0; i < nRows; i++) {
                const dots = new MathTex("\\cdots");
                dots.setWidth(hdotsWidth);
                this.swapEntryForDots(this.mob_matrix[i][c], dots);
            }
        }
        if (useVdots && useHdots)
            this.mob_matrix[r][c].rotate(-Math.PI / 4);
        return this;
    }
    /** ManimGL `get_ellipses()`: the entries replaced by dots. */
    getEllipses() {
        return new VGroup(...(this.ellipses ?? []));
    }
}
/**
 * ManimGL's `TexMatrix`: a matrix of TeX strings. `Matrix` already builds its
 * entries as `MathTex`, so this is the same class.
 */
export const TexMatrix = Matrix;
// Elements coerced to DecimalNumber mobjects.
export class DecimalMatrix extends Matrix {
    elementToMobject(element, config = {}) {
        if (element instanceof Mobject)
            return element;
        return new DecimalNumber(Number(element), config);
    }
}
// Elements coerced to Integer mobjects.
export class IntegerMatrix extends Matrix {
    elementToMobject(element, config = {}) {
        if (element instanceof Mobject)
            return element;
        return new Integer(Number(element), config);
    }
}
// Elements are assumed to already be mobjects.
export class MobjectMatrix extends Matrix {
    elementToMobject(element) {
        if (element instanceof Mobject)
            return element;
        throw new Error("MobjectMatrix expects each element to already be a Mobject.");
    }
}
// A determinant label |A| built from vertical bars around a Matrix. Returns a
// Group of the two bars; typically added alongside the matrix.
export function get_det_text(matrix, determinant, backgroundRectangle = false, initialScaleFactor = 0.7) {
    void backgroundRectangle;
    const bbox = matrix.getBoundingBox();
    const height = bbox.max[1] - bbox.min[1];
    const parenScale = (height / 2) * initialScaleFactor;
    const leftBar = new MathTex("|", { fontSize: parenScale });
    const rightBar = new MathTex("|", { fontSize: parenScale });
    leftBar.nextTo(matrix, V.LEFT, 0.1);
    rightBar.nextTo(matrix, V.RIGHT, 0.1);
    const group = new Group(leftBar, rightBar);
    if (determinant !== undefined) {
        const eq = new MathTex("=" + String(determinant), { fontSize: parenScale });
        eq.nextTo(matrix, V.RIGHT, 0.3);
        group.add(eq);
    }
    return group;
}
// Convenience wrapper: build a Matrix from a 2D array.
export function matrix_to_mobject(matrix, config = {}) {
    return new Matrix(matrix, config);
}
//# sourceMappingURL=matrix.js.map