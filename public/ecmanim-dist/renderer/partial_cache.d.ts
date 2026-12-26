/**
 * Resolve a `max_files_cached` value: `undefined`, `null`, `-1` (Manim CE's
 * spelling) and `Infinity` mean no limit and return `null`; a non-negative
 * integer is the limit. Anything else throws.
 */
export declare function resolveMaxFilesCached(value: unknown): number | null;
export interface PrunePartialCacheResult {
    /** Partial files found before pruning. */
    total: number;
    /** Paths deleted, least recently used first. */
    removed: string[];
}
/**
 * Mark `keep` as used now, then delete the least recently used partial files
 * in `cacheDir` until at most `maxFiles` remain. Files in `keep` (the current
 * render's concat list) are never deleted, even when there are more of them
 * than `maxFiles`. Files being written and anything that is not a partial
 * movie are left alone. A missing directory is not an error.
 */
export declare function prunePartialCache(cacheDir: string, maxFiles: number, keep?: Iterable<string>): PrunePartialCacheResult;
/** The version of ecmanim, or undefined when its package.json is not beside it (in a script made by a bundler). */
export declare function packageVersion(): string | undefined;
/**
 * Where a render keeps its partial files. A cached segment is named by its key,
 * shared by every output in the directory. A segment that is drawn every time,
 * and the frames drawn outside any segment, are named by the output as well.
 * With `everySegment` no two segments of a render share a file, whatever their keys.
 */
export declare function partialNames(cacheDir: string, config: string, ext: string, outPath: string, everySegment?: boolean): {
    segment: (rec: {
        index: number;
        hash: string;
        uncached?: boolean;
    }) => string;
    loose: (index: number) => string;
    /** The files that make up the output, in order; `hasLoose` leaves out ones of an earlier render. */
    inOrder(records: Array<{
        index: number;
        hash: string;
        uncached?: boolean;
    }>, hasLoose?: (index: number) => boolean): string[];
};
//# sourceMappingURL=partial_cache.d.ts.map