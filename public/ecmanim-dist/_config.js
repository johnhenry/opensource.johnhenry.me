// A ManimConfig-style layered configuration object, mirroring the structure of
// ManimCommunity's `manim._config`. There is a single mutable `config` object
// holding the defaults; `resolveConfig(overrides)` produces a plain merged
// snapshot (defaults < config-file < overrides) that the render pipeline reads.
//
// The layering order is:
//   1. hard-coded DEFAULTS (below)
//   2. `config` (the mutable process-wide defaults — may be mutated by a loaded
//      config file or by the CLI)
//   3. per-call `overrides` passed to resolveConfig()
//
// Field names use manim's snake_case where manim uses them (output_dir,
// disable_caching, save_last_frame, from/upto_animation_number) but also keep
// the camelCase ergonomics used elsewhere in this port. resolveConfig()
// normalizes so both spellings resolve to the same value.
var __rewriteRelativeImportExtension = (this && this.__rewriteRelativeImportExtension) || function (path, preserveJsx) {
    if (typeof path === "string" && /^\.\.?\//.test(path)) {
        return path.replace(/\.(tsx)$|((?:\.d)?)((?:\.[^./]+?)?)\.([cm]?)ts$/i, function (m, tsx, d, ext, cm) {
            return tsx ? preserveJsx ? ".jsx" : ".js" : d && (!ext || !cm) ? m : (d + ext + "." + cm.toLowerCase() + "js");
        });
    }
    return path;
};
import { QUALITIES } from "./core/constants.js";
import { findQuality } from "./core/quality.js";
import { LOG_LEVELS, logMessage } from "./core/log.js";
/** Quality presets mirroring manim's -ql / -qm / -qh / -qk / -qp flags: `QUALITIES` under its name here. */
export const QUALITY_PRESETS = QUALITIES;
/** Hard-coded defaults (layer 1). */
const DEFAULTS = {
    quality: "medium",
    pixelWidth: 1280,
    pixelHeight: 720,
    fps: 30,
    background: "#000000",
    format: "mp4",
    output_dir: "media",
    disable_caching: false,
    transparent: false,
    save_last_frame: false,
    from_animation_number: null,
    upto_animation_number: null,
    save_sections: false,
    renderer: "canvas",
};
/**
 * The mutable, process-wide defaults object (layer 2). Mutating this changes the
 * defaults for subsequent resolveConfig() calls — this is what loadConfigFile()
 * and the CLI mutate. Mirrors `manim.config`.
 */
export const config = { ...DEFAULTS };
/** Reset `config` back to the hard-coded defaults. */
export function resetConfig() {
    for (const k of Object.keys(config))
        delete config[k];
    Object.assign(config, DEFAULTS);
    return config;
}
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
export function withConfig(overrides, fn) {
    const saved = { ...config };
    const restore = () => {
        for (const k of Object.keys(config))
            delete config[k];
        Object.assign(config, saved);
    };
    let result;
    try {
        const norm = normalizeKeys(overrides ?? {});
        applyQuality(config, norm);
        Object.assign(config, norm);
        result = fn();
    }
    catch (err) {
        restore();
        throw err;
    }
    if (result != null && typeof result.then === "function") {
        return result.then((value) => { restore(); return value; }, (err) => { restore(); throw err; });
    }
    restore();
    return result;
}
// Map alternate (snake_case <-> camelCase) spellings so a config file / override
// may use either.
const ALIASES = {
    pixel_width: "pixelWidth",
    pixel_height: "pixelHeight",
    frame_rate: "fps",
    disableCaching: "disable_caching",
    saveLastFrame: "save_last_frame",
    fromAnimationNumber: "from_animation_number",
    uptoAnimationNumber: "upto_animation_number",
    outputDir: "output_dir",
    saveSections: "save_sections",
    maxFilesCached: "max_files_cached",
    frameRounding: "frame_rounding",
    dryRun: "dry_run",
    zeroPad: "zero_pad",
    outputFile: "output_file",
    backgroundOpacity: "background_opacity",
    progressBar: "progress_bar",
    logToFile: "log_to_file",
    logDir: "log_dir",
    bg: "background",
};
function normalizeKeys(obj) {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
        if (v === undefined)
            continue;
        out[ALIASES[k] ?? k] = v;
    }
    return out;
}
/** Apply a quality preset's dimensions/fps unless explicitly overridden. */
function applyQuality(target, source) {
    const q = findQuality(source.quality);
    if (q) {
        // Only fill fields the source did not itself specify.
        if (source.pixelWidth === undefined)
            target.pixelWidth = q.pixelWidth;
        if (source.pixelHeight === undefined)
            target.pixelHeight = q.pixelHeight;
        if (source.fps === undefined)
            target.fps = q.fps;
    }
}
/**
 * Produce a resolved config snapshot: DEFAULTS < config < overrides.
 * `overrides` may use either snake_case or camelCase field names.
 */
