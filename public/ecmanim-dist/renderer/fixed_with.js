// Highlights (Circumscribe, Flash and the like) drawn about a mobject that a 3D
// scene keeps flat on the screen, or about a part of one. A label with a fixed
// orientation is placed as one, by its own centre (#482), so what is drawn about
// a glyph of it has to be placed by the same centre, else it sits beside it (#496).
import { partsDrawn } from "../core/drawn_parts.js";
/** By highlight: the mobject it is drawn about. A copy of the highlight does not have it. */
const targets = new WeakMap();
/** Place `highlight` on the screen as `target` is, also when only a group around `target` is fixed. */
export function fixWith(highlight, target) { targets.set(highlight, target); }
export const isFixedWith = (highlight) => targets.has(highlight);
/** The place of each highlight in the tree that is drawn about something in the tree. Null when there is none. */
export function highlightPlaces(mobjects) {
    const highlights = [];
    const find = (m) => {
        if (targets.has(m))
            highlights.push(m);
        for (const s of partsDrawn(m))
            find(s);
    };
    for (const m of mobjects)
        find(m);
    if (!highlights.length)
        return null;
    const places = new Map();
    const walk = (m, frame, label) => {
        const f = frame || !!m._fixedInFrame, l = label ?? (m._fixedOrientation ? m : null);
        if (f || l)
            places.set(m, { frame: f, label: l });
        for (const s of partsDrawn(m))
            walk(s, f, l);
    };
    for (const m of mobjects)
        walk(m, false, null);
    const out = new Map();
    for (const h of highlights) {
        const place = places.get(targets.get(h));
        if (place)
            out.set(h, place);
    }
    return out;
}
//# sourceMappingURL=fixed_with.js.map