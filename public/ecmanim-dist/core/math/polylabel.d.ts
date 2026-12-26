/**
 * The point inside the polygon given by `rings` (outlines and holes, even-odd,
 * z ignored) that is furthest from every ring, to within `precision`, and its
 * distance from the nearest one.
 */
export declare function polylabel(rings: number[][][], precision?: number): {
    point: number[];
    distance: number;
};
//# sourceMappingURL=polylabel.d.ts.map