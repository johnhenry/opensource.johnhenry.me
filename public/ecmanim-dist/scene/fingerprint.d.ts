/** FNV-1a 32-bit hash, returned as an 8-char hex string. Deterministic + fast.
 *  Exported so callers outside Scene (e.g. node.ts's render-config cache-key
 *  fingerprint) can reuse the same algorithm instead of duplicating it. */
export declare function fnv1a(str: string): string;
/** Every coordinate of a point list, to 1e-4 units, without building its text. */
export declare function pointsFingerprint(points: ArrayLike<ArrayLike<number>>): string;
/** A function of [0, 1] as cache-key text: its values, as two closures of one
 *  factory (`(k) => (t) => t ** k`) have the same source. The second half of
 *  the samples is off the 1/32 grid, on which `steps(32)` and `steps(64)` agree. */
export declare function functionFingerprint(fn: (t: number) => number): string;
/** @internal Name the library's own classes; from then on an animation, scene or mobject hook of another class makes a segment opaque. */
export declare function registerKnownClasses(exports: Record<string, unknown>): void;
/** The source of the user's classes and functions that `v` is made of (a rate function is read by its values), "" when it is all the library's: an edit of a method is another key. */
export declare function foreignSource(v: any): string;
/** The class of the user's that defines `method` for `v`, or undefined when the library does. */
export declare function foreignOwner(v: any, method: string): string | undefined;
/** @internal */
export declare function registerReaders(readers: {
    pixels: (image: any) => string;
    font: (family: string) => string;
}): void;
/**
 * Turns mobjects, animations and option values into cache-key text. One
 * instance serves one key: an object met twice (a target that is also on
 * screen) is read once.
 */
export declare class Fingerprinter {
    private seen;
    /** Characters and coordinates read from mobjects, for the work counters. */
    read: number;
    /** Why the segment cannot have a key that is sure to be right; undefined when it has one. */
    opaque: string | undefined;
    private frozen;
    /** `frozen`: a hold in which only the `after-placement` updaters run. */
    constructor({ frozen }?: {
        frozen?: boolean;
    });
    /** "" when the library is as it was loaded; a patched method can change any frame. */
    library(): string;
    private ofCopy;
    /** Note that `what` cannot be read. */
    cannotRead(what: string): string;
    private once;
    /** A mobject with its whole family. */
    mobject(m: any): string;
    private updaters;
    /** A camera: every field that places the view, and its frame mobject. Its effects are not here (`effectsFingerprint()`). */
    camera(c: any, fitted?: boolean): string;
    /**
     * An animation: class, timing, rate function, its mobject, and what its own
     * fields hold: targets, angles, points, child animations. The state it saved
     * in begin() is one of them, so what a fade fades to is here although the
     * mobject itself is transparent by now.
     */
    animation(a: any): string;
    /** An option or a field of an animation. */
    value(v: any, key?: string, depth?: number): string;
    private instance;
    private easing;
    private described;
    private func;
}
//# sourceMappingURL=fingerprint.d.ts.map