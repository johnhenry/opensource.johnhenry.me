import { type PathFunc } from "../core/math/paths.ts";
import type { Mobject } from "../mobject/Mobject.ts";
import type { RateFunc } from "../core/types.ts";
/** Configuration accepted by Animation constructors. */
export interface AnimationConfig {
    runTime?: number;
    rateFunc?: RateFunc;
    remover?: boolean;
    introducer?: boolean;
    lagRatio?: number;
    /** When true, wrap the rate function as t => rate(1 - t) (manim's reverse_rate_function). A group is played backwards as a whole; CE ignores it there. */
    reverseRateFunc?: boolean;
    /** Arc angle (radians) along which Transform-style animations move points. Default 0 (straight). */
    pathArc?: number;
    /** Explicit path function; overrides pathArc when given. */
    pathFunc?: PathFunc;
    /**
     * For `Transform` and what is made of it: let every closed outline of the
     * target start where its points are nearest to those of the outline it comes
     * from (each measured from its own middle), instead of at its first point.
     * Letters and other shapes then twist less on the way. A turn disappears
     * with it: a square to itself, a quarter turn on, does not move, also with
     * `.animate({ matchStarts: true }).rotate(...)`, `ApplyMatrix` or
     * `ClockwiseTransform`. Outlines with dashes or with a stroke drawn in part
     * keep their start. `FadeIn`, `FadeTransform`, `ApplyMethod`, `matchTex` and
     * `TransformAnimations` ignore it. Default false.
     */
    matchStarts?: boolean;
    /** When true (default), Scene.play suspends the mobject's updaters while the anim runs. */
    suspendMobjectUpdating?: boolean;
    /**
     * `[start, end]` in seconds (ManimGL's `time_span`): the animation does its
     * whole motion inside that window of its run time. Before `start` it stays
     * at its beginning, after `end` at its end, and the rate function is spread
     * over the window. The run time is at least `end`: `max(runTime, end)`,
     * also when `play(..., { runTime })` overrides it, so the window is never
     * cut short. Default: none (the whole run time, as before).
     */
    timeSpan?: [number, number];
    [key: string]: any;
}
/**
 * The progress an animation with a `timeSpan` is at when its run time is at
 * `alpha` (0..1): 0 until the window starts, 1 once it has ended, linear in
 * between (ManimGL's `time_spanned_alpha`). `runTime` shorter than the
 * window's end is treated as the end. Without a `timeSpan`, `alpha` unchanged.
 */
export declare function timeSpannedAlpha(alpha: number, runTime: number, timeSpan?: readonly [number, number] | null): number;
/** @internal True for a Mobject (see the note above on why this is duck-typed). */
export declare function _isMobjectLike(v: any): boolean;
/** @internal Called once by Mobject.ts. */
export declare function _registerGroupFactory(fn: (mobs: Mobject[]) => Mobject): void;
/** @internal A plain Group around `mobs` (manim's `Group(*mobjects)`). */
export declare function _groupOf(mobs: Mobject[]): Mobject;
/**
 * The eased progress of one member of the family in this frame: its own while a
 * `lagRatio` spreads the animation over the members, else `alpha`, that of the
 * whole animation.
 * @internal
 */
export declare function alphaOf(anim: Animation, member: any, alpha: number): number;
/**
 * The eased value an animation ends at: `rateFunc(1)`. Exactly 0 or 1 when a
 * rate function only misses it by rounding, so that the end is exact.
 * @internal
 */
