import type { Mobject } from "./Mobject.ts";
import type { Animation } from "../animation/Animation.ts";
/**
 * CE `always_shift(mobject, direction=RIGHT, rate=0.1)`: move the mobject along
 * `direction` (normalized) at `rate` scene units per second.
 */
export declare function alwaysShift<T extends Mobject>(mobject: T, direction?: number[], rate?: number | {
    rate: number;
}): T;
/**
 * CE `always_rotate(mobject, rate=20*DEGREES, **kwargs)`: rotate the mobject at
 * `rate` radians per second. `opts` is passed to `rotate()` (`axis`, `aboutPoint`).
 */
export declare function alwaysRotate<T extends Mobject>(mobject: T, rate?: number | {
    rate?: number;
    axis?: number[];
    aboutPoint?: number[];
}, opts?: {
    axis?: number[];
    aboutPoint?: number[];
}): T;
/** The names of `T`'s methods (properties whose value is a function). */
export type MethodName<T> = {
    [K in keyof T]-?: T[K] extends (...args: any[]) => any ? K : never;
}[keyof T] & string;
/** The argument list of method `K` of `T`. */
export type MethodArgs<T, K extends keyof T> = T[K] extends (...args: infer A extends unknown[]) => any ? A : never;
/** One zero-argument function per argument in the list `A`, as `fAlways` takes them. */
export type ArgGenerators<A extends unknown[]> = {
    [I in keyof A]: () => A[I];
};
/** One zero-argument function per argument of method `K` of `T`. */
export type MethodArgGenerators<T, K extends keyof T> = ArgGenerators<MethodArgs<T, K>>;
/**
 * CE `always(method, *args, **kwargs)`: call a method of the mobject with the
 * same arguments on every frame.
 *
 * CE reads the receiver off the bound method (`always(mob.next_to, other, UP)`);
 * JavaScript cannot, so the mobject and the method name are separate arguments:
 * `always(mob, "nextTo", other, UP)`. The name and the arguments are type-checked
 * against the method. Keyword arguments go in the method's own options object.
 *
 * The updater calls the method on the mobject it is run for, so it also works
 * on a copy that kept its updaters. As in CE, the method is not called at once:
 * it first runs on the next update.
 */
export declare function always<T extends Mobject, K extends MethodName<T>>(mobject: T, method: K, ...args: MethodArgs<T, K>): T;
/**
 * CE `f_always(method, *arg_generators, **kwargs)`: as {@link always}, but each
 * argument is a function called on every frame to produce the value, so the
 * call follows values that change: `fAlways(dot, "setX", () => tracker.getValue())`.
 */
export declare function fAlways<T extends Mobject, K extends MethodName<T>>(mobject: T, method: K, ...argGenerators: MethodArgGenerators<T, K>): T;
/**
 * What `mob.always` and `mob.fAlways` return (ManimGL's `_UpdaterBuilder`):
 * every method call on it adds an updater through `add` and gives it back.
 * @internal
 */
export declare function _updaterBuilder(mobject: Mobject, add: (mobject: any, method: any, ...args: any[]) => unknown): any;
/** Options of {@link turnAnimationIntoUpdater}. */
export interface AnimationUpdaterOptions {
    /** Start again at every end instead of stopping (CE `cycle`). Default false. */
    cycle?: boolean;
    /** Seconds to wait before the animation moves (CE `delay`). Default 0. */
    delay?: number;
}
/**
 * CE `turn_animation_into_updater(animation, cycle=False, delay=0)`: let the
 * animation run by itself, as an updater of its mobject, while the scene plays
 * other things or waits. Returns the mobject; add it to the scene yourself.
 *
 * ```ts
 * scene.add(turnAnimationIntoUpdater(new Write(words, { runTime: 0.9 })));
 * await scene.wait(0.5);
 * await scene.play(new FadeIn(logo));   // the writing goes on
 * ```
 *
 * The animation begins at once, so its mobject has the starting look from here
 * on. When it ends, the updater removes itself. Nothing is added to or taken
 * out of the scene: after a `FadeOut` the mobject is still there, transparent.
 *
 * Each frame shows the animation at the time of that frame, as `play()` does;
 * CE is one frame behind.
 */
export declare function turnAnimationIntoUpdater(animation: Animation, { cycle, delay }?: AnimationUpdaterOptions): Mobject;
/** CE `cycle_animation(animation)`: {@link turnAnimationIntoUpdater} that starts again at every end. */
export declare function cycleAnimation(animation: Animation, options?: Omit<AnimationUpdaterOptions, "cycle">): Mobject;
//# sourceMappingURL=updater_utils.d.ts.map