/**
 * `value` as the value of an ffmpeg filter option, read back exactly as given.
 * ffmpeg unescapes it twice: once as a part of the filter graph and once as an
 * option of the filter.
 */
export declare function filterValue(value: string): string;
/** `value` as a finite number; throws an Error naming `what` for anything else. */
export declare function filterNumber(what: string, value: unknown): number;
//# sourceMappingURL=ffmpeg_args.d.ts.map