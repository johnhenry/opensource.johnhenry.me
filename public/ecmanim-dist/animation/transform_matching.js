// TransformMatchingShapes / TransformMatchingTex, ported from ManimCommunity's
// manim/animation/transform_matching_parts.py.
//
// These match submobjects between a source and a target by a "key", then:
//   - Transform each matched (source, target) pair,
//   - FadeOut source pieces with no match,
//   - FadeIn  target pieces with no match.
// The whole thing is assembled as an AnimationGroup so Scene.play drives it as
// one unit. Additive: imports from Animation.ts / composition.ts only.
import { Transform, FadeIn, FadeOut } from "./Animation.js";
import { FadeInFromPoint, FadeOutToPoint } from "./fading_extra.js";
import { MatchingGroup } from "./matching_group.js";
import { VGroup } from "../mobject/VMobject.js";
import { linear } from "./rate_functions.js";
// Round a number for stable hashing (manim hashes rounded point data).
function r(n) {
    return Math.round(n * 1000) / 1000;
}
// Is this mobject a MathTex-like object exposing addressable tex parts?
// (MathTex/Tex tag each part VGroup's tex via the parallel `_partTex` array.)
function isTexMobject(m) {
    return !!(m && Array.isArray(m.parts) && Array.isArray(m._partTex) && m.parts.length === m._partTex.length);
}
// The "pieces" of a mobject to match on. For MathTex-like objects the pieces
// are the addressable part VGroups; otherwise its submobjects (or itself).
export function piecesOf(mobject) {
    if (isTexMobject(mobject))
        return mobject.parts.slice();
    return mobject.submobjects && mobject.submobjects.length ? mobject.submobjects : [mobject];
}
// Ordered [key, part] pairs for a mobject: tex keys for MathTex, shape keys
// otherwise. This is the single source of truth both TransformMatchingTex and
// TransformMatchingShapes build on, so the two share matching logic.
function keyedPieces(mobject) {
    if (isTexMobject(mobject)) {
        return mobject.parts.map((p, i) => [String(mobject._partTex[i]), p]);
    }
    return piecesOf(mobject).map((p) => [shapeKey(p), p]);
}
// Public helper: for a MathTex return a Map from tex string -> part VGroup(s).
// When a tex key repeats, the value is the ordered list of parts sharing it;
// unique keys map to a single VGroup. Useful for authors and tests. For a
// non-tex mobject the keys are shape keys.
export function matchingParts(mobject) {
    const map = new Map();
    for (const [key, part] of keyedPieces(mobject)) {
        if (map.has(key)) {
            const cur = map.get(key);
            if (Array.isArray(cur))
                cur.push(part);
            else
                map.set(key, [cur, part]);
        }
        else {
            map.set(key, part);
        }
    }
    return map;
}
// Shape key: number of points plus rounded bounding-box size. Two pieces with
// the same key are treated as "the same shape" and get Transform-paired.
function shapeKey(piece) {
    const fam = piece.getFamily ? piece.getFamily() : [piece];
    let nPoints = 0;
    for (const m of fam)
        nPoints += m.points ? m.points.length : 0;
    let w = 0;
    let h = 0;
    if (piece.getWidth) {
        try {
            w = r(piece.getWidth());
            h = r(piece.getHeight());
        }
        catch {
            /* empty piece */
        }
    }
    return `${nPoints}|${w}|${h}`;
}
// Build the AnimationGroup of Transform / FadeIn / FadeOut pieces given the
// ordered [key, piece] lists of source and target. Parts sharing a key are
// paired in order; keyMap forces a source-key -> target-key mapping; leftovers
// fade (or, with transformMismatches, transform by position order).
//
// This is the shared core: TransformMatchingTex feeds it tex-keyed pieces,
// TransformMatchingShapes feeds it shape-keyed pieces.
export function buildMatchingFromKeyed(sourceKeyed, targetKeyed, config) {
    const whole = { ...config, lagRatio: 0 }; // `lagRatio` is that of the group: one pair after the other
    const fadeMismatches = config.fadeTransformMismatches ?? true;
    const transformMismatches = config.transformMismatches ?? false;
    const keyMap = config.keyMap ?? {};
    const targetPieces = targetKeyed.map(([, p]) => p);
    // Index target pieces by key (in order; a repeated key keeps a FIFO bucket
    // so repeats pair source-order to target-order).
    const targetByKey = new Map();
    for (const [k, tp] of targetKeyed) {
        if (!targetByKey.has(k))
            targetByKey.set(k, []);
        targetByKey.get(k).push(tp);
    }
    const anims = [];
    const matchedTargets = new Set();
    const unmatchedSources = [];
    for (const [rawKey, sp] of sourceKeyed) {
        const key = keyMap[rawKey] ?? rawKey;
        const bucket = targetByKey.get(key);
        if (bucket && bucket.length) {
            const tp = bucket.shift();
            matchedTargets.add(tp);
            anims.push(new Transform(sp, tp, whole));
        }
        else {
            unmatchedSources.push(sp);
        }
    }
    const unmatchedTargets = targetPieces.filter((tp) => !matchedTargets.has(tp));
    if (transformMismatches && unmatchedSources.length && unmatchedTargets.length) {
        // Transform the leftover source group into the leftover target group.
        const n = Math.min(unmatchedSources.length, unmatchedTargets.length);
        for (let i = 0; i < n; i++) {
            anims.push(new Transform(unmatchedSources[i], unmatchedTargets[i], whole));
        }
        // Any surplus still fades.
        if (fadeMismatches) {
            for (let i = n; i < unmatchedSources.length; i++)
                anims.push(new FadeOut(unmatchedSources[i], whole));
            for (let i = n; i < unmatchedTargets.length; i++)
                anims.push(new FadeIn(unmatchedTargets[i], config));
        }
    }
    else if (fadeMismatches) {
        for (const sp of unmatchedSources)
            anims.push(new FadeOut(sp, whole));
        for (const tp of unmatchedTargets)
            anims.push(new FadeIn(tp, config));
    }
    return anims;
}
// Back-compat wrapper: match by an explicit key function over piecesOf().
function buildMatching(mobject, target, keyFn, config) {
    const src = piecesOf(mobject).map((p) => [keyFn(p), p]);
    const tgt = piecesOf(target).map((p) => [keyFn(p), p]);
    return buildMatchingFromKeyed(src, tgt, config);
}
// Match by shape (point count + bounding-box size).
export class TransformMatchingShapes extends MatchingGroup {
    constructor(mobject, target, config = {}) {
        const anims = buildMatchingFromKeyed(piecesOf(mobject).map((p) => [shapeKey(p), p]), piecesOf(target).map((p) => [shapeKey(p), p]), config);
        super(mobject, target, anims, config);
        this.introducer = true;
        this.remover = true;
        this.rateFunc = linear; // the parts have the caller's
    }
}
// Match by tex-part string when both are MathTex-like (expose `.parts` +
// `._partTex`), else fall back to shape matching. When the mobjects expose
// part-level tex, whole parts are keyed and paired by their tex string:
//   - same tex key in both        -> Transform (in order if a key repeats)
//   - keyMap { source: target }   -> Transform the forced pair
//   - source-only leftovers       -> FadeOut (or transform, see config)
//   - target-only leftovers       -> FadeIn
// Assembled as an AnimationGroup that is both introducer and remover.
export class TransformMatchingTex extends MatchingGroup {
    constructor(mobject, target, config = {}) {
        let anims;
        if (isTexMobject(mobject) && isTexMobject(target)) {
            anims = buildMatchingFromKeyed(keyedPieces(mobject), keyedPieces(target), config);
        }
        else {
            // Not MathTex-like: degrade gracefully to shape matching.
            anims = buildMatching(mobject, target, shapeKey, config);
        }
        super(mobject, target, anims, config);
        this.introducer = true;
        this.remover = true;
        this.rateFunc = linear; // the parts have the caller's
    }
}
function symbolsOf(mobject) {
    const chars = mobject?.chars?.submobjects;
    const source = mobject?._charSource;
    if (chars?.length && Array.isArray(source) && source.length === chars.length) {
        const text = mobject._plainText;
        return chars
            .map((mob, i) => ({ mob, char: text.slice(source[i], source[i + 1] ?? text.length) }))
            .filter((s) => s.mob.points?.length > 0);
    }
    return mobject.getFamily().filter((m) => m._isText || m.points?.length > 0).map((mob) => ({ mob, char: mob._isText && !mob.points?.length ? String(mob.text ?? "") : null }));
}
// A number per symbol, the same for symbols that look the same: by character
// when both sides are text, else by outline, whatever its size and place.
function symbolClasses(symbols) {
    const byText = symbols.every((s) => s.char !== null);
    const chars = new Map();
    const outlines = new Map(); // by number of points
    let next = 0;
    return symbols.map(({ mob, char }) => {
        if (byText || char !== null && !mob.points?.length) {
            if (!chars.has(char))
                chars.set(char, next++);
            return chars.get(char);
        }
        const points = mob.points ?? [];
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const [x, y] of points) {
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y);
        }
        const size = Math.max(x1 - x0, y1 - y0) || 1;
        const shape = points.flatMap(([x, y]) => [(x - x0) / size, (y - y0) / size]);
        const known = outlines.get(points.length) ?? [];
        outlines.set(points.length, known);
        const same = known.find((k) => k.shape.every((v, i) => Math.abs(v - shape[i]) < 1e-3));
        if (same)
            return same.id;
        known.push({ id: next, shape });
        return next++;
    });
}
// The symbols of each occurrence of `key`: of a substring of a Text, or of the
// MathTex parts whose TeX it is.
function occurrences(mobject, symbols, key) {
    if (!key)
        return [];
    let groups = [];
    if (isTexMobject(mobject)) {
        groups = mobject.parts
            .filter((_, i) => String(mobject._partTex[i]).trim() === key.trim())
            .map((p) => p.getFamily());
    }
    else if (Array.isArray(mobject?._charSource) && typeof mobject._plainText === "string") {
        const chars = mobject.chars.submobjects;
        for (let at = mobject._plainText.indexOf(key); at >= 0; at = mobject._plainText.indexOf(key, at + key.length)) {
            groups.push(chars.filter((_, i) => mobject._charSource[i] >= at && mobject._charSource[i] < at + key.length));
        }
    }
    return groups.map((mobs) => indicesIn(symbols, new Set(mobs))).filter((g) => g.length > 0);
}
function indicesIn(symbols, mobs) {
    return symbols.flatMap((s, i) => (mobs.has(s.mob) ? [i] : []));
}
/** Pairs of runs of symbols, as indices: the given ones, then the longest common run again and again. */
function matchRuns(a, b, given) {
    const runs = [];
    const freeA = a.map(() => true), freeB = b.map(() => true);
    const take = (from, to) => {
        if (!from.length || !to.length || !from.every((i) => freeA[i]) || !to.every((j) => freeB[j]))
            return;
        runs.push([from, to]);
        for (const i of from)
            freeA[i] = false;
        for (const j of to)
            freeB[j] = false;
    };
    for (const [from, to] of given)
        take(from, to);
    const range = (start, n) => Array.from({ length: n }, (_, k) => start + k);
    for (let longest = Infinity; longest > 1;) {
        // length[j]: how long the common run ending at a[i], b[j] is.
        let length = new Uint32Array(b.length + 1);
        let best = 0, endA = 0, endB = 0;
        for (let i = 0; i < a.length; i++) {
            const row = new Uint32Array(b.length + 1);
            if (freeA[i]) {
                for (let j = 0; j < b.length; j++) {
                    if (!freeB[j] || a[i] !== b[j])
                        continue;
                    row[j + 1] = length[j] + 1;
                    if (row[j + 1] > best) {
                        best = row[j + 1];
                        endA = i + 1;
                        endB = j + 1;
                    }
                }
            }
            length = row;
        }
        longest = best;
        if (best > 1)
            take(range(endA - best, best), range(endB - best, best));
    }
    // Only single symbols are left to pair, first come, first served.
    for (let i = 0; i < a.length; i++) {
        const j = freeA[i] ? b.findIndex((id, k) => freeB[k] && id === a[i]) : -1;
        if (j >= 0)
            take([i], [j]);
    }
    return runs;
}
/**
 * ManimGL's `TransformMatchingStrings`: turn one text or formula into another
 * by moving the runs of symbols they have in common. The longest common run is
 * paired first, then the longest of what is left, and so on. Symbols only in
 * the source shrink into the target's centre; symbols only in the target grow
 * out of the source's centre. Afterwards the target is in the scene in the
 * place of the source, and the source looks as it did before.
 *
 * For a `Text`, symbols are its characters. For a `MathTex` they are glyphs
 * compared by outline at any size, so parts need no isolating, unlike in
 * {@link TransformMatchingTex}.
 *
 * ```ts
 * await scene.play(new TransformMatchingStrings(new Text("the morse code"), new Text("here come dots")));
 * await scene.play(new TransformMatchingStrings(eq1, eq2, { keyMap: { a: "c" }, pathArc: Math.PI / 2 }));
 * ```
 */
