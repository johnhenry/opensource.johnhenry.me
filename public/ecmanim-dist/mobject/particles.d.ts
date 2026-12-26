import { Mobject } from "./Mobject.ts";
import type { MobjectConfig } from "./Mobject.ts";
import { Color } from "../core/color.ts";
import type { ColorLike } from "../core/types.ts";
import type { CopyOptions } from "./Mobject.ts";
export type Range = number | [number, number];
/** Sprite used to draw each particle. */
export type ParticleMaterial = "circle" | "square" | "soft" | "star";
/** Closed-form turbulence displacement field (see {@link ParticleSystemConfig.turbulence}). */
export interface ParticleTurbulence {
    /** Peak displacement per axis is up to ~2x this, world units. */
    amplitude: number;
    /** Noise frequency in 1/world-unit (space) and 1/second (time). */
    frequency: number;
    /** Noise seed (default: the system's own seed). */
    seed?: number;
    /** fBm octaves (default 1 = plain simplex). */
    octaves?: number;
}
export interface ParticleSystemConfig extends MobjectConfig {
    /** Emitter center (default origin). */
    emitterPoint?: number[];
    /** Spawn within a disc of this radius around the emitter point. */
    emitterRadius?: number;
    /** Spawn along a line segment instead (overrides radius). */
    emitterLine?: [number[], number[]];
    /** Particles per second for the continuous stream (default 20; 0 = bursts only). */
    rate?: number;
    /** Per-particle lifetime seconds (default [1, 2]). */
    lifetime?: Range;
    /** Initial speed, world units/s (default [1, 2]). */
    speed?: Range;
    /** Base emission direction in radians (default PI/2 — up). */
    direction?: number;
    /** Angular spread around direction, radians (default PI/4). */
    spread?: number;
    /** Acceleration [ax, ay] or a scalar y acceleration (default 0). */
    gravity?: number | [number, number];
    /** Linear drag coefficient k >= 0 (default 0). */
    drag?: number;
    /** Particle diameter over life, world units: constant or [start, end] (default 0.08). */
    size?: Range;
    /** Per-particle opacity over life: constant or [start, end] (default
     *  [1, 0] — fade out). Distinct from MobjectConfig's whole-system
     *  `opacity`, which multiplies on top. */
    particleOpacity?: Range;
    /** Colors lerped across each particle's life fraction (default white). */
    colorRamp?: ColorLike[];
    seed?: number;
    /** Cap on continuous-stream particles (default 2000); see `maxParticlesMode`. */
    maxParticles?: number;
    /** What `maxParticles` limits. "total" (default, historical): total births —
     *  the stream stops after that many. "alive": unlimited births, at most
     *  `maxParticles` alive at once, keeping the most recent. Both are closed-form
     *  and seek-safe. */
    maxParticlesMode?: "total" | "alive";
    shape?: "circle" | "square";
    /** Particle sprite (default: `shape`, i.e. "circle"). `shape` stays as an alias. */
    material?: ParticleMaterial;
    /** Compositing: "add" -> canvas "lighter", "screen" -> "screen"; "normal"/unset leaves
     *  `compositeOperation` alone. Canvas-2D only. */
    blendMode?: "normal" | "add" | "screen";
    /** Seek-safe noise displacement: a closed-form function of (spawn position, age),
     *  zero at birth. Consumes NO random draws, so unset = byte-identical. */
    turbulence?: ParticleTurbulence;
    /** Advance the clock with scene time via an updater (default true). */
    autoAdvance?: boolean;
}
export interface ParticleState {
    x: number;
    y: number;
    /** Diameter in world units. */
    size: number;
    opacity: number;
    color: Color;
    /** Life fraction in [0, 1). */
    life: number;
}
export declare class ParticleSystem extends Mobject {
    _isParticles: boolean;
    /** The explicit clock (seconds since the system started emitting). */
    time: number;
    shape: "circle" | "square";
    /** Resolved sprite (`material` ?? `shape` ?? "circle"). */
    material: ParticleMaterial;
    private readonly _turb?;
    private readonly _cfg;
    private readonly _seed;
    private readonly _rate;
    private readonly _lifetime;
    private readonly _speed;
    private readonly _size;
    private readonly _opacity;
    private readonly _gravity;
    private readonly _drag;
    private readonly _ramp;
    private readonly _max;
    private readonly _maxAlive;
    private readonly _bursts;
    constructor(config?: ParticleSystemConfig);
    /** Jump the particle clock (either direction — everything is closed-form). */
    setTime(t: number): this;
    /**
     * Register a deterministic burst cohort: `count` extra particles all born
     * at `atT`, with optional emission overrides. Bursts are part of the
     * system's definition, not events — registering the same bursts always
     * yields the same animation, whenever the registration happens.
     */
    burst(atT: number, count: number, opts?: {
        speed?: Range;
        direction?: number;
        spread?: number;
    }): this;
    private _buildBox;
    private _rng;
    private _emit;
    /**
     * All particles alive at time `t` (defaults to the system clock), computed
     * closed-form — calling this for any t in any order gives identical
     * results. This is exactly what the renderer draws.
     */
    sampleParticles(t?: number): ParticleState[];
    copy(options?: CopyOptions): this;
}
//# sourceMappingURL=particles.d.ts.map