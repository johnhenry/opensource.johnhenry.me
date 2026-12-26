/**
 * One subpath with its corners rounded. A corner is an anchor between two
 * straight segments; curved segments are kept as they are. `radii` is repeated
 * as needed. On a closed path the vertices take radii in CE's order: the first
 * entry goes to the second vertex and the last one round to the first vertex.
 * On an open path the first entry goes to the first interior anchor.
 */
export declare function roundedSubpath(sp: number[][], radii: number[]): number[][];
//# sourceMappingURL=round_corners.d.ts.map