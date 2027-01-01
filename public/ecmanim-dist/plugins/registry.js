// The plugin registry. A plugin is anything with an `install(api)` method (or a
// bare function); `use()` runs it against the shared registry so it can add
// mobjects, animations, rate functions, colors, renderers, or scene types. This
// works identically in Node and the unbundled browser (no filesystem discovery).
import { logMessage } from "../core/log.js";
export class Registry {
    mobjects = new Map();
    animations = new Map();
    rateFunctions = new Map();
    /** Parameterized rate-function factories, e.g. registerRateFunctionFactory("backOut", overshoot => ...)
     *  resolved via running("backOut:2")-style colon-suffixed names (see rate_functions.ts). */
    rateFunctionFactories = new Map();
    colors = new Map();
    renderers = new Map();
    scenes = new Map();
    /** Named style/theme presets, extending core/presets.ts's built-in STYLE_PRESETS. */
    stylePresets = new Map();
    plugins = [];
    /** Base classes exposed to plugin authors so they can extend without deep imports. */
    bases = {};
    mapFor(kind) {
        switch (kind) {
            case "mobject": return this.mobjects;
            case "animation": return this.animations;
            case "rateFunction": return this.rateFunctions;
            case "color": return this.colors;
            case "renderer": return this.renderers;
            case "scene": return this.scenes;
        }
    }
    register(kind, name, value) {
        this.mapFor(kind).set(name, value);
        return this;
    }
    registerMobject(name, cls) { this.mobjects.set(name, cls); return this; }
    registerAnimation(name, cls) { this.animations.set(name, cls); return this; }
    registerRateFunction(name, fn) { this.rateFunctions.set(name, fn); return this; }
    registerRateFunctionFactory(name, factory) {
        this.rateFunctionFactories.set(name, factory);
        return this;
    }
    registerColor(name, value) { this.colors.set(name, value); return this; }
    registerRenderer(name, factory) { this.renderers.set(name, factory); return this; }
    registerScene(name, cls) { this.scenes.set(name, cls); return this; }
    registerStylePreset(name, preset) { this.stylePresets.set(name, preset); return this; }
    get(kind, name) { return this.mapFor(kind).get(name); }
    has(kind, name) { return this.mapFor(kind).has(name); }
    list(kind) { return [...this.mapFor(kind).keys()]; }
    /** Install a plugin (or bare install function). Chainable.
     *
     *  `install()` runs inside a try/catch: previously an uncaught throw
     *  propagated straight out with no indication of WHICH plugin failed --
     *  opaque, especially once several plugins are use()'d in sequence, and a
     *  throw took down the whole registration (any plugins after it in the
     *  same call chain never installed either). The failure is now
     *  attributed to the specific plugin (by name when the plugin provides
     *  one) and re-thrown as a new, clearer error -- fail LOUD rather than
     *  silently skip, since a plugin that can't install usually means real
     *  functionality is missing, and a caller deserves to know synchronously
     *  rather than discover it later as a mysterious "unknown mobject/
     *  animation" error far from the actual cause. */
    use(plugin) {
        const p = typeof plugin === "function" ? { install: plugin } : plugin;
        const label = p.name ? `"${p.name}"` : "(unnamed plugin)";
        try {
            p.install(this);
        }
        catch (err) {
            const message = `Plugin ${label} failed to install: ${err?.message ?? err}`;
            logMessage("ERROR", `[ecmanim plugins] ${message}`);
            throw new Error(message, { cause: err });
        }
        this.plugins.push(p);
        return this;
    }
}
/** The shared singleton registry. */
export const registry = new Registry();
/** Install a plugin against the shared registry. */
export function use(plugin) {
    return registry.use(plugin);
}
//# sourceMappingURL=registry.js.map