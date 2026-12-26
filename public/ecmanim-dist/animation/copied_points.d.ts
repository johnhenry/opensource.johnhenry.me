/**
 * The copied `points`, with the last one repeated up to `count`: the same outline. The
 * mobject keeps its number of points, which the other animation goes by.
 * Undefined when there is nothing to repeat.
 */
export declare function atLeast(points: number[][] | undefined, count: number): number[][] | undefined;
/**
 * Calls `each` for the mobject and its parts, with the copy of its points (at least
 * as many as it has now). A part that was added later has no copy and is left alone.
 */
export declare function forEachCopied(mobject: any, copies: number[][][], each: (m: any, points: number[][], i: number) => void): void;
//# sourceMappingURL=copied_points.d.ts.map