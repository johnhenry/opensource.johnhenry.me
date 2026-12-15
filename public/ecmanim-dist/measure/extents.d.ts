type P = number[];
/** Running min/max over xy. */
export declare class Extents {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    get empty(): boolean;
    add(x: number, y: number): void;
    merge(o: Extents): void;
}
/**
 * Add the exact extents of the cubic segments of one subpath (points laid out
 * anchor, handle, handle, anchor, handle, handle, anchor, ...). A trailing
 * incomplete segment (or a one-point path) contributes its raw points.
 */
export declare function addSubpathExtents(sp: P[], ex: Extents): void;
export {};
//# sourceMappingURL=extents.d.ts.map