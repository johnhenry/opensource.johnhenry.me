// Vectorized text: real glyph OUTLINES as cubic-Bezier VMobjects (via
// opentype.js), so Write traces the letterforms and Transform morphs them into
// other shapes — unlike the raster canvas Text. Each glyph becomes a VMobject
// submobject of a VGroup.
//
// Node: a system font is auto-resolved via fontconfig. Browser: preload a font
// with `await setDefaultFont(urlOrArrayBuffer)` (or pass config.font as an
// opentype Font).
// opentype.js is imported lazily (only when parsing a font) so that importing
// this module — and thus the whole library — never requires a bare "opentype.js"
// specifier to resolve in an unbundled browser. Font *usage* (charToGlyph etc.)
// is all methods on an already-parsed Font object, needing no module reference.
import { VGroup } from "./VMobject.js";
import { Color } from "../core/color.js";
import { buildGlyphRun, UNITS_PER_WORLD } from "./text_shaping.js";
let _defaultFont = null;
let _nodeAutoLoader = null;
let _nodeAutoLoadAttempted = false;
export function registerNodeFontAutoLoader(fn) {
    _nodeAutoLoader = fn;
}
export function getDefaultFont() {
    if (_defaultFont == null && !_nodeAutoLoadAttempted && _nodeAutoLoader) {
        _nodeAutoLoadAttempted = true;
        try {
            _nodeAutoLoader(); // sets _defaultFont itself via setDefaultFontSync()
        }
        catch {
            // No system font available -- callers fall back to the raster/estimate path.
        }
    }
    return _defaultFont;
}
// opentype.js is CJS under Node (`default` is the API) but its ESM build, which
// browser importmaps and bundlers pick, has named exports and no default.
async function loadOpentype() {
    const mod = await import("opentype.js");
    return mod.default ?? mod;
}
// Preload a font for the browser (or override the default in Node).
//   await setDefaultFont("/fonts/Inter.ttf")
export async function setDefaultFont(source) {
    if (typeof source === "string") {
        const opentype = await loadOpentype();
        const buf = await fetch(source).then((r) => r.arrayBuffer());
        _defaultFont = opentype.parse(buf);
        // Stash the raw bytes for the optional HarfBuzz shaping backend (see
        // fonts-node.ts's loadVectorFontSync for the Node-side equivalent).
        _defaultFont._rawFontBytes = buf;
    }
    else if (source instanceof ArrayBuffer) {
        const opentype = await loadOpentype();
        _defaultFont = opentype.parse(source);
        _defaultFont._rawFontBytes = source;
    }
    else {
        _defaultFont = source; // already a parsed opentype.Font -- no raw bytes available
    }
    return _defaultFont;
}
export function setDefaultFontSync(font) {
    _defaultFont = font;
    return font;
}
// --- font registry (#137) ---------------------------------------------------
// A family-name -> parsed-font map. `Text` / `VText` / `VectorDecimalNumber`
// resolve a STRING `font` through it; a name that is not registered behaves
// exactly as before (the default font). This registry is vector-only: it knows
// nothing about a canvas. The Node entry's `registerFont` adds the canvas
// registration on top, so raster text uses the same family name.
const _fontRegistry = new Map();
const familyKey = (family) => family.trim().toLowerCase();
function checkFamily(family, fn) {
    if (typeof family !== "string" || family.trim() === "")
        throw new TypeError(`${fn}: family must be a non-empty string`);
    return family.trim();
}
/**
 * Register an already parsed opentype.js font under a family name
 * (case-insensitive). Registering the same name again replaces the font.
 * Mobjects built before the call keep the font they were built with.
 */
export function registerFontSync(font, family) {
    const name = checkFamily(family, "registerFontSync");
    if (font == null || typeof font !== "object" || typeof font.charToGlyph !== "function") {
        throw new TypeError("registerFontSync: expected a parsed opentype.js font (use `await registerFont(source, family)` for a URL or bytes)");
    }
    _fontRegistry.set(familyKey(name), { family: name, font });
    return font;
}
/**
 * Load a font and register it under a family name, so `new Text("hi", { font:
 * family })` draws with it. `source` is a URL (fetched), an `ArrayBuffer` /
 * typed array of font bytes, or an already parsed opentype.js font. Vector text
 * only; in Node import `registerFont` from `@johnhenry/ecmanim/node` instead,
 * which also accepts a file path and registers the family with the canvas.
 */
export async function registerFont(source, family) {
    const name = checkFamily(family, "registerFont");
    let font;
    if (typeof source === "string" || source instanceof ArrayBuffer || ArrayBuffer.isView(source)) {
        const opentype = await loadOpentype();
        let bytes;
        if (typeof source === "string")
            bytes = await fetch(source).then((r) => r.arrayBuffer());
        else if (source instanceof ArrayBuffer)
            bytes = source;
        else
            bytes = source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
        font = opentype.parse(bytes);
        font._rawFontBytes = bytes;
    }
    else {
        font = source;
    }
    return registerFontSync(font, name);
}
/** The font registered under `family` (case-insensitive), or undefined. */
export function getRegisteredFont(family) {
    return typeof family === "string" ? _fontRegistry.get(familyKey(family))?.font : undefined;
}
/** The names given to `registerFont`, in alphabetical order (Manim's `Text.font_list()`, but only for registered fonts). */
export function fontList() {
    return [..._fontRegistry.values()].map((f) => f.family).sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1));
}
/** Remove a registered family. Returns whether it was registered. */
export function unregisterFont(family) {
    return typeof family === "string" ? _fontRegistry.delete(familyKey(family)) : false;
}
export class VText extends VGroup {
    text;
    fontSize;
    constructor(text = "", config = {}) {
        super();
        this.text = String(text);
        this.fontSize = config.fontSize ?? 0.7; // world cap-height-ish
        // A string names a registered family (#137); anything else is used as is.
        const font = (typeof config.font === "string" ? getRegisteredFont(config.font) ?? config.font : config.font) ?? _defaultFont;
        if (!font) {
            throw new Error("VText needs a font. In the browser call `await setDefaultFont(url)` first; " +
                "in Node a system font is auto-loaded via fontconfig (is one installed?).");
        }
        this.fillColor = Color.parse(config.color ?? config.fillColor ?? "#FFFFFF");
        this.strokeColor = Color.parse(config.strokeColor ?? config.color ?? "#FFFFFF");
        this._buildGlyphs(font, config);
        this.setStyle({
            fillColor: this.fillColor,
            fillOpacity: config.fillOpacity ?? 1,
            strokeColor: this.strokeColor,
            strokeWidth: config.strokeWidth ?? 0,
            strokeOpacity: config.strokeOpacity ?? (config.strokeWidth ? 1 : 0),
        });
        if (config.point)
            this.moveTo(config.point);
        else
            this.center();
    }
    _buildGlyphs(font, config) {
        const px = UNITS_PER_WORLD;
        const scaleToWorld = this.fontSize / px * 1.4; // approx cap-height mapping
        // Iterate by grapheme cluster with charToGlyph per code point (avoids GSUB
        // shaping, which opentype.js does not fully support for some fonts). One
        // VMobject per cluster (base glyph + any combining marks merged together).
        const { entries } = buildGlyphRun(this.text, { font, px, scaleToWorld });
        for (const entry of entries) {
            const mob = entry.mob;
            mob.fillColor = Color.parse(this.fillColor);
            mob.strokeColor = Color.parse(this.strokeColor);
            mob.fillOpacity = config.fillOpacity ?? 1;
            mob.strokeWidth = config.strokeWidth ?? 0;
            mob.strokeOpacity = config.strokeOpacity ?? (config.strokeWidth ? 1 : 0);
            if (mob.points.length)
                this.add(mob);
        }
    }
    setStyle(style) {
        for (const g of this.submobjects)
            g.setStyle(style);
        return this;
    }
}
export function setStyle() { }
//# sourceMappingURL=vectorized_text.js.map