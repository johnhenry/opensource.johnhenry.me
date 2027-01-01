// Debug helpers: indexLabels, familyTree and printFamily.
// Ports of Manim CE manim/utils/debug.py (index_labels, print_family).
import { VGroup } from "./VMobject.js";
import { Text } from "./text/Text.js";
import { RasterInteger } from "./value_tracker.js";
/**
 * Manim CE `index_labels(mobject, label_height, background_stroke_width,
 * background_stroke_color, **kwargs)`: a `VGroup` holding one small number
 * per submobject of `mobject`, each centred on its submobject, so you can see
 * which index is which (for example the glyphs of a `MathTex` before
 * `TransformMatchingTex`, or the parts of an SVG). `labels.submobjects[i]`
 * labels `mobject.submobjects[i]`. Other options are passed to each label's
 * constructor (`color`, `font`, ...).
 */
export function indexLabels(mobject, options = {}) {
    const { labelHeight = 0.15, backgroundStrokeWidth = 5, backgroundStrokeColor = "#000000", raster = false, ...labelConfig } = options;
    const labels = new VGroup();
    mobject.submobjects.forEach((submob, n) => {
        let label;
        if (raster) {
            label = new RasterInteger(n, labelConfig);
        }
        else {
            const text = new Text(String(n), labelConfig);
            text.setBackgroundStroke({ color: backgroundStrokeColor, width: backgroundStrokeWidth });
            label = text;
        }
        const height = label.getHeight();
        if (height > 0 && labelHeight > 0)
            label.scale(labelHeight / height);
        label.moveTo(submob.getCenter());
        labels.add(label);
    });
    return labels;
}
/**
 * The family of `mobject` as an indented outline, one line per mobject: its
 * index in its parent, its class, its `name` when that differs from the
 * class, and how many submobjects it has. `printFamily` prints this string.
 *
 * ```
 * VGroup (2 submobjects)
 *   [0] Circle
 *   [1] VGroup "pair" (2 submobjects)
 *     [0] Square
 *     [1] Dot
 * ```
 */
export function familyTree(mobject, options = {}) {
    const indent = options.indent ?? "  ";
    const lines = [];
    const seen = new Set();
    const visit = (mob, depth, index) => {
        const cls = mob.constructor?.name || "Mobject";
        const name = mob.name && mob.name !== cls ? ` ${JSON.stringify(mob.name)}` : "";
        const n = mob.submobjects.length;
        const count = n ? ` (${n} submobject${n === 1 ? "" : "s"})` : "";
        const prefix = indent.repeat(depth) + (index == null ? "" : `[${index}] `);
        if (seen.has(mob)) {
            lines.push(`${prefix}${cls}${name} (already listed)`);
            return;
        }
        seen.add(mob);
        lines.push(`${prefix}${cls}${name}${count}`);
        mob.submobjects.forEach((sub, i) => visit(sub, depth + 1, i));
    };
    visit(mobject, 0, null);
    return lines.join("\n");
}
/** Manim's `print_family(mobject)`: log {@link familyTree} to the console. Returns the string it printed. */
export function printFamily(mobject, options = {}) {
    const tree = familyTree(mobject, options);
    console.log(tree);
    return tree;
}
//# sourceMappingURL=debug.js.map