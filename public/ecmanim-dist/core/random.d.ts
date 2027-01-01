/** The seed as a number, or null when none is set. Throws for something else. */
export declare function checkSeed(seed: unknown, what?: string): number | null;
/** @internal Start the sequence of the scene run that is going on. */
export declare function startRandom(seed: number | null): void;
/** @internal A scene, or a file with scenes, is made: its fields and its constructor draw from the start too, unless it is made inside a run. */
export declare function startRandomOfFields(seed: number | null): void;
/**
 * A random number from 0 up to 1, that follows the seed: the option `seed` of
 * the `Scene`, else the config key `seed`. Each run of `construct()` starts the
 * sequence again, so a scene that is built twice, or in several workers, draws
 * the same. Without a seed it is `Math.random()`.
 */
export declare function random(): number;
//# sourceMappingURL=random.d.ts.map