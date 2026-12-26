import type { Quality } from "./core/constants.ts";
/** Quality presets mirroring manim's -ql / -qm / -qh / -qk / -qp flags: `QUALITIES` under its name here. */
export declare const QUALITY_PRESETS: Record<string, Quality>;
/** Shape of a resolved config snapshot. */
export interface ManimConfig {
    quality: string;
    pixelWidth: number;
    pixelHeight: number;
    fps: number;
    background: string;
    format: string;
    output_dir: string;
    disable_caching: boolean;
    transparent: boolean;
    save_last_frame: boolean;
    from_animation_number: number | null;
    upto_animation_number: number | null;
    save_sections: boolean;
    renderer: string;
    /**
     * Cap on the files kept in `<output dir>/partial`; a render that has it set
     * deletes the least recently used partials beyond it. Absent, `null` or `-1`
     * (the default) means no limit. Manim CE defaults to 100.
     */
    max_files_cached?: number | null;
    /**
     * How play()/wait() lengths become frame counts, for scenes that do not set
     * `frameRounding` themselves: `"segment"` (each rounds its own length) or
     * `"grid"` (each ends on the scene clock's frame grid, so the video and the
     * audio placed at `scene.time` stay together). Absent: `"segment"`.
     */
    frame_rounding?: "segment" | "grid";
    [key: string]: any;
}
/**
 * The mutable, process-wide defaults object (layer 2). Mutating this changes the
 * defaults for subsequent resolveConfig() calls — this is what loadConfigFile()
 * and the CLI mutate. Mirrors `manim.config`.
 */
export declare const config: ManimConfig;
/** Reset `config` back to the hard-coded defaults. */
export declare function resetConfig(): ManimConfig;
/**
 * Run `fn` with `overrides` merged into the process-wide `config`, then put
 * `config` back exactly as it was (manim's `tempconfig`). The restore also
 * happens when `fn` throws; when `fn` returns a promise, it happens once the
 * promise settles, and the same promise outcome is passed through. Returns
 * what `fn` returns.
 *
 * `overrides` may use snake_case or camelCase names, and a `quality` preset
 * expands to dimensions and fps unless the overrides give those, as in a
 * config file. Changes `fn` itself makes to `config` are undone too.
 *
 * `config` is one shared object: two overlapping async `withConfig()` calls
 * see each other's values, so run them one after the other.
 */
export declare function withConfig<T>(overrides: Record<string, any>, fn: () => T): T;
/**
 * Produce a resolved config snapshot: DEFAULTS < config < overrides.
 * `overrides` may use either snake_case or camelCase field names.
 */
export declare function resolveConfig(overrides?: Record<string, any>): ManimConfig;
/**
 * Load a `manim.config.{js,json}` (or a caller-supplied path) and merge it INTO
 * the mutable `config` object (layer 2). Returns the mutated `config`. If no
 * file is found, returns `config` unchanged. Field names may be snake_case or
 * camelCase; a quality preset expands to dimensions/fps.
 */
export declare function loadConfigFile(path?: string): Promise<ManimConfig>;
/** What a render takes from `config`, checked. */
export interface RenderConfig {
    pixelWidth: number;
    pixelHeight: number;
    fps: number;
    format: string;
    transparent: boolean;
    save_last_frame: boolean;
    from_animation_number?: number;
    upto_animation_number?: number;
    output_dir: string;
    renderer: string;
}
/**
 * The values of `config` that decide what a render writes. `null` means not
 * set, and an `upto_animation_number` of -1 means to the end, as in Manim CE.
 * Reading a value that cannot be used throws a TypeError that names the key, so
 * a render does not stop for one it does not need.
 */
export declare function renderConfig(): RenderConfig;
/** Serialize the current default config to a JSON string (for `cfg` CLI). */
export declare function configToJSON(cfg?: ManimConfig): string;
//# sourceMappingURL=_config.d.ts.map