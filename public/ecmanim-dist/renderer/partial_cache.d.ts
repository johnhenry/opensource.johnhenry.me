/**
 * Resolve a `max_files_cached` value: `undefined`, `null`, `-1` (Manim CE's
 * spelling) and `Infinity` mean no limit and return `null`; a non-negative
 * integer is the limit. Anything else throws.
 */
export declare function resolveMaxFilesCached(value: unknown): number | null;
/**
 * The partial files in `cacheDir`, least recently used first: only files with a name
 * that a render gives them, not the files being written. None when it does not exist.
 */
export declare function partialFiles(cacheDir: string): Array<{
    path: string;
    mtime: number;
    size: number;
}>;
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
 * than `maxFiles`. Files being written and files with any other name than a
 * render gives its partials are left alone. A missing directory is not an error.
 */
export declare function prunePartialCache(cacheDir: string, maxFiles: number, keep?: Iterable<string>): PrunePartialCacheResult;
/** The version of ecmanim, or undefined when its package.json is not beside it (in a script made by a bundler). */
export declare function packageVersion(): string | undefined;
/**
 * Where a render keeps its partial files. A cached segment is named by its key,
 * shared by every output in the directory. A segment that is drawn every time,
 * and the frames drawn outside any segment, are named by the output as well.
 * With `everySegment` no two segments of a render share a file, whatever their keys.
 * `PARTIAL_RE` above has to match every name made here.
 */
export declare function partialNames(cacheDir: string, config: string, ext: string, outPath: string, everySegment?: boolean): {
    segment: (rec: {
        index: number;
        hash: string;
        uncached?: boolean;
    }) => string;
    loose: (index: number) => string;
    /**
     * The files that make up the output, in order; `hasLoose` leaves out ones of an earlier render.
     * A segment that has frames must have its file: without it the video would be shorter (#483).
     * A file of loose frames can be missing only when nobody said that there is one.
     */
    inOrder(records: Array<{
        index: number;
        hash: string;
        startFrame: number;
        endFrame: number;
        uncached?: boolean;
    }>, hasLoose?: (index: number) => boolean): string[];
};
//# sourceMappingURL=partial_cache.d.ts.map