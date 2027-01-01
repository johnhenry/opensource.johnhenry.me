import { Animation } from "./Animation.ts";
import type { AnimationConfig } from "./Animation.ts";
import { LaggedStart } from "./composition.ts";
import type { Mobject } from "../mobject/Mobject.ts";
import type { RateFunc, Vec3 } from "../core/types.ts";
/** Config for Broadcast. */
export interface BroadcastConfig extends AnimationConfig {
    focalPoint?: Vec3 | number[];
    nMobjects?: number;
    initialOpacity?: number;
    finalOpacity?: number;
    initialWidth?: number;
    finalWidth?: number;
}
/**
 * Broadcast: concentric copies of `mobject` expand outward from `focalPoint`
 * while fading out, like a ripple. Built as a LaggedStart of Transforms, each
 * growing a small copy into a large faded one, eased with `smooth` as in CE unless
 * `rateFunc` is given. A mobject without a fill, such as a plain `Circle`, makes
 * rings; one with a fill makes discs. Remover: all temporary copies
 * are removed when the animation finishes.
 */
export declare class Broadcast extends LaggedStart {
    broadcastCopies: any[];
    constructor(mobject: Mobject, config?: BroadcastConfig);
    getMobjectsToIntroduce(): Mobject[];
    getMobjectsToRemove(): Mobject[];
}
/** A piecewise speed specification: { time: speed }. */
export type SpeedInfo = Record<number, number>;
/** Config for ChangeSpeed. */
export interface ChangeSpeedConfig extends AnimationConfig {
    rateFunc?: RateFunc;
}
/**
 * ChangeSpeed: wrap one or more animations and remap time by a piecewise-linear
 * speed function given as { t: speed } pairs (t normalized in [0, 1]). The
 * effective runTime is scaled by the average inverse speed, and playback alpha
 * is remapped so the wrapped animation runs faster/slower over its duration.
 */
export declare class ChangeSpeed extends Animation {
    wrapped: any;
    speedTimes: number[];
    speedValues: number[];
    private _cumDist;
    private _totalDist;
    constructor(animation: any | any[], speedinfoDict: SpeedInfo, config?: ChangeSpeedConfig);
    /** @internal */
    _enterScene(scene: any, again?: boolean): void;
    /** @internal */
    get _inner(): any;
    /** @internal */
    _rewind(): void;
    begin(): this;
    private mapAlpha;
    interpolate(alpha: number): void;
    finish(): this;
    getMobjectsToIntroduce(): Mobject[];
    getMobjectsToRemove(): Mobject[];
}
/**
 * Calls `updateFunction(mobject)` every frame of the animation — manim's
 * escape hatch for driving one mobject from another mid-play (e.g.
 * MovingZoomedSceneAround keeps a backdrop glued to the zoomed display while
 * it scales). The function receives NO alpha; use UpdateFromAlphaFunc for
 * alpha-driven variants.
 */
export declare class UpdateFromFunc extends Animation {
    updateFunction: (mob: any) => void;
    constructor(mobject: any, updateFunction: (mob: any) => void, config?: any);
    interpolateMobject(_alpha: number): void;
}
/** Like UpdateFromFunc, but the callback also receives the eased alpha. */
export declare class UpdateFromAlphaFunc extends Animation {
    updateFunction: (mob: any, alpha: number) => void;
    constructor(mobject: any, updateFunction: (mob: any, alpha: number) => void, config?: any);
    interpolateMobject(alpha: number): void;
}
/**
 * CE `MaintainPositionRelativeTo(mobject, tracked_mobject)`: while it plays,
 * `mobject` keeps the offset from `trackedMobject`'s centre that it had when
 * the animation was built, so it follows whatever moves the tracked mobject
 * in the same `play()`. List it after the animation that moves the tracked
 * mobject.
 */
export declare class MaintainPositionRelativeTo extends Animation {
    trackedMobject: any;
    diff: number[];
    constructor(mobject: any, trackedMobject: any, config?: AnimationConfig);
    interpolateMobject(_alpha: number): void;
}
/**
 * CE `Wait(run_time=1)`: an animation that does nothing for `runTime` seconds.
 * For a pause inside a `Succession` / `AnimationGroup`, or beside other
 * animations in one `play()`; on its own, `scene.wait()` is the same thing.
 * `new Wait(2)` and `new Wait({ runTime: 2 })` are equivalent. CE's
 * `stop_condition` and `frozen_frame` are not taken.
 */
export declare class Wait extends Animation {
    constructor(runTime?: number | AnimationConfig, config?: AnimationConfig);
    begin(): this;
    interpolate(_alpha: number): void;
    finish(): this;
}
/**
 * CE `Add(*mobjects, run_time=0)`: adds the mobjects to the scene without
 * animating them, so that "now show this" can be a step in a `Succession` or
 * sit beside other animations in one `play()`. Several mobjects go before the
 * optional config: `new Add(a, b, { runTime: 0.5 })`.
 *
 * A group adds its children's mobjects to the scene when the group starts, so
 * until this animation's own turn comes the mobjects are kept invisible
 * (opacities at 0) and then set back to what they were.
 */
export declare class Add extends Animation {
    addMobjects: Mobject[];
    private _saved;
    constructor(...args: Array<Mobject | AnimationConfig | undefined>);
    getMobjectsToIntroduce(): Mobject[];
    getMobjectsToRemove(): Mobject[];
    begin(): this;
    interpolate(alpha: number): void;
    finish(): this;
}
//# sourceMappingURL=specialized.d.ts.map