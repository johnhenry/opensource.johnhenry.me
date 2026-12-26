// Curve-preserving boolean operations (`{ curves: true }` in boolean_ops.ts).
//
// The clipping itself is still polygon-clipping, on outlines sampled finely
// enough (adaptively) to get the topology right. Every edge of its result lies
// on a chord of one input curve, so each run of edges is then fitted with the
// piece of that curve it came from: the same cubic over a shorter parameter
// range, which is exact. Where two curves cross, the corner is moved from the
// crossing of the chords to the crossing of the curves.
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
// Distance from p to segment ab, and where along it (0..1) the nearest point is.
function toSegment(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy;
    const u = len2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
    return [Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy), u];
}
// The cubic's blossom: control points of its piece over [s, t] are
// (s,s,s) (s,s,t) (s,t,t) (t,t,t), for s < t and s > t alike.
function blossom(c, u, v, w) {
    const [a, b, d, e] = c.p;
    const ab = mix(a, b, u), bd = mix(b, d, u), de = mix(d, e, u);
    return mix(mix(ab, bd, v), mix(bd, de, v), w);
}
const pointAt = (c, t) => (c.line ? mix(c.p[0], c.p[3], t) : blossom(c, t, t, t));
function tangentAt(c, t) {
    if (c.line)
        return [c.p[3][0] - c.p[0][0], c.p[3][1] - c.p[0][1]];
    const a = blossom(c, 0, t, t), b = blossom(c, 1, t, t);
    return [3 * (b[0] - a[0]), 3 * (b[1] - a[1])];
}
// Parameters 0..1 at which to sample `c` so no chord is further than `tol` from it.
function sampleParams(c, tol) {
    if (c.line)
        return [0, 1];
    const out = [0];
    const visit = (s, t, depth) => {
        const a = pointAt(c, s), b = pointAt(c, t);
        const off = Math.max(toSegment(blossom(c, s, s, t), a, b)[0], toSegment(blossom(c, s, t, t), a, b)[0]);
        if (off <= tol || depth >= 14) {
            out.push(t);
            return;
        }
        const m = (s + t) / 2;
        visit(s, m, depth + 1);
        visit(m, t, depth + 1);
    };
    visit(0, 1, 0);
    return out;
}
// Chords bucketed on a uniform grid, to look one up by position.
class ChordIndex {
    chords = [];
    cells = new Map();
    n;
    size;
    min;
    eps;
    constructor(min, extent, chords, eps) {
        this.min = min;
        this.eps = eps;
        this.n = Math.max(1, Math.min(256, Math.ceil(Math.sqrt(chords.length))));
        this.size = (extent * (1 + 1e-6)) / this.n;
        for (const c of chords)
            this._add(c);
    }
    _cell(v, axis) {
        return Math.max(0, Math.min(this.n - 1, Math.floor((v - this.min[axis]) / this.size)));
    }
    _each(a, b, visit) {
        const e = this.eps;
        const x0 = this._cell(Math.min(a[0], b[0]) - e, 0), x1 = this._cell(Math.max(a[0], b[0]) + e, 0);
        const y0 = this._cell(Math.min(a[1], b[1]) - e, 1), y1 = this._cell(Math.max(a[1], b[1]) + e, 1);
        for (let x = x0; x <= x1; x++)
            for (let y = y0; y <= y1; y++)
                visit(x * this.n + y);
    }
    _add(c) {
        const id = this.chords.push(c) - 1;
        this._each(c.a, c.b, (k) => {
            const list = this.cells.get(k);
            if (list)
                list.push(id);
            else
                this.cells.set(k, [id]);
        });
    }
    /** The chord both `a` and `b` lie on; among equals, one of `prefer`'s curve. */
    covering(a, b, prefer) {
        let best = null, bestScore = Infinity;
        const m = mix(a, b, 0.5);
        this._each(m, m, (k) => {
            for (const id of this.cells.get(k) ?? []) {
                const c = this.chords[id];
                const da = toSegment(a, c.a, c.b)[0], db = toSegment(b, c.a, c.b)[0];
                if (da > this.eps || db > this.eps)
                    continue;
                const score = da + db - (c.curve === prefer ? this.eps : 0);
                if (score < bestScore) {
                    bestScore = score;
                    best = c;
                }
            }
        });
        return best;
    }
    /** Chord ends strictly inside segment ab, in order from a to b. */
    endsOn(a, b) {
        const found = [];
        this._each(a, b, (k) => {
            for (const id of this.cells.get(k) ?? []) {
                for (const p of [this.chords[id].a, this.chords[id].b]) {
                    if (dist(p, a) <= this.eps || dist(p, b) <= this.eps)
                        continue;
                    const [d, u] = toSegment(p, a, b);
                    if (d <= this.eps)
                        found.push([u, p]);
                }
            }
        });
        found.sort((x, y) => x[0] - y[0]);
        return found.map(([, p]) => p).filter((p, i, list) => i === 0 || dist(p, list[i - 1]) > this.eps);
    }
}
// The crossing of curves A and B nearest to parameters (u, v), by Newton's method.
function crossing(A, B, u, v, extent) {
    for (let i = 0; i < 30; i++) {
        const a = pointAt(A, u), b = pointAt(B, v);
        const fx = a[0] - b[0], fy = a[1] - b[1];
        if (Math.hypot(fx, fy) <= 1e-13 * extent)
            return { u, v, p: a };
        const da = tangentAt(A, u), db = tangentAt(B, v);
        const det = da[1] * db[0] - da[0] * db[1];
        if (Math.abs(det) <= 1e-9 * Math.hypot(da[0], da[1]) * Math.hypot(db[0], db[1]))
            return null;
        u += (fx * db[1] - fy * db[0]) / det;
        v += (fx * da[1] - fy * da[0]) / det;
        if (!(Math.abs(u) < 1e6 && Math.abs(v) < 1e6))
            return null;
    }
    return null;
}
/**
 * Run a boolean operation on the outlines of `mobs` (z is dropped) and return
 * the result's closed subpaths as cubic point lists, plus whether all of them
 * are straight.
 */
