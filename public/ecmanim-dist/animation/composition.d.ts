import { Fingerprinter } from "../scene/fingerprint.ts";
import { Animation, Transform } from "./Animation.ts";
import type { AnimationConfig } from "./Animation.ts";
import type { Mobject } from "../mobject/Mobject.ts";
interface Timing {
    anim: any;
    start: number;
    end: number;
}
/** @internal The scene an animation was told it plays in. */
export declare const sceneOf: (anim: object) => any;
export declare class AnimationGroup extends Animation {
    animations: any[];
    groupRunTime: number | null;
    timings: Timing[];
    maxEnd: number;
    scaledTimings: Timing[];
    constructor(animations: any[], config?: AnimationConfig);
    _buildTimings(): void;
    /** @internal Called by the scene before `begin()`; `again` for a part that begins later than the rest. */
    _enterScene(scene: any, again?: boolean): void;
    begin(): this;
    /**
     * An animation that puts one mobject in the scene in the place of another
     * (hand_over.ts) ends when its time is over, and one that comes after
     * everything before it begins only then: the next one may go on with its
     * target. So does an animation of a mobject that came in this way. In a
     * `Succession` every animation does, as in Manim CE (#381).
     * For each animation: null when it runs from the start to the end of the
     * group, as it does in a group without a swap; false when it ends in its
     * turn; true when it begins in its turn too. Empty when all are null.
     */
    private _waits;
    /** @internal Whether each animation begins when the one before it is over: a `Succession` of two or more. */
    get _oneByOne(): boolean;
    interpolate(alpha: number): void;
    private _takeTurns;
    private _beginNow;
    /** @internal Everything as before `begin()`. */
    _rewind(): void;
    finish(): this;
    getMobjectsToIntroduce(): Mobject[];
    getMobjectsToRemove(): Mobject[];
    /** Partial-movie-cache content fingerprint: recurse into children so two
     *  same-shaped groups with different tween targets/closures hash apart
     *  (found by the D3 ports: grouped transitions silently replayed each
     *  other's cached clips). */
    _hashExtra(print?: Fingerprinter): string;
}
export declare class LaggedStart extends AnimationGroup {
    constructor(animations: any[], config?: AnimationConfig);
}
export declare class Succession extends AnimationGroup {
    constructor(animations: any[], config?: AnimationConfig);
    get _oneByOne(): boolean;
}
export declare class LaggedStartMap extends LaggedStart {
    constructor(animFactory: (m: any, index: number, total: number) => any, mobjects: any[], config?: AnimationConfig);
}
/** Options accepted by the callable `.animate(...)` form. */
export type AnimateOptions = AnimationConfig;
/** A function applied to the animated copy: `box.animate((b) => b.scale(2))`. */
export type AnimateFn<T = any> = (target: T) => unknown;
/**
 * The type of the `.animate` builder for a mobject of type `M`: every method
 * of `M`, returning the builder again so calls chain, plus the call form
 * (`animate({ runTime: 2 })`, `animate((m) => ...)`) and `build()`. A method
 * `M` does not have, or wrong arguments, is a type error:
 *
 * ```ts
 * const a = animateOf(circle);
 * a.shift([1, 0, 0]).scale(2);   // ok
 * a.shfit([1, 0, 0]);            // error: no such method
 * ```
 *
 * `mob.animate` itself stays typed `any` for now (methods a plugin adds at
 * run time are not known to this type); use {@link animateOf} to opt in.
 */
export type Animate<M> = {
    [K in keyof M as M[K] extends (...args: any[]) => any ? K : never]: M[K] extends (...args: infer A) => any ? (...args: A) => Animate<M> : never;
} & {
    /** Animation options (once, before any method), or a function applied to the animated copy. */
    (arg?: AnimateOptions | AnimateFn<M>): Animate<M>;
    /** The `Transform` this builder stands for; `Scene.play()` calls it for you. */
    build(): Transform;
};
/**
 * `mob.animate`, typed: the same builder object, as {@link Animate}`<M>`.
 * With `options` it is `mob.animate(options)`.
 */
export declare function animateOf<M extends {
    animate: any;
}>(mob: M, options?: AnimateOptions): Animate<M>;
export declare function makeAnimateBuilder(mob: any, config?: AnimationConfig): any;
export {};
//# sourceMappingURL=composition.d.ts.map