import { VGroup } from "../mobject/VMobject.ts";
export interface PhysicsBody {
    mob: any;
    velocity: number[];
    mass: number;
    static?: boolean;
    restitution?: number;
    /** Spin (rad/s) about the body's center. Torque-free: constant unless you change it. */
    angularVelocity?: number;
}
export interface PhysicsEngineOptions {
    gravity?: number[];
    floor?: number;
    restitution?: number;
    /** Seconds per simulation step once attached to a scene (e.g. 1 / 240), so the motion is the same at every fps. Default: one step per frame. */
    fixedStep?: number;
}
export interface PhysicsEngineLike {
    step(dt: number): void;
}
/**
 * Turn per-frame `dt`s into steps of exactly `fixedStep` seconds, keeping the
 * remainder for the next call. A simulation stepped this way gives the same
 * states at every frame rate; it lags the clock by less than one step.
 * Without `fixedStep` the function is called once with `dt`, as is.
 */
export declare function fixedStepper(step: (dt: number) => void, fixedStep?: number): (dt: number) => void;
/** Dependency-free semi-implicit Euler engine. */
export declare class SimpleEngine implements PhysicsEngineLike {
    bodies: PhysicsBody[];
    gravity: number[];
    floor?: number;
    restitution: number;
    fixedStep?: number;
    constructor(opts?: PhysicsEngineOptions);
    addBody(mob: any, opts?: Partial<PhysicsBody>): PhysicsBody;
    step(dt: number): void;
    /** Attach this engine to a scene: adds an invisible carrier that steps it each frame. */
    attach(scene: any): this;
}
/** Create a SimpleEngine, attach it to the scene, and return it. */
export declare function physics(scene: any, opts?: PhysicsEngineOptions): SimpleEngine;
export interface PendulumConfig {
    length?: number;
    initialAngle?: number;
    gravity?: number;
    pivot?: number[];
    color?: string;
    bobRadius?: number;
    /** Seconds per integration step (e.g. 1 / 240), so the motion is the same at every fps. Default: sub-steps of at most 0.01 s per frame. */
    fixedStep?: number;
}
/** A simple pendulum whose angle is integrated (θ'' = −(g/L)·sinθ) each frame. */
export declare class Pendulum extends VGroup {
    theta: number;
    omega: number;
    length: number;
    g: number;
    pivot: number[];
    private rod;
    private bob;
    constructor(config?: PendulumConfig);
    private _bobPos;
    private _place;
    private _step;
    /** Total mechanical energy (for conservation checks). */
    energy(): number;
}
//# sourceMappingURL=rigid.d.ts.map