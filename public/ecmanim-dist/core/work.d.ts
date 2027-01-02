export interface WorkCounters {
    mobjectUpdates: number;
    mobjectsVisited: number;
    pointsComputed: number;
    bytesHashed: number;
    drawCalls: number;
    outlinesRead: number;
    mobjectsSearched: number;
    framesRasterized: number;
}
/** The live counters, or null when nothing is counting. Read it as `if (work) work.x += n`. */
export declare let work: WorkCounters | null;
/** Start counting from zero and return the live counters (replacing any already running). */
export declare function startWorkCount(): WorkCounters;
/** Stop counting and return the final counts (null if nothing was counting). */
export declare function stopWorkCount(): WorkCounters | null;
/** Count the work `fn` does. Counting is off again afterwards, also when `fn` throws. */
export declare function countWork(fn: () => unknown): Promise<WorkCounters>;
//# sourceMappingURL=work.d.ts.map