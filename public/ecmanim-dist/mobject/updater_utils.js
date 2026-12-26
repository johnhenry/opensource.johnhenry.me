// Updater helpers from manim's animation/updaters/mobject_update_utils.py.
// Each attaches an updater to the mobject and returns the mobject.
// alwaysShift / alwaysRotate integrate dt, so their result depends on the
// frames played so far (as any dt updater does), not on the scene time alone.
// always / fAlways call a method with absolute arguments each frame.
// turnAnimationIntoUpdater / cycleAnimation add up dt too, but set the state
// from the total, so frames of any length lead to the same picture.
import * as V from "../core/math/vector.js";
import { foreignOwner } from "../scene/fingerprint.js";
import { byName, isNamed, numberArg } from "../core/number_arg.js";
/**
 * CE `always_shift(mobject, direction=RIGHT, rate=0.1)`: move the mobject along
 * `direction` (normalized) at `rate` scene units per second.
 */
export function alwaysShift(mobject, direction = V.RIGHT, rate = 0.1) {
    rate = numberArg(byName(rate, "rate"), "alwaysShift(): the rate");
    const unit = V.normalize(direction);
    mobject.addUpdater((m, dt) => {
        m.shift(V.scale(unit, dt * rate));
    }, { hashExtra: () => `shift:${unit}:${rate}` });
    return mobject;
}
/**
 * CE `always_rotate(mobject, rate=20*DEGREES, **kwargs)`: rotate the mobject at
 * `rate` radians per second. `opts` is passed to `rotate()` (`axis`, `aboutPoint`).
 */
export function alwaysRotate(mobject, rate = 20 * V.DEGREES, opts = {}) {
    if (isNamed(rate)) {
        const { rate: value = 20 * V.DEGREES, ...rest } = rate;
        return alwaysRotate(mobject, value, { ...rest, ...opts });
    }
    numberArg(rate, "alwaysRotate(): the rate");
    mobject.addUpdater((m, dt) => {
        m.rotate(dt * rate, opts);
    }, { hashExtra: (print) => `rotate:${rate}:${print.value(opts)}` });
    return mobject;
}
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
export function always(mobject, method, ...args) {
    assertMethod(mobject, method, "always");
    mobject.addUpdater((m) => {
        m[method](...args);
    }, {
        hashExtra: (print) => {
            const owner = foreignOwner(mobject, method);
            if (owner)
                print.cannotRead(`${owner}.${method}() in always()`);
            return `always:${method}:${print.value(args)}`;
        },
    });
    return mobject;
}
/**
 * CE `f_always(method, *arg_generators, **kwargs)`: as {@link always}, but each
 * argument is a function called on every frame to produce the value, so the
 * call follows values that change: `fAlways(dot, "setX", () => tracker.getValue())`.
 */
export function fAlways(mobject, method, ...argGenerators) {
    assertMethod(mobject, method, "fAlways");
    const generators = argGenerators;
    for (let i = 0; i < generators.length; i++) {
        if (typeof generators[i] !== "function") {
            throw new TypeError(`fAlways: argument ${i + 1} for "${method}" must be a function returning the value (use always() for fixed values)`);
        }
    }
    mobject.addUpdater((m) => {
        m[method](...generators.map((generate) => generate()));
    });
    return mobject;
}
/**
 * What `mob.always` and `mob.fAlways` return (ManimGL's `_UpdaterBuilder`):
 * every method call on it adds an updater through `add` and gives it back.
 * @internal
 */
export function _updaterBuilder(mobject, add) {
    const builder = new Proxy({}, {
        get(_target, name) {
            // `then`: a builder that is awaited or returned from an async function is not a promise.
            if (typeof name !== "string" || name === "then")
                return undefined;
            return (...args) => {
                add(mobject, name, ...args);
                return builder;
            };
        },
    });
    return builder;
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
export function turnAnimationIntoUpdater(animation, { cycle = false, delay = 0 } = {}) {
    // `mob.animate.shift(...)` stands for an animation, as in play().
    const anim = animation?._isAnimateBuilder ? animation.build() : animation;
    const mobject = anim?.mobject;
    if (typeof mobject?.addUpdater !== "function") {
        throw new TypeError(`turnAnimationIntoUpdater: ${anim?.constructor?.name ?? typeof anim} has no mobject of its own to update; turn the animations inside it into updaters one by one`);
    }
    anim.suspendMobjectUpdating = false;
    anim.begin();
    let elapsed = -delay;
    const update = (m, dt) => {
        elapsed += dt;
        if (elapsed < 0)
            return;
        const runTime = anim.getRunTime();
        let turns = runTime > 0 ? elapsed / runTime : 1;
        // 30 times 1/30 is not exactly 1: do not let that decide between two rounds.
        if (Math.abs(turns - Math.round(turns)) < 1e-9)
            turns = Math.round(turns);
        if (turns >= 1 && !(cycle && runTime > 0)) {
            // finish() of a FadeOut puts the look back, for a mobject that has left
            // the scene. This one is still in it.
            if (anim.remover)
                anim.interpolate(1);
            else
                anim.finish();
            anim.finished = true;
            m.removeUpdater(update);
            return;
        }
        anim.interpolate(turns % 1);
    };
    mobject.addUpdater(update, {
        // What the animation does and how far it is. `print` reads each object once,
        // so an animation that holds its own mobject, or shares it, is no loop.
        hashExtra: (print) => `animation:${elapsed.toFixed(6)}:${cycle}:${print.animation(anim)}`,
    });
    return mobject;
}
/** CE `cycle_animation(animation)`: {@link turnAnimationIntoUpdater} that starts again at every end. */
export function cycleAnimation(animation, options = {}) {
    return turnAnimationIntoUpdater(animation, { ...options, cycle: true });
}
function assertMethod(mobject, method, caller) {
    if (typeof mobject?.[method] !== "function") {
        throw new TypeError(`${caller}: ${mobject?.constructor?.name ?? typeof mobject} has no method "${method}"`);
    }
}
//# sourceMappingURL=updater_utils.js.map