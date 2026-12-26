interface Hook {
    run: () => void;
    /** CE fixes it when the animation is written, so only a hold derives it again. */
    written?: boolean;
    /** What `run` works with and the target as written does not show, such as the function; for the cache key. */
    key?: unknown[];
}
/** Attach a re-derive hook to an animation (non-enumerable, so hashing and
 *  serialization that walk own properties don't see it). */
export declare function setRetargetAfterHold(anim: any, run: () => void, more?: Omit<Hook, "run">): void;
/** The turn of `anim` in a Succession has come: derive its target from its mobject as it is now, as CE does in `begin()`. */
export declare function retargetInTurn(anim: any): void;
/** For the cache key of a Succession: what {@link retargetInTurn} works with. */
export declare function retargetKeys(anim: any): unknown[];
/**
 * Re-derive `anim`'s target (and every nested child's) from current mobject
 * state. `.animate` builders replay their recorded edits on a fresh copy;
 * animations with a hook run it; groups (`animations`) and wrappers
 * (Repeat, ChangeSpeed, TransformAnimations) are walked. Anything else is left as it is.
 */
export declare function retargetAfterHold(anim: any, seen?: Set<any>): void;
export {};
//# sourceMappingURL=retarget.d.ts.map