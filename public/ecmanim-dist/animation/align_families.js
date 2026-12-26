// Two families of different shape, made the same shape so that Transform can
// morph them member by member (Manim CE 0.22.1's Mobject.align_data, without
// the points).
import { Color } from "../core/color.js";
const drawn = (m) => m.points.length > 0;
/** Whether every member can be copied and morphed by its points. */
function isVectorFamily(root) {
    return root.getFamily().every((m) => typeof m.alignPointsWith === "function" && !m._isText && !m._isImage && !m._isParticles && !m._isDotCloud);
}
/** Two mobjects whose `interpolate()` pairs their children itself (VectorDecimalNumber: digits fade in place). */
const pairThemselves = (a, b) => a._pairsOwnChildren === true && b._pairsOwnChildren === true;
function sameShape(a, b) {
    return pairThemselves(a, b) || drawn(a) === drawn(b) && a.submobjects.length === b.submobjects.length &&
        a.submobjects.every((m, i) => sameShape(m, b.submobjects[i]));
}
function invisible(m) {
    for (const part of m.getFamily())
        part.fillOpacity = part.strokeOpacity = part.backgroundStrokeOpacity = 0;
    return m;
}
/** A mobject with an outline and one without: the outline becomes the first child. */
function pushIntoChildren(m) {
    const kids = m.submobjects;
    const outline = alone(m);
    m.points = [];
    m.subpathStarts = [];
    m.submobjects = [outline, ...kids];
}
/** `m` on its own, without its children. */
function alone(m) {
    const kids = m.submobjects;
    m.submobjects = [];
    try {
        return m.copy();
    }
    finally {
        m.submobjects = kids;
    }
}
const firstDrawn = (m) => m.getFamily().find(drawn);
/**
 * An invisible stand-in for `like`, with the same family, that looks like `m`.
 * Where `m` has fewer parts than `like` it uses them several times, and where
 * it has more it leaves some out (CE copies them all: a group of 400 dots, put
 * in for each of 120 single dots, would become 48,000 members).
 */
function standIn(m, like) {
    let made;
    if (drawn(like)) {
        const model = firstDrawn(m);
        made = alone(model ?? like);
        if (!model) {
            made.points = [[...like.points[0]]];
            made.subpathStarts = [0];
        }
    }
    else
        made = alone(like);
    const kids = m.submobjects, count = like.submobjects.length;
    made.submobjects = like.submobjects.map((part, i) => standIn(kids.length ? kids[Math.floor((i * kids.length) / count)] : m, part));
    return invisible(made);
}
/** For each of `count` children, which of the `have` it comes from, and whether it is that one itself or a stand-in. */
function spread(have, count) {
    if (have >= count)
        return Array.from({ length: have }, (_, i) => [i, true]);
    let last = -1;
    return Array.from({ length: count }, (_, i) => {
        const from = Math.floor((i * have) / count), itself = have > 0 && from !== last;
        last = from;
        return [from, itself];
    });
}
/** Give `m` as many children as `like` has. The new ones are invisible, and between the old ones. */
function growLike(m, like) {
    const kids = m.submobjects, wanted = like.submobjects;
    if (kids.length >= wanted.length)
        return;
    const point = kids.length ? null : pointOf(m);
    m.submobjects = spread(kids.length, wanted.length).map(([from, itself], i) => (itself ? kids[from] : standIn(point ?? kids[from], wanted[i])));
}
/** A point in the middle of `m`: what grows out of a mobject without children. */
function pointOf(m) {
    const at = drawn(m) ? m.getCenter() : [0, 0, 0];
    const point = alone(m);
    point.points = [[...at]];
    point.subpathStarts = [0];
    return point;
}
const SMOOTH = ["opacity", "backgroundStrokeOpacity", "backgroundStrokeWidth"];
const SWITCHED = ["lineJoin", "lineCap", "miterLimit", "fillRule", "zIndex"];
function setOrClear(m, key, value) {
    if (value === undefined)
        delete m[key];
    else
        m[key] = value;
}
function walk(live, start, target) {
    if (pairThemselves(start, target))
        return;
    if (drawn(start) && !drawn(target)) {
        pushIntoChildren(live);
        pushIntoChildren(start);
    }
    else if (drawn(target) && !drawn(start))
        pushIntoChildren(target);
    const from = start.submobjects.length, to = target.submobjects.length;
    const added = spread(from, to).map(([, itself]) => !itself);
    growLike(live, target);
    growLike(start, target);
    growLike(target, start);
    for (let i = 0; i < start.submobjects.length; i++) {
        const a = start.submobjects[i], b = target.submobjects[i];
        if (!added[i]) {
            walk(live.submobjects[i], a, b);
            continue;
        }
        // A new part has these from the target at once: it cannot be seen yet.
        const parts = a.getFamily(), wanted = b.getFamily();
        parts.forEach((m, k) => {
            for (const key of ["opacity", "backgroundStrokeWidth", "backgroundStrokeColor", "strokeDash", ...SWITCHED])
                setOrClear(m, key, wanted[k][key]);
        });
    }
}
/**
 * Give `live`, its copy `start` and `target` families of one shape. Members
 * that one side lacks are added to it, invisible. Families that have the same
 * shape already, and ones with members that are not vector outlines (raster
 * text, images), are left alone. `live` keeps the members it gets, as in CE.
 * Returns whether the families were changed; `blendRest` is needed then.
 */
export function alignFamilies(live, start, target) {
    if (sameShape(start, target))
        return false;
    if (!isVectorFamily(start) || !isVectorFamily(target))
        return false;
    walk(live, start, target);
    return true;
}
/** What `interpolate()` leaves out, for families that were aligned: at the end every member has the look of its counterpart. */
export function blendRest(live, start, target, alpha) {
    const members = live.getFamily(), from = start.getFamily(), to = target.getFamily();
    if (members.length !== from.length || from.length !== to.length)
        return; // members that pair their children themselves
    const share = Math.max(0, Math.min(1, alpha));
    members.forEach((m, k) => {
        const a = from[k], b = to[k];
        for (const key of SMOOTH)
            m[key] = share === 1 ? b[key] : a[key] + (b[key] - a[key]) * share;
        m.backgroundStrokeColor = Color.lerp(a.backgroundStrokeColor, b.backgroundStrokeColor, share);
        for (const key of SWITCHED)
            setOrClear(m, key, (share === 1 ? b : a)[key]);
    });
}
//# sourceMappingURL=align_families.js.map