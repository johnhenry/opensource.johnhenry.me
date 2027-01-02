/**
 * True when arithmetic with `v` gives a finite number. A string such as "2"
 * and `null` always did (JavaScript converts them), so they still pass.
 */
export declare function isNumeric(v: unknown): boolean;
/** The error for a value that is not a number. `what` names it, e.g. "rotate(): the angle". */
export declare function notANumber(what: string, v: unknown): TypeError;
/** Throws a TypeError unless `v` is a number; returns it as it is. */
export declare function numberArg<T>(v: T, what: string): T;
/** Throws a RangeError unless `step` is above 0 and the ends of `range` are finite: else a loop over it never ends. */
export declare function rangeArg(what: string, range: readonly number[], step?: number): void;
/** Checks the options `keys` of `config` that are given (not null or absent). */
export declare function numberOptions(name: string, config: any, ...keys: string[]): void;
/**
 * Checks the numbers of a video that are given: `fps` above 0, and the size and `zeroPad` as whole numbers. ffmpeg would
 * end at once with a wrong one, and all that a render could say then is "write EPIPE" (#546).
 */
export declare function videoNumbers(given: {
    fps?: unknown;
    pixelWidth?: unknown;
    pixelHeight?: unknown;
    zeroPad?: unknown;
}): void;
/** An options object in the place of a number: `rotate({ angle: PI })`, as `rotate(angle=PI)` in Manim CE. */
export declare function isNamed<T>(v: T): v is Exclude<Extract<T, object>, readonly any[]>;
/**
 * The number given by name, or the value itself. `{ angle: PI }` with `key`
 * "angle" gives PI; an object without that key is returned as it is, for the
 * check that follows to refuse.
 */
export declare function byName<T>(v: T | Record<string, any>, key: string): T;
//# sourceMappingURL=number_arg.d.ts.map