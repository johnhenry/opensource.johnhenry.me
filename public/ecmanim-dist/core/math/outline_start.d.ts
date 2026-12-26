/** Whether an outline ends where it starts, but for rounding. */
export declare function isClosed(path: number[][]): boolean;
/** `path` with the straight line back to its start that a fill has anyway. */
export declare function closedUp(path: number[][]): number[][];
/**
 * By how many curves to turn the closed outline `b` so that its points are as
 * near as can be to those of `a`, which has as many, each measured from the
 * middle of its own outline. 0 when no other start is better.
 */
export declare function bestTurn(a: number[][], b: number[][]): number;
/** The closed outline `path`, starting `turn` curves further on. */
export declare function turned(path: number[][], turn: number): number[][];
//# sourceMappingURL=outline_start.d.ts.map