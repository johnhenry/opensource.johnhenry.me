/** Attach a re-derive hook to an animation (non-enumerable, so hashing and
 *  serialization that walk own properties don't see it). */
export declare function setRetargetAfterHold(anim: any, fn: () => void): void;
/**
 * Re-derive `anim`'s target (and every nested child's) from current mobject
 * state. `.animate` builders replay their recorded edits on a fresh copy;
 * animations with a hook run it; groups (`animations`) and wrappers
 * (`animation`, e.g. Repeat) are walked. Anything else is left as it is.
 */
export declare function retargetAfterHold(anim: any, seen?: Set<any>): void;
//# sourceMappingURL=retarget.d.ts.map