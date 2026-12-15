export interface CameraEffectSample {
    dx: number;
    dy: number;
    roll: number;
    logZoom: number;
}
/** A camera effect: a pure function from local time (seconds since the
 *  effect's `start`) to a (partial) sample. Missing channels count as 0. */
export type CameraEffectFn = (t: number) => Partial<CameraEffectSample>;
export interface CameraEffectObject {
    evaluate(t: number): Partial<CameraEffectSample>;
    /** Stable description of the effect's parameters, folded into cache keys. */
    fingerprint?(): string;
}
export type CameraEffectLike = CameraEffectFn | CameraEffectObject;
export interface CameraEffectOptions {
    /** Absolute scene time the effect begins (default 0). The effect function
     *  receives `t - start`. */
    start?: number;
    /** Seconds the effect stays active (default: forever). */
    duration?: number;
    /** Seconds to ramp the effect's weight 0 -> 1 after `start` (default 0). */
    fadeIn?: number;
    /** Seconds to ramp the weight 1 -> 0 before `start + duration` (default 0). */
    fadeOut?: number;
}
export interface CameraEffectEntry {
    fx: CameraEffectLike;
    start: number;
    duration: number;
    fadeIn: number;
    fadeOut: number;
}
export declare function makeEffectEntry(fx: CameraEffectLike, opts?: CameraEffectOptions): CameraEffectEntry;
/** Envelope weight (0..1) of an entry at absolute time `t`. */
export declare function effectWeight(e: CameraEffectEntry, t: number): number;
/** Compose every entry at absolute time `t` (offsets + roll + logZoom sum). */
export declare function evaluateCameraEffects(entries: readonly CameraEffectEntry[], t: number): CameraEffectSample;
export declare function fingerprintCameraEffects(entries: readonly CameraEffectEntry[]): string;
export interface CameraShakeConfig {
    /** Peak displacement in world units (default 0.12). */
    amplitude?: number;
    /** Noise rate in Hz (default 11). */
    frequency?: number;
    /** Peak roll in radians (default 0). */
    roll?: number;
    /** Peak log-zoom wobble (default 0). */
    zoom?: number;
    /** Exponential decay rate in 1/s; 0 = constant intensity (default 0). */
    decay?: number;
    seed?: number;
}
/** Fast, high-frequency noise shake. Bounded by `amplitude`. */
export declare class CameraShake implements CameraEffectObject {
    amplitude: number;
    frequency: number;
    roll: number;
    zoom: number;
    decay: number;
    seed: number;
    private nx;
    private ny;
    private nr;
    private nz;
    constructor(config?: CameraShakeConfig);
    evaluate(t: number): Partial<CameraEffectSample>;
    fingerprint(): string;
}
export interface HandheldConfig {
    /** Drift in world units (default 0.05). */
    amplitude?: number;
    /** Base drift rate in Hz (default 0.6). */
    frequency?: number;
    /** Peak roll in radians (default 0.008). */
    roll?: number;
    seed?: number;
}
/** Slow two-octave wander, like a held camera. */
export declare class Handheld implements CameraEffectObject {
    amplitude: number;
    frequency: number;
    roll: number;
    seed: number;
    private n;
    constructor(config?: HandheldConfig);
    private oct;
    evaluate(t: number): Partial<CameraEffectSample>;
    fingerprint(): string;
}
export interface CameraImpactConfig {
    /** Initial kick distance in world units (default 0.35). */
    magnitude?: number;
    /** Kick direction in radians, world frame (default -PI/2: camera jolts down). */
    angle?: number;
    /** Ring-down rate in Hz (default 3.2). */
    frequency?: number;
    /** Exponential decay rate in 1/s (default 5). */
    decay?: number;
    /** Initial roll kick in radians (default 0). */
    rollKick?: number;
    /** Initial log-zoom kick (default 0). */
    zoomKick?: number;
}
/** A single hit: a damped oscillation along `angle`, peaking at t = 0. */
export declare class CameraImpact implements CameraEffectObject {
    magnitude: number;
    angle: number;
    frequency: number;
    decay: number;
    rollKick: number;
    zoomKick: number;
    constructor(config?: CameraImpactConfig);
    evaluate(t: number): Partial<CameraEffectSample>;
    fingerprint(): string;
}
export interface ZoomPulseConfig {
    /** Peak log-zoom (default 0.08 = about 8% punch-in). */
    amount?: number;
    /** Seconds per pulse (default 0.6). */
    period?: number;
    /** Number of pulses (default 1). */
    beats?: number;
}
/** A smooth punch-in/out that returns exactly to rest after `beats` periods. */
export declare class ZoomPulse implements CameraEffectObject {
    amount: number;
    period: number;
    beats: number;
    constructor(config?: ZoomPulseConfig);
    evaluate(t: number): Partial<CameraEffectSample>;
    fingerprint(): string;
}
//# sourceMappingURL=camera_effects.d.ts.map