export declare function endAlpha(anim: {
    rateFunc: RateFunc;
}): number;
export declare class Animation {
    mobject: any;
    runTime: number;
    rateFunc: RateFunc;
    remover: boolean;
    introducer: boolean;
    lagRatio: number;
    suspendMobjectUpdating: boolean;
    started: boolean;
    finished: boolean;
    startState: any;
    /** The `timeSpan` option, when one was given: see {@link AnimationConfig.timeSpan}. Read-only after construction. */
    timeSpan?: [number, number];
    /** Set when the `reverseRateFunc` option was: `rateFunc` is then the reversed function. Read-only after construction. */
    reverseRateFunc?: boolean;
    constructor(mobject: Mobject | null, config?: AnimationConfig);
    private _applyTimeSpan;
    /**
     * CE `get_sub_alpha()`: the eased progress of submobject `index` when the
     * whole animation is at `alpha` of its time. With lag L and n submobjects the
     * run time is divided into (n-1)*L + 1 parts, and submobject i has the one
     * that starts at i*L. The time is shared out first, then the rate function
     * goes over each part, so each submobject is eased by itself.
     */
    getSubAlpha(alpha: number, index: number, numSubmobjects: number): number;
    begin(): this;
    setup(): void;
    finish(): this;
    interpolate(alpha: number): void;
    usesSubmobjectStagger(): boolean;
    /** The members in the order of their turns. */
    protected staggerOrder(members: any[]): any[];
    interpolateSubmobject(_submob: any, _subAlpha: number, _index: number): void;
    interpolateMobject(_alpha: number): void;
    getMobjectsToIntroduce(): Mobject[];
    getMobjectsToRemove(): Mobject[];
    /** CE `get_run_time()`: the duration in seconds. */
    getRunTime(): number;
    /** CE `set_run_time(run_time)`. Call it before the animation is played. With a `timeSpan`, never less than the window's end. */
    setRunTime(runTime: number): this;
    /** CE `get_rate_func()`: the rate function as it was given, also with `reverseRateFunc`. */
    getRateFunc(): RateFunc;
    /**
     * CE `set_rate_func(rate_func)`: a function, or a registered name such as
     * `"linear"`. An animation built with `reverseRateFunc`, such as `Uncreate`
     * or `Unwrite`, plays it backwards too, so it still removes its mobject.
     * `scene.play(animation, { rateFunc })` does the same.
     */
    setRateFunc(rateFunc: RateFunc | string): this;
    private _reverse;
    /** @internal `base` played backwards, for `reverseRateFunc`. */
    protected _backwards(base: RateFunc): RateFunc;
    /** CE `is_remover()`: whether the mobject leaves the scene when the animation ends. */
    isRemover(): boolean;
    /** CE `is_introducer()`: whether the mobject is added to the scene when the animation starts. */
    isIntroducer(): boolean;
    /**
     * CE `clean_up_from_scene(scene)`: remove from `scene` what this animation
     * removes when it ends ({@link getMobjectsToRemove}). For code that drives
     * an animation by hand with `begin()` / `interpolate()` / `finish()`;
     * `Scene.play()` already does this.
     */
    cleanUpFromScene(scene: {
        remove(...mobjects: any[]): unknown;
    }): void;
    /**
     * CE `copy()`: a deep copy. The mobject (and any other mobject or animation
     * this one holds, such as a Transform's target or a group's children) is
     * copied too, so playing the copy leaves the original's mobject alone.
     * Functions are shared, so a callback that closes over the original mobject
     * still points at it.
     */
    copy(): this;
    /** @internal */
    _copyWith(memo: Map<any, any>): this;
}
/** @internal For hand_over.ts. `change` is called when parts come in or go; `away` are those that the target does not draw. */
export interface Becomes {
    target: any;
    aligned?: boolean;
    change?: (away: Set<any>) => void;
}
/** @internal A part that has faded out as the target does not draw it, and the opacities of the target there. */
export type Faded = {
    part: Mobject;
    look: Record<string, unknown>;
};
export declare class Transform extends Animation {
    target: any;
    replace: boolean;
    targetCopy: any;
    startCopy: any;
    pathArc: number;
    pathFunc: PathFunc | null;
    /** Only there when the families had to be made alike, so that other cache keys stay as they are. */
    private _aligned?;
    /** `matchStarts`; only there when it is on, for the same reason. */
    matchStarts?: true;
    constructor(mobject: Mobject, target: Mobject, config?: AnimationConfig & {
        replace?: boolean;
    });
    /** @internal What the mobject turns into, before `begin()`. */
    _becomes(): Becomes;
    /** @internal */
    _takeFaded(): Faded[];
    setup(): void;
    interpolateMobject(alpha: number): void;
    usesSubmobjectStagger(): boolean;
}
export declare class ReplacementTransform extends Transform {
    introduced: any;
    constructor(mobject: Mobject, target: Mobject, config?: AnimationConfig);
    /** @internal What it does to the scene at its end (hand_over.ts). */
    get _swap(): {
        source: Mobject;
        target: Mobject;
    } | undefined;
    finish(): this;
}
/**
 * Family members that actually draw something (manim's
 * `family_members_with_points()`): vector members with points, plus Text
 * (which reveals as a unit). Empty VGroup shells are excluded, so they don't
 * occupy a slot in the staggered (lagRatio) timeline.
 * @internal
 */
export declare function familyWithPoints(mobject: any): any[];
/** Configuration for {@link Write}. */
export interface WriteConfig extends AnimationConfig {
    /** Draw the family last-to-first (manim's `Write(reverse=True)`); also makes it a remover. */
    reverse?: boolean;
}
export declare class Create extends Animation {
    origFill: number[];
    constructor(mobject: Mobject, config?: AnimationConfig);
    setup(): void;
    protected drawMember(m: any, index: number, a: number): void;
    usesSubmobjectStagger(): boolean;
    interpolateSubmobject(submob: any, subAlpha: number, index: number): void;
    interpolateMobject(alpha: number): void;
    finish(): this;
}
/**
 * manim CE `Write` (a DrawBorderThenFill): each member's outline is traced
 * first (stroke width 2, in the member's stroke colour, or its fill colour when
 * it has no stroke), then the fill fades in and the outline settles back to the
 * member's own stroke. Defaults follow `_set_default_config_from_length`:
 * `runTime = 1` below 15 drawing members, else 2; `lagRatio = min(4/max(1,n), 0.2)`.
 */
export declare class Write extends Create {
    reverse: boolean;
    private orig;
    constructor(mobject: Mobject, config?: WriteConfig);
    setup(): void;
    protected staggerOrder(members: any[]): any[];
    protected drawMember(m: any, index: number, a: number): void;
    finish(): this;
}
/** Create, backwards. With a `lagRatio` (default 1) the first member goes first, as in CE. */
export declare class Uncreate extends Create {
    constructor(mobject: Mobject, config?: AnimationConfig);
    finish(): this;
}
/** Configuration for {@link FadeIn} and {@link FadeOut} (CE `_Fade`). */
export interface FadeConfig extends AnimationConfig {
    /** Vector the mobject moves by while fading: in along it, out along it. */
    shift?: number[];
    /** Size, relative to the mobject, it fades in from or out to. Default 1. */
    scale?: number;
    /**
     * CE `target_position`: a point, or a mobject (its centre is used). FadeIn
     * starts there and moves into place; FadeOut ends there. Overrides `shift`.
     * Read when the animation begins.
     */
    targetPosition?: number[] | Mobject;
}
/**
 * Fade a mobject in. Several mobjects can be given before the optional config,
 * `new FadeIn(a, b, c, { shift: UP })` (manim's `FadeIn(*mobjects)`): they fade
 * as one Group, so `shift`, `scale` and `targetPosition` apply to the group as
 * a whole, and each one is added to the scene as its own top-level mobject.
 */
export declare class FadeIn extends Animation {
    shiftVec: number[];
    scaleFactor: number;
    /** CE `target_position`; when set it replaces `shiftVec` at begin(). */
    targetPosition: number[] | Mobject | null;
    targetOpacities: Array<{
        fill: number;
        stroke: number;
        op: number;
    }>;
    finalPoints: number[][][];
    startPoints: number[][][];
    /** The mobjects as given: one, or the several that were grouped. */
    fadeMobjects: Mobject[];
    constructor(mobject: Mobject, config?: FadeConfig);
    constructor(...mobjectsThenConfig: Array<Mobject | FadeConfig>);
    getMobjectsToIntroduce(): Mobject[];
    getMobjectsToRemove(): Mobject[];
    setup(): void;
    protected fadeMember(m: any, i: number, a: number): void;
    usesSubmobjectStagger(): boolean;
    interpolateSubmobject(submob: any, subAlpha: number, index: number): void;
    interpolateMobject(alpha: number): void;
    finish(): this;
}
/**
 * Fade a mobject out and remove it from the scene. Several mobjects can be
 * given before the optional config, `new FadeOut(a, b, c)` (manim's
 * `FadeOut(*mobjects)`): they fade as one Group and each one is removed.
 */
export declare class FadeOut extends Animation {
    shiftVec: number[];
    scaleFactor: number;
    /** CE `target_position`; when set it replaces `shiftVec` at begin(). */
    targetPosition: number[] | Mobject | null;
    startOpacities: Array<{
        fill: number;
        stroke: number;
    }>;
    startPoints: number[][][];
    endPoints: number[][][];
    /** The mobjects as given: one, or the several that were grouped. */
    fadeMobjects: Mobject[];
    constructor(mobject: Mobject, config?: FadeConfig);
    constructor(...mobjectsThenConfig: Array<Mobject | FadeConfig>);
    setup(): void;
    getMobjectsToIntroduce(): Mobject[];
    getMobjectsToRemove(): Mobject[];
    usesSubmobjectStagger(): boolean;
    interpolateMobject(alpha: number): void;
    finish(): this;
}
export declare class ApplyMethod extends Animation {
    method: string | ((...args: any[]) => any);
    args: any[];
    targetCopy: any;
    /** From `pathFunc` or `pathArc`; only there when one was given. */
    pathFunc?: PathFunc;
    constructor(mobject: Mobject, method: string | ((...args: any[]) => any), ...args: any[]);
    /** Only there when a part comes in or goes, so that other cache keys stay as they are. */
    private _changes?;
    private _make;
    /** @internal */
    _becomes(): Becomes;
    /** @internal */
    _takeFaded(): Faded[];
    setup(): void;
    interpolateMobject(alpha: number): void;
    usesSubmobjectStagger(): boolean;
}
export declare const Shift: (mob: Mobject, vec: number[], config?: AnimationConfig) => ApplyMethod;
export declare const MoveTo: (mob: Mobject, pt: number[], config?: AnimationConfig) => ApplyMethod;
/** `config` goes to `scale()` too, for its `aboutPoint` and `scaleStroke`. */
export declare const ScaleAnim: (mob: Mobject, f: number, config?: AnimationConfig) => ApplyMethod;
export declare class FadeToColor extends ApplyMethod {
    constructor(mobject: Mobject, color: any, config?: AnimationConfig);
}
//# sourceMappingURL=Animation.d.ts.map