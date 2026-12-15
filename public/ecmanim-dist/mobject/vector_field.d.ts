import { VMobject, VGroup } from "./VMobject.ts";
import { Vector } from "./vectors.ts";
import { Color } from "../core/color.ts";
import type { ColorLike } from "../core/types.ts";
import { AnimationGroup } from "../animation/composition.ts";
type FieldFunc = (point: any) => number[];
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
    constructor(func: FieldFunc, config?: StreamLinesConfig);
    private _rk4Step;
    private _buildLines;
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
export {};
//# sourceMappingURL=vector_field.d.ts.map