export function resolveConfig(overrides = {}) {
    const merged = { ...DEFAULTS, ...config };
    const ov = normalizeKeys(overrides);
    // If a quality is being set (by config or override) and dimensions were not
    // explicitly provided, derive them from the preset.
    const effectiveQuality = ov.quality ?? merged.quality;
    if (findQuality(effectiveQuality)) {
        merged.quality = effectiveQuality;
        // config-level explicit dims win unless override provides them.
        applyQuality(merged, { quality: effectiveQuality, ...ov });
    }
    Object.assign(merged, ov);
    return merged;
}
/** The keys of Manim CE's `[CLI]` section that mean something here, and their names here. */
const CFG_KEYS = {
    quality: "quality", pixel_width: "pixelWidth", pixel_height: "pixelHeight", frame_rate: "fps", format: "format",
    background_color: "background", background_opacity: "background_opacity", transparent: "transparent",
    media_dir: "output_dir", output_file: "output_file", save_last_frame: "save_last_frame", save_sections: "save_sections",
    from_animation_number: "from_animation_number", upto_animation_number: "upto_animation_number",
    disable_caching: "disable_caching", max_files_cached: "max_files_cached", zero_pad: "zero_pad", dry_run: "dry_run", seed: "seed",
    verbosity: "verbosity", progress_bar: "progress_bar", log_to_file: "log_to_file", log_dir: "log_dir",
};
const CFG_TEXT = new Set(["quality", "format", "background_color", "media_dir", "output_file", "verbosity", "progress_bar", "log_dir"]);
const CFG_BOOLEANS = new Set(["dry_run", "log_to_file"]);
const CFG_FLAGS = { true: true, yes: true, on: true, 1: true, false: false, no: false, off: false, 0: false };
/** Read the `[CLI]` section of a `manim.cfg`, as Python's configparser does. `unused`: the keys that there is nothing for. */
function parseManimCfg(text) {
    const settings = {}, unused = [];
    let section = "";
    for (const line of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
        if (/^\s*(?:[#;]|$)/.test(line))
            continue;
        const head = /^\[([^\]]*)\]/.exec(line);
        if (head) {
            section = head[1];
            continue;
        }
        if (section !== "CLI")
            continue;
        const at = line.search(/[=:]/);
        if (at < 1)
            continue;
        const key = line.slice(0, at).trim().toLowerCase(), value = line.slice(at + 1).trim();
        if (value === "")
            continue; // not set
        // CE's own default is {media_dir}/logs, and such a name in braces is nothing here.
        if (!Object.hasOwn(CFG_KEYS, key) || (key === "log_dir" && value.includes("{"))) {
            unused.push(key);
            continue;
        }
        const flag = value.toLowerCase();
        // A value that cannot be read stays as it is: the error of the render names it.
        settings[CFG_KEYS[key]] = key === "quality" ? value.replace(/_quality$/, "")
            : CFG_TEXT.has(key) ? value
                : typeof DEFAULTS[CFG_KEYS[key]] === "boolean" || CFG_BOOLEANS.has(key) ? (Object.hasOwn(CFG_FLAGS, flag) ? CFG_FLAGS[flag] : value)
                    : Number.isFinite(Number(value)) ? Number(value) : value;
    }
    return { settings, unused };
}
/**
 * Load a `manim.config.{js,json}` (or a caller-supplied path) and merge it INTO
 * the mutable `config` object (layer 2). Returns the mutated `config`. If no
 * file is found, returns `config` unchanged. Field names may be snake_case or
 * camelCase; a quality preset expands to dimensions/fps. A path that ends in
 * `.cfg` is a `manim.cfg` of Manim CE: what its `[CLI]` section says is used
 * where there is something like it here.
 */
export async function loadConfigFile(path) {
    const { resolve } = await import("node:path");
    const { existsSync, readFileSync } = await import("node:fs");
    const { pathToFileURL } = await import("node:url");
    const candidates = path
        ? [path]
        : ["manim.config.js", "manim.config.mjs", "manim.config.json"];
    let found = null;
    for (const c of candidates) {
        const p = resolve(c);
        if (existsSync(p)) {
            found = p;
            break;
        }
    }
    if (!found)
        return config;
    let raw;
    if (found.endsWith(".cfg")) {
        const { settings, unused } = parseManimCfg(readFileSync(found, "utf8"));
        if (unused.length)
            logMessage("WARNING", `[ecmanim] ${path}: not used: ${unused.join(", ")}`);
        raw = settings;
    }
    else if (found.endsWith(".json")) {
        raw = JSON.parse(readFileSync(found, "utf8"));
    }
    else {
        const mod = await import(__rewriteRelativeImportExtension(pathToFileURL(found).href));
        raw = mod.default ?? mod;
    }
    // A config module may nest the settings under `config` (alongside `plugins`).
    const settings = raw?.config && typeof raw.config === "object" ? raw.config : raw;
    const norm = normalizeKeys(settings);
    applyQuality(config, norm);
    Object.assign(config, norm);
    return config;
}
/**
 * The values of `config` that decide what a render writes. `null` means not
 * set, and an `upto_animation_number` of -1 means to the end, as in Manim CE.
 * Reading a value that cannot be used throws a TypeError that names the key, so
 * a render does not stop for one it does not need.
 */
export function renderConfig() {
    const read = (key, allowed, ok) => {
        const value = config[key] ?? undefined;
        if (value === undefined || ok(value))
            return value;
        const got = typeof value === "number" ? String(value) : JSON.stringify(value) ?? typeof value;
        throw new TypeError(`config: ${key} must be ${allowed}, got ${got}`);
    };
    const flag = (key) => read(key, "true or false", (v) => typeof v === "boolean") ?? false;
    const pixels = (key) => read(key, "a whole number of pixels from 1", (v) => Number.isInteger(v) && v > 0) ?? DEFAULTS[key];
    return {
        get pixelWidth() { return pixels("pixelWidth"); },
        get pixelHeight() { return pixels("pixelHeight"); },
        get fps() { return read("fps", "a number above 0", (v) => Number.isFinite(v) && v > 0) ?? DEFAULTS.fps; },
        get format() { return read("format", 'the name of a format, such as "mp4", "webm", "gif", "mov" or "png"', (v) => typeof v === "string" && v.trim() !== "") ?? DEFAULTS.format; },
        get transparent() { return flag("transparent") || this.background_opacity < 1; },
        get save_last_frame() { return flag("save_last_frame"); },
        get from_animation_number() { return read("from_animation_number", "a whole number from 0", (v) => Number.isInteger(v) && v >= 0); },
        get upto_animation_number() {
            const upto = read("upto_animation_number", "a whole number from 0, or -1 for the end", (v) => Number.isInteger(v) && v >= -1);
            return upto === -1 ? undefined : upto;
        },
        get output_dir() { return read("output_dir", "the path of a folder", (v) => typeof v === "string") ?? DEFAULTS.output_dir; },
        get renderer() { return read("renderer", '"canvas" or "webgl"', (v) => v === "canvas" || v === "webgl") ?? DEFAULTS.renderer; },
        get dry_run() { return flag("dry_run"); },
        get zero_pad() { return read("zero_pad", "a whole number from 0 to 20", (v) => Number.isInteger(v) && v >= 0 && v <= 20) ?? 6; },
        get output_file() { return read("output_file", "the path of a file", (v) => typeof v === "string") || undefined; },
        get background_opacity() { return read("background_opacity", "a number from 0 to 1", (v) => typeof v === "number" && v >= 0 && v <= 1) ?? 1; },
        get verbosity() { return (read("verbosity", `one of ${LOG_LEVELS.join(", ")}`, (v) => LOG_LEVELS.includes(String(v).toUpperCase())) ?? "INFO").toUpperCase(); },
        get progress_bar() { return read("progress_bar", '"none", "display" or "leave"', (v) => ["none", "display", "leave"].includes(v)) ?? "none"; },
        get log_to_file() { return flag("log_to_file"); },
        get log_dir() { return read("log_dir", "the path of a folder", (v) => typeof v === "string") || undefined; },
    };
}
/** Serialize the current default config to a JSON string (for `cfg` CLI). */
export function configToJSON(cfg = config) {
    return JSON.stringify(cfg, null, 2);
}
//# sourceMappingURL=_config.js.map