export function booleanCurves(op, mobs, clipper) {
    // Inputs as closed loops of cubics.
    const curves = [];
    const loops = mobs.map(() => []);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const m of mobs)
        for (const p of m.points) {
            x0 = Math.min(x0, p[0]);
            x1 = Math.max(x1, p[0]);
            y0 = Math.min(y0, p[1]);
            y1 = Math.max(y1, p[1]);
        }
    const extent = Math.max(x1 - x0, y1 - y0);
    if (!(extent > 0 && Number.isFinite(extent)))
        return { subpaths: [], straight: true };
    const tiny = extent * 1e-12;
    mobs.forEach((m, mi) => {
        for (const sp of m.getSubpaths()) {
            const loop = [];
            const at = (i) => [sp[i][0], sp[i][1]];
            const push = (p, straight) => {
                const line = straight || (toSegment(p[1], p[0], p[3])[0] <= tiny && toSegment(p[2], p[0], p[3])[0] <= tiny);
                if (dist(p[0], p[3]) <= tiny && line)
                    return;
                loop.push(curves.push({ p, line }) - 1);
            };
            for (let i = 0; i + 3 < sp.length; i += 3)
                push([at(i), at(i + 1), at(i + 2), at(i + 3)], !!m._straightPath);
            if (!loop.length)
                continue;
            const first = curves[loop[0]].p[0], last = curves[loop[loop.length - 1]].p[3];
            if (dist(first, last) > tiny)
                push([last, last, first, first], true);
            loops[mi].push(loop);
        }
    });
    const curved = curves.some((c) => !c.line);
    // Clip. The sampling only decides which curve bounds the result where; if
    // the clipper trips over nearly coincident edges, another density helps.
    let index, result = null, tol = 0;
    const eps = extent * 1e-7;
    for (const fineness of [5e-5, 3.1e-5, 1.7e-4]) {
        tol = extent * fineness;
        const chords = [];
        const polys = loops.map((mobLoops) => {
            const rings = [];
            for (const loop of mobLoops) {
                const ring = [curves[loop[0]].p[0]];
                for (const ci of loop) {
                    const ts = sampleParams(curves[ci], tol);
                    for (let k = 1; k < ts.length; k++) {
                        const a = ring[ring.length - 1];
                        const b = ts[k] === 1 ? curves[ci].p[3] : pointAt(curves[ci], ts[k]);
                        chords.push({ a, b, curve: ci, t0: ts[k - 1], t1: ts[k] });
                        ring.push(b);
                    }
                }
                if (ring.length >= 3)
                    rings.push(ring);
            }
            return rings;
        });
        try {
            // Several subpaths fill even-odd, as they are drawn: a letter's hole is
            // a hole, and separate parts all count.
            const shapes = polys.map((rings) => (rings.length > 1 ? clipper.xor(...rings.map((r) => [r])) : rings));
            result = clipper[op](shapes[0], ...shapes.slice(1));
        }
        catch (err) {
            if (fineness === 1.7e-4)
                throw err;
            continue;
        }
        index = new ChordIndex([x0, y0], extent, chords, eps);
        break;
    }
    const subpaths = [];
    let straight = true;
    for (const polygon of result ?? [])
        for (const closedRing of polygon) {
            const ring = closedRing.slice();
            if (ring.length > 1 && dist(ring[0], ring[ring.length - 1]) === 0)
                ring.pop();
            if (ring.length < 3)
                continue;
            if (curved) {
                // Nearly coincident curves leave slivers thinner than the sampling can tell.
                let area = 0, around = 0;
                ring.forEach((p, i) => {
                    const q = ring[(i + 1) % ring.length];
                    area += p[0] * q[1] - q[0] * p[1];
                    around += dist(p, q);
                });
                if (Math.abs(area) < 2 * tol * around)
                    continue;
            }
            const runs = joinRuns(ring, index, eps);
            refineCorners(runs, curves, extent, tol);
            const pts = emit(runs, curves, eps);
            if (!pts)
                continue;
            if (runs.some((r) => r.curve >= 0 && !curves[r.curve].line))
                straight = false;
            subpaths.push(pts);
        }
    return { subpaths, straight };
}
// The ring's edges, grouped into runs along one input curve each.
function joinRuns(ring, index, eps) {
    const runs = [];
    const add = (r) => {
        const last = runs[runs.length - 1];
        if (last && r.curve >= 0 && follows(last, r)) {
            last.tb = r.tb;
            last.to = r.to;
        }
        else
            runs.push(r);
    };
    const follows = (p, r) => p.curve === r.curve && Math.abs(p.tb - r.ta) < 1e-6 && (p.tb > p.ta) === (r.tb > r.ta);
    const edge = (a, b, whole) => {
        const c = index.covering(a, b, runs[runs.length - 1]?.curve ?? -1);
        if (c) {
            const at = (p) => {
                if (dist(p, c.a) <= eps)
                    return c.t0;
                if (dist(p, c.b) <= eps)
                    return c.t1;
                return c.t0 + toSegment(p, c.a, c.b)[1] * (c.t1 - c.t0);
            };
            const ta = at(a), tb = at(b);
            if (ta !== tb)
                add({ curve: c.curve, ta, tb, from: a, to: b });
            return;
        }
        // Chords in line with each other come back as one edge: cut it again.
        const stops = whole ? index.endsOn(a, b) : [];
        if (!stops.length) {
            add({ curve: -1, ta: 0, tb: 1, from: a, to: b });
            return;
        }
        [...stops, b].reduce((from, to) => { edge(from, to, false); return to; }, a);
    };
    ring.forEach((p, i) => edge(p, ring[(i + 1) % ring.length], true));
    // The ring may have started in the middle of a run.
    const first = runs[0], last = runs[runs.length - 1];
    if (runs.length > 1 && first.curve >= 0 && follows(last, first)) {
        first.ta = last.ta;
        first.from = last.from;
        runs.pop();
    }
    return runs;
}
// Put the point where one run hands over to the next on both of their curves.
function refineCorners(runs, curves, extent, tol) {
    const reach = 3 * Math.sqrt(tol * extent);
    runs.forEach((r, i) => {
        const n = runs[(i + 1) % runs.length];
        const A = curves[r.curve], B = curves[n.curve];
        if (!A || !B)
            return;
        if (runs.length === 1) {
            r.from = pointAt(A, r.ta);
            r.to = pointAt(A, r.tb);
            return;
        }
        const isEnd = (t) => t === 0 || t === 1;
        const a = pointAt(A, r.tb), b = pointAt(B, n.ta);
        if (isEnd(r.tb) && isEnd(n.ta) && dist(a, b) <= extent * 1e-9) {
            r.to = n.from = a;
            return;
        }
        const hit = A === B ? null : crossing(A, B, r.tb, n.ta, extent);
        const within = (c, t) => c.line || (t >= -1e-9 && t <= 1 + 1e-9);
        if (hit && dist(hit.p, r.to) <= reach && within(A, hit.u) && within(B, hit.v)) {
            r.tb = hit.u;
            n.ta = hit.v;
            r.to = n.from = hit.p;
        }
        else {
            // Tangent or coincident: the two points are within the sampling tolerance.
            r.to = n.from = mix(a, b, 0.5);
        }
    });
}
// The runs as one closed cubic subpath.
function emit(runs, curves, eps) {
    // A run that shrank to nothing, or turned around, when its ends were moved.
    const kept = runs.filter((r) => dist(r.from, r.to) > eps ||
        (r.curve >= 0 && !curves[r.curve].line && Math.abs(r.tb - r.ta) > 1e-3));
    if (kept.length < 1 || (kept.length < 3 && kept.every((r) => r.curve < 0 || curves[r.curve].line)))
        return null;
    const v3 = (p) => [p[0], p[1], 0];
    const out = [v3(kept[0].from)];
    kept.forEach((r, i) => {
        const from = out[out.length - 1];
        const to = i === kept.length - 1 ? kept[0].from : r.to;
        const c = curves[r.curve];
        if (!c || c.line)
            out.push(v3(mix(from, to, 1 / 3)), v3(mix(from, to, 2 / 3)), v3(to));
        else
            out.push(v3(blossom(c, r.ta, r.ta, r.tb)), v3(blossom(c, r.ta, r.tb, r.tb)), v3(to));
    });
    return out;
}
//# sourceMappingURL=boolean_curves.js.map