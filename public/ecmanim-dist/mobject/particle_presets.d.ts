import { Group } from "./Mobject.ts";
import { ParticleSystem } from "./particles.ts";
import type { ParticleSystemConfig } from "./particles.ts";
import type { CopyOptions } from "./Mobject.ts";
export interface ParticlePresetConfig {
    /** Look variant; see each preset's static `STYLES`. */
    style?: string;
    seed?: number;
    /** Uniform multiplier on emission amounts (default 1). */
    intensity?: number;
    /** Advance the clock with scene time via an updater (default true). */
    autoAdvance?: boolean;
}
type Burst = [atT: number, count: number, opts?: {
    speed?: [number, number];
    direction?: number;
    spread?: number;
}];
/** Shared machinery: one clock, layered ParticleSystem children. */
export declare abstract class ParticlePreset extends Group {
    /** The preset clock (seconds); children are driven from it by setTime. */
    time: number;
    readonly style: string;
    protected readonly _seed: number;
    protected readonly _intensity: number;
    protected readonly _autoAdvance: boolean;
    private _clock;
    private _layerCount;
    constructor(name: string, styles: readonly string[], config: ParticlePresetConfig);
    /** Add one ParticleSystem layer (never self-advancing; the preset owns the clock). */
    protected _layer(cfg: ParticleSystemConfig, bursts?: Burst[]): ParticleSystem;
    /** Rate scaled by `intensity`. */
    protected _rate(r: number): number;
    /** Called once by the concrete constructor after its layers exist. */
    protected _finish(): void;
    private _installClock;
    /** Jump every layer to preset time `t` (seconds). Closed-form: any order. */
    setTime(t: number): this;
    copy(options?: CopyOptions): this;
}
export interface AuraConfig extends ParticlePresetConfig {
    style?: "flame" | "frost" | "arcane" | "radiant";
    center?: number[];
    /** Halo radius, world units (default 1). */
    radius?: number;
}
export declare class Aura extends ParticlePreset {
    static readonly STYLES: readonly ["flame", "frost", "arcane", "radiant"];
    constructor(config?: AuraConfig);
}
export interface ExplosionConfig extends ParticlePresetConfig {
    style?: "fire" | "plasma" | "confetti";
    center?: number[];
    /** Overall scale of the blast, world units (default 1). */
    size?: number;
    /** When the blast goes off, in preset time (default 0). */
    startTime?: number;
}
export declare class Explosion extends ParticlePreset {
    static readonly STYLES: readonly ["fire", "plasma", "confetti"];
    constructor(config?: ExplosionConfig);
}
export interface SmokeConfig extends ParticlePresetConfig {
    style?: "wisp" | "billow" | "steam";
    /** Base of the column (default origin). */
    center?: number[];
    /** Source width, world units (default 0.5). */
    width?: number;
}
export declare class Smoke extends ParticlePreset {
    static readonly STYLES: readonly ["wisp", "billow", "steam"];
    constructor(config?: SmokeConfig);
}
export interface BeamConfig extends ParticlePresetConfig {
    style?: "laser" | "plasma" | "holy";
    from: number[];
    to: number[];
    /** Beam thickness, world units (default 0.25). */
    width?: number;
}
export declare class Beam extends ParticlePreset {
    static readonly STYLES: readonly ["laser", "plasma", "holy"];
    constructor(config: BeamConfig);
}
export {};
//# sourceMappingURL=particle_presets.d.ts.map