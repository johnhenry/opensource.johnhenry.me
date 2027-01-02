// Checks for arguments that must be numbers. Without them a wrong value ends
// up as NaN points: the mobject is gone from the picture, with no error.
/**
 * True when arithmetic with `v` gives a finite number. A string such as "2"
 * and `null` always did (JavaScript converts them), so they still pass.
 */
export function isNumeric(v) {
    return typeof v === "number" ? v - v === 0 : v != null ? typeof v !== "symbol" && Number.isFinite(Number(v)) : v === null;
}
const shown = (v) => typeof v === "string" ? JSON.stringify(v) : Array.isArray(v) ? "an array" : typeof v === "function" ? "a function"
    : v !== null && typeof v === "object" ? `an object${Object.keys(v).length && Object.keys(v).length < 5 ? ` with ${Object.keys(v).join(", ")}` : ""}` : String(v);
/** The error for a value that is not a number. `what` names it, e.g. "rotate(): the angle". */
export function notANumber(what, v) {
    return new TypeError(`${what} must be a finite number, got ${shown(v)}.`);
}
/** Throws a TypeError unless `v` is a number; returns it as it is. */
export function numberArg(v, what) {
    if (!isNumeric(v))
        throw notANumber(what, v);
    return v;
}
/** Throws a RangeError unless `step` is above 0 and the ends of `range` are finite: else a loop over it never ends. */
export function rangeArg(what, range, step = range[2]) {
    if (!(step > 0) || !Number.isFinite(range[1] - range[0])) {
        // JSON would write null for NaN and Infinity.
        throw new RangeError(`${what} must be [min, max, step > 0], got [${[range[0], range[1], step].join(", ")}].`);
    }
}
/** Checks the options `keys` of `config` that are given (not null or absent). */
export function numberOptions(name, config, ...keys) {
    for (const k of keys) {
        const v = config?.[k];
        if (v != null && !isNumeric(v))
            throw notANumber(`${name}: ${k}`, v);
    }
}
/**
 * Checks the numbers of a video that are given: `fps` above 0, and the size and `zeroPad` as whole numbers. ffmpeg would
 * end at once with a wrong one, and all that a render could say then is "write EPIPE" (#546).
 */
export function videoNumbers(given) {
    const check = (key, allowed, ok) => {
        const v = given[key];
        if (v != null && !(isNumeric(v) && ok(Number(v))))
            throw new RangeError(`${key} must be ${allowed}, got ${shown(v)}`);
    };
    check("fps", "a number above 0", (n) => n > 0);
    for (const key of ["pixelWidth", "pixelHeight"])
        check(key, "a whole number of pixels from 1", (n) => Number.isInteger(n) && n > 0);
    check("zeroPad", "a whole number from 0 to 20", (n) => Number.isInteger(n) && n >= 0 && n <= 20);
}
/** An options object in the place of a number: `rotate({ angle: PI })`, as `rotate(angle=PI)` in Manim CE. */
export function isNamed(v) {
    return typeof v === "object" && v !== null && !Array.isArray(v) && !Array.isArray(v.submobjects);
}
/**
 * The number given by name, or the value itself. `{ angle: PI }` with `key`
 * "angle" gives PI; an object without that key is returned as it is, for the
 * check that follows to refuse.
 */
export function byName(v, key) {
    return (isNamed(v) && v[key] !== undefined ? v[key] : v);
}
//# sourceMappingURL=number_arg.js.map