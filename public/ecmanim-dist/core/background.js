import { Color } from "./color.js";
/** The red, green and blue of a background colour, 0 to 255. Black for "transparent". */
export function backgroundRgb(background) {
    if (typeof background === "string" && background.trim().toLowerCase() === "transparent")
        return [0, 0, 0];
    const { r, g, b } = Color.parse(background ?? "#000000");
    return [r, g, b].map((v) => (Number.isFinite(v) ? Math.round(Math.max(0, Math.min(1, v)) * 255) : 0));
}
/** The alpha of a background colour, 0 to 1. Something that cannot be read as a colour counts as opaque. */
export function backgroundAlpha(background) {
    if (typeof background === "string" && background.trim().toLowerCase() === "transparent")
        return 0;
    const { a } = Color.parse(background ?? "#000000");
    return Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1;
}
//# sourceMappingURL=background.js.map