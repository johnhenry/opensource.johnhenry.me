import { VMobject, VGroup } from "./VMobject.ts";
import type { CopyOptions, Mobject } from "./Mobject.ts";
import { Arrow } from "./geometry.ts";
import { Vector } from "./vectors.ts";
import { Color } from "../core/color.ts";
import type { ColorLike, Vec3 } from "../core/types.ts";
import { AnimationGroup } from "../animation/composition.ts";
import type { PassingFlashConfig } from "../animation/indication_extra.ts";
type FieldFunc = (point: any) => number[];
/**
 * Sample the solution of the autonomous system `dstate/dt = func(state)`
 * starting from `state0` (ManimGL's `ode_solution_points`). Returns the state
 * at t = 0, dt, 2dt, ... for every t < `time`, so the first entry is a copy
 * of `state0` and there are ceil(time / dt) entries.
 *
 * The state may have any length (a 3D point, or a longer phase-space vector).
 * Integration is fixed-step 4th-order Runge-Kutta with step `dt`; ManimGL
 * uses SciPy's adaptive RK45, so results agree to the solver's accuracy, not
 * bit for bit. A pure function: the same inputs give the same points.
 */
export declare function odeSolutionPoints(func: (state: number[]) => number[], state0: number[], time: number, dt?: number): number[][];
export interface VectorFieldConfig {
    colorScheme?: (point: number[]) => number;
    minColorScheme?: number;
    maxColorScheme?: number;
    colors?: ColorLike[];
    [key: string]: any;
}
export declare class VectorField extends VGroup {
    func: FieldFunc;
    colors: ColorLike[];
    minColorScheme: number;
    maxColorScheme: number;
    colorScheme: (point: number[]) => number;
    constructor(funcXY: FieldFunc, config?: VectorFieldConfig);
    protected normalizeScalar(value: number): number;
    colorForPoint(point: number[]): Color;
    getVector(point: number[]): Vector;
}
export interface ArrowVectorFieldConfig extends VectorFieldConfig {
    xRange?: number[];
    yRange?: number[];
    step?: number;
    lengthFunc?: (norm: number) => number;
    minColor?: ColorLike;
    maxColor?: ColorLike;
    strokeWidth?: number;
    vectorConfig?: Record<string, any>;
    [key: string]: any;
}
export declare class ArrowVectorField extends VectorField {
    xRange: number[];
    yRange: number[];
    step: number;
    lengthFunc: (norm: number) => number;
    constructor(func: FieldFunc, config?: ArrowVectorFieldConfig);
    private _buildArrows;
    /** Build the arrow for one grid point from the field's current function. */
    protected _arrowAt(point: Vec3, config: ArrowVectorFieldConfig): Arrow;
}
/** A clock for `TimeVaryingVectorField`'s `time` option: a `ValueTracker` (anything with `getValue()`) or a function. */
export type FieldClock = {
    getValue(): number;
} | (() => number);
export interface TimeVaryingVectorFieldConfig extends ArrowVectorFieldConfig {
    /**
     * Where the field's time comes from.
     *
     * Omitted (default, as ManimGL): the field keeps its own `time`, starting at
     * 0 and advanced by an updater that adds each frame's `dt`. Drop-in for
     * ported code, but the state depends on every earlier frame, so seeking
     * replays from the start.
     *
     * A `ValueTracker` or a `() => number`: the field is a pure function of
     * that clock. Each frame it reads the clock and draws the field at that
     * time, whatever happened before, so it is seek-safe if the clock is.
     */
    time?: FieldClock;
}
/**
 * An arrow field whose function also takes a time: `func(point, time)`
 * (ManimGL's `TimeVaryingVectorField`). The arrows are redrawn in place when
 * the time changes; each arrow keeps its place in `submobjects`.
 */
export declare class TimeVaryingVectorField extends ArrowVectorField {
    /** The field function, `(point, time) => vector`. */
    timeFunc: (point: number[], time: number) => number[];
    /** True when the field reads a clock passed as `time` (the pure, seek-safe mode). */
    readonly usesClock: boolean;
    private _clock;
    private _source;
    private _clockSource;
    private _arrowConfig;
    constructor(timeFunc: (point: number[], time: number) => number[], config?: TimeVaryingVectorFieldConfig);
    private _installTimeUpdater;
    /**
     * A copy has its own time (starting at this field's current time) and its
     * own time updater. Other updaters are copied only with `keepUpdaters`, as
     * for any mobject.
     */
    copy(options?: CopyOptions): this;
    /** The time the arrows are currently drawn at. */
    get time(): number;
    set time(t: number);
    /** Draw the field at time `t`. In clock mode the next frame reads the clock again. */
    setTime(t: number): this;
    /** Advance the field's time by `dt` (ManimGL's `increment_time`). */
    incrementTime(dt: number): this;
    /** Redraw every arrow from the field function at the current time. */
    updateVectors(): this;
}
export interface StreamLinesConfig extends VectorFieldConfig {
    xRange?: number[];
    yRange?: number[];
    step?: number;
    strokeWidth?: number;
    maxAnchorsPerLine?: number;
    dt?: number;
    virtualTime?: number;
    nRepeats?: number;
    noisePad?: number;
    /**
     * How each line is integrated. `"rk4"` (the default) is ecmanim's own
     * 4th-order Runge-Kutta over `xRange` / `yRange`. `"euler"` reproduces Manim
     * CE's `StreamLines`: start points on the grid with seeded noise, forward
     * Euler steps of `dt`, a line stops when it leaves the box padded by
     * `padding`, and the kept points are joined with a smooth curve.
     */
    integrator?: "rk4" | "euler" | (string & {});
    /** Euler only. CE `noise_factor`: size of the random offset of each start point. Default `yRange[2] / 2`. */
    noiseFactor?: number;
    /** Euler only. CE `padding`: how far outside the ranges a line may run before it stops. Default 3. */
    padding?: number;
    /** Euler only. CE `z_range`: start points in depth too. Default one layer at z = 0. */
    zRange?: number[];
    /** Euler only. CE `three_dimensions`: use `yRange` as the z range when `zRange` is not given. */
    threeDimensions?: boolean;
    [key: string]: any;
}
export declare class StreamLines extends VectorField {
    xRange: number[];
    yRange: number[];
    step: number;
    strokeWidth: number;
    maxAnchorsPerLine: number;
    dt: number;
    virtualTime: number;
    nRepeats: number;
    streamLines: VMobject[];
    /** `"rk4"` (default) or `"euler"` (Manim CE's stepping). Set at construction. */
    integrator: string;
    /** Euler only: CE `noise_factor`. */
    noiseFactor?: number;
    /** Euler only: CE `padding`. */
    padding?: number;
    /** Euler only: CE `z_range` as `[min, max, step]`. */
    zRange?: number[];
    constructor(func: FieldFunc, config?: StreamLinesConfig);
    private _rk4Step;
    private _buildLines;
    /**
     * Manim CE's construction (`vector_field.py`, `StreamLines.__init__`):
     * start points on the grid `arange(min, max + step, step)` per axis, each
     * moved by `noiseFactor * (random - 0.5)` per coordinate from NumPy's
     * generator seeded with 0; forward Euler steps `p + dt * func(p)` for at
     * most `ceil(virtualTime / dt) + 1` steps, stopping before the first point
     * outside the ranges grown by `padding`; every k-th point kept so that at
     * most about `maxAnchorsPerLine` remain; a smooth curve through those.
     */
    private _buildLinesEuler;
    private _colorLineByLength;
    getLines(): VMobject[];
    /** True while startAnimation()'s flow updater is installed. */
    private _flow;
    /** Public CE attribute names (`flow_animation`, `flow_speed`, `time_width`). */
    flowSpeed: number;
    timeWidth: number;
    /**
     * CE `StreamLines.create(lag_ratio, run_time)`: an AnimationGroup of one
     * Create per line, in a (seeded, hence deterministic) random order.
     * `runTime` defaults to `virtualTime` and may be a function of it;
     * `lagRatio` defaults to runTime / 2 / number-of-lines.
     */
    create(config?: {
        lagRatio?: number;
        runTime?: number | ((virtualTime: number) => number);
        [k: string]: any;
    }): AnimationGroup;
    /** Line flow clock: CE `line.time`, in closed form of the elapsed flow time. */
    private _lineTime;
    /**
     * CE `StreamLines.start_animation(warm_up, flow_speed, time_width, rate_func,
     * line_animation_class)`: installs an updater that makes the lines flow
     * continuously (each line runs a ShowPassingFlash-style window along itself,
     * wrapping every `virtualTime`). Start offsets come from a seeded generator
     * and each line's phase is a closed-form function of the accumulated
     * updater time, so playback is deterministic and identical however it is
     * stepped or re-played.
     */
    startAnimation(config?: {
        warmUp?: boolean;
        warm_up?: boolean;
        flowSpeed?: number;
        flow_speed?: number;
        timeWidth?: number;
        time_width?: number;
        rateFunc?: (t: number) => number;
        rate_func?: (t: number) => number;
        lineAnimationClass?: new (m: any, c?: any) => any;
        line_animation_class?: new (m: any, c?: any) => any;
        [k: string]: any;
    }): this;
    /** CE: `line.anim.interpolate(clip(line.time / line.anim.run_time, 0, 1))`. */
    private _applyFlow;
    /**
     * CE `StreamLines.end_animation()`: stops the flow updater and returns an
     * animation that finishes each line's current flash cycle (or waits out its
     * warm-up) and then draws the whole line with an ease-out-sine Create, so
     * the stream lines end up fully displayed without a visible cut. Throws if
     * startAnimation() has not been called. The settle is a closed-form function
     * of the animation's progress (CE accumulates a fixed 1/frame_rate per
     * frame; at constant frame rate the two agree).
     */
    endAnimation(): AnimationGroup;
}
/** Config of {@link AnimatedStreamLines}. */
export interface AnimatedStreamLinesConfig {
    /** Each line waits a random time from 0 to this many seconds before its first run (default 4). */
    lagRange?: number;
    /** How many times faster than the field the lines flow (default 1). */
    rateMultiple?: number;
    /** Options of the `ShowPassingFlash` of each line. Default `{ rateFunc: linear, timeWidth: 1 }`. */
    lineAnimConfig?: PassingFlashConfig;
}
/**
 * AnimatedStreamLines (ManimGL): the lines of a `StreamLines`, each with a
 * flash that runs along it again and again for as long as this is in the scene.
 * Add this, not the `StreamLines`: it shows the same line objects. The waits
 * come from a seeded generator, so every run gives the same picture.
 */
export declare class AnimatedStreamLines extends VGroup {
    /** The `StreamLines` the lines are from. */
    streamLines: StreamLines;
    lagRange: number;
    rateMultiple: number;
    /** Seconds this has been flowing. */
    elapsed: number;
    private _lineAnimConfig;
    private _flowing;
    constructor(streamLines: StreamLines, config?: AnimatedStreamLinesConfig);
    /** Give each line its flash, and add the updater. */
    private _flow;
    /** The picture is a function of `elapsed` alone. */
    private _draw;
    /** A copy flows on by itself from where this one is. */
    copy(options?: CopyOptions): this;
}
/**
 * ManimGL's `move_along_vector_field(mobject, func)`: from now on the mobject
 * moves with velocity `func(center)`. Adds an updater and returns the mobject.
 * The place depends on every earlier frame, so this is not seek-safe.
 */
export declare function moveAlongVectorField<T extends Mobject>(mobject: T, func: FieldFunc): T;
/**
 * ManimGL's `move_submobjects_along_vector_field(mobject, func)`: each direct
 * child moves with velocity `func(its center)`, until it is a frame width or
 * height away from the origin. See {@link moveAlongVectorField}.
 */
export declare function moveSubmobjectsAlongVectorField<T extends Mobject>(mobject: T, func: FieldFunc): T;
/** What {@link movePointsAlongVectorField} needs of `Axes`, `NumberPlane` or `ThreeDAxes`. */
export interface FieldCoordinateSystem {
    coordsToPoint(x: number, y: number, z?: number): number[];
    pointToCoords(point: number[]): number[];
}
/**
 * ManimGL's `move_points_along_vector_field(mobject, func, coordinate_system)`:
 * every point of the mobject flows, so its shape changes. `func` takes and
 * returns coordinates of `coordinateSystem`: `(x, y) => [dx, dy]`. See
 * {@link moveAlongVectorField}.
 */
export declare function movePointsAlongVectorField<T extends Mobject>(mobject: T, func: (...coords: number[]) => number[], coordinateSystem: FieldCoordinateSystem): T;
export {};
//# sourceMappingURL=vector_field.d.ts.map