export class TransformMatchingStrings extends MatchingGroup {
    _pairing;
    constructor(source, target, config = {}) {
        const { matchedKeys = [], keyMap = {}, matchedPairs = [], lagRatio, timeSpan, runTime, ...each } = config;
        const from = symbolsOf(source), to = symbolsOf(target);
        const classes = symbolClasses([...from, ...to]);
        const given = matchedPairs.map(([a, b]) => [indicesIn(from, new Set(a.getFamily())), indicesIn(to, new Set(b.getFamily()))]);
        for (const [key1, key2] of [...Object.entries(keyMap), ...matchedKeys.map((k) => [k, k])]) {
            const starts = occurrences(source, from, key1), ends = occurrences(target, to, key2);
            for (let i = 0; i < Math.min(starts.length, ends.length); i++)
                given.push([starts[i], ends[i]]);
        }
        const runs = matchRuns(classes.slice(0, from.length), classes.slice(from.length), given);
        const child = { ...each, runTime };
        const anims = [];
        for (const [a, b] of runs) {
            if (a.length === b.length) {
                const start = new VGroup(), end = new VGroup();
                for (const i of a)
                    start.submobjects.push(from[i].mob);
                for (const j of b)
                    end.submobjects.push(to[j].mob);
                anims.push(new Transform(start, end, child));
            }
            else {
                // Another number of symbols: each goes to the one at the same place in the other run.
                const n = Math.max(a.length, b.length);
                for (let k = 0; k < Math.min(a.length, b.length); k++)
                    anims.push(new Transform(from[a[k]].mob, to[b[k]].mob, child));
                for (let k = b.length; k < n; k++) {
                    if (k < a.length)
                        anims.push(new FadeOutToPoint(from[a[k]].mob, to[b[b.length - 1]].mob.getCenter(), child));
                }
                for (let k = a.length; k < n; k++) {
                    if (k < b.length)
                        anims.push(new FadeInFromPoint(to[b[k]].mob, from[a[a.length - 1]].mob.getCenter(), child));
                }
            }
        }
        const usedFrom = new Set(runs.flatMap(([a]) => a)), usedTo = new Set(runs.flatMap(([, b]) => b));
        from.forEach((s, i) => { if (!usedFrom.has(i))
            anims.push(new FadeOutToPoint(s.mob, target.getCenter(), child)); });
        to.forEach((s, j) => { if (!usedTo.has(j))
            anims.push(new FadeInFromPoint(s.mob, source.getCenter(), child)); });
        super(source, target, anims, { lagRatio, timeSpan, runTime });
        this._pairing = JSON.stringify([runs, each.pathArc]);
    }
    // The scene's cache key does not see where the symbols go.
    _hashExtra() {
        const drawn = this._target.getFamily().map((m) => [m.fillColor?.toHex?.(), (m.points ?? []).map((p) => p.map((v) => Math.round(v * 1000)))]);
        let hash = 0x811c9dc5;
        for (const c of JSON.stringify(drawn))
            hash = Math.imul(hash ^ c.charCodeAt(0), 0x01000193) >>> 0;
        return `${super._hashExtra()}:${this._pairing}:${hash.toString(16)}`;
    }
}
//# sourceMappingURL=transform_matching.js.map