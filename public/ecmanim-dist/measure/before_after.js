// Before/after comparison of two inspection reports (#173): which frames to
// show side by side, and what became of each problem. Pure: works on reports,
// never on a scene. The pictures are `renderStoryboardComparison`
// (`@johnhenry/ecmanim/node`).
import { problemsAtFrame, storyboardFrames } from "./motion.js";
const EPS = 1e-9;
/**
 * The frames to show side by side for two reports of a scene, one before and
 * one after a change. With `times` sampling (`-t`) a pair is the frames at the
 * same requested time (`explicit: true`). Otherwise it is the ends of the
 * play()/wait() calls with the same index, so a call added or removed shifts
 * the ones after it. A moment only one scene has keeps its place with null on
 * the other side. `window` keeps the pairs with a frame inside it on either
 * side.
 */
export function storyboardPairs(before, after, window) {
    if ((before.sampling.mode === "times") !== (after.sampling.mode === "times")) {
        throw new RangeError("storyboardPairs: the two reports must be sampled alike, both at explicit times or neither");
    }
    const b = storyboardFrames(before), a = storyboardFrames(after);
    let pairs = [];
    if (b.explicit) {
        // A requested time was measured at the first frame at or after it; `end` at the last frame.
        const frameFor = (r, frames, t) => {
            if (r.sampling.mode !== "times")
                return null;
            if (t === "end")
                return r.sampling.end && r.sceneDuration != null ? frames[frames.length - 1] ?? null : null;
            return r.sampling.times.includes(t) ? frames.find((f) => f.time >= t - EPS) ?? null : null;
        };
        const asked = [before, after].flatMap((r) => (r.sampling.mode === "times" ? [...r.sampling.times] : []));
        const times = [...new Set(asked)].sort((x, y) => x - y);
        for (const t of [...times, "end"]) {
            const pair = { before: frameFor(before, b.frames, t), after: frameFor(after, a.frames, t) };
            const last = pairs[pairs.length - 1];
            const again = last && last.before?.frame === pair.before?.frame && last.after?.frame === pair.after?.frame;
            if ((pair.before || pair.after) && !again)
                pairs.push(pair);
        }
    }
    else {
        const byIndex = (frames, i) => frames.find((f) => f.index === i) ?? null;
        if ([...b.frames, ...a.frames].some((f) => f.index < 0)) {
            // Reports without `segments`: all there is to go by is the order.
            for (let i = 0; i < Math.max(b.frames.length, a.frames.length); i++)
                pairs.push({ before: b.frames[i] ?? null, after: a.frames[i] ?? null });
        }
        else {
            const indices = [...new Set([...b.frames, ...a.frames].map((f) => f.index))].sort((x, y) => x - y);
            pairs = indices.map((i) => ({ before: byIndex(b.frames, i), after: byIndex(a.frames, i) }));
        }
    }
    const from = window?.from ?? -Infinity, to = window?.to ?? Infinity;
    const within = (f) => !!f && f.time >= from - EPS && f.time <= to + EPS;
    return { explicit: b.explicit, pairs: pairs.filter((p) => within(p.before) || within(p.after)) };
}
const signature = (p) => `${p.check}|${p.objects.map((o) => o.name).sort().join("|")}`;
const kinds = (ids) => ids.map((id) => id.replace(/#\d+$/, "")).sort().join("|");
/** How unlike two sightings are: the time between them, then the distance between what was marked. */
function distance(a, b, segmentOf) {
    const middle = (o) => {
        const n = Math.max(1, o.bounds.length);
        return [o.bounds.reduce((s, r) => s + r.x + r.width / 2, 0) / n, o.bounds.reduce((s, r) => s + r.y + r.height / 2, 0) / n];
    };
    const [ax, ay] = middle(a.first), [bx, by] = middle(b.first);
    return [Math.abs(segmentOf(a.first, "before") - segmentOf(b.first, "after")), Math.hypot(ax - bx, ay - by)];
}
/**
 * Match the problems of a report from before a change with those of one from
 * after it. Object ids are numbered per process (`Text#12`), so they seldom
 * agree between two runs: a problem is matched by its `key` when both reports
 * have it for objects of the same names, else by its check and the names of its
 * objects. An object without a `name` goes by its class.
 *
 * `resolved` says the problem was not seen at the moments it was seen before,
 * no more: a report that samples cannot prove clearance in between.
 */
export function compareProblems(before, after) {
    const { pairs } = storyboardPairs(before, after);
    const placeOf = (o, side) => {
        const i = pairs.findIndex((p) => p[side]?.frame === o.frame);
        return i < 0 ? pairs.length : i;
    };
    const partner = new Map(); // both ways
    const join = (b, a) => { partner.set(b, a); partner.set(a, b); };
    for (const b of before.problems) {
        const a = after.problems.find((p) => p.key === b.key && signature(p) === signature(b) && !partner.has(p));
        if (a)
            join(b, a);
    }
    const ambiguous = new Set();
    for (const sig of new Set(before.problems.map(signature))) {
        const bs = before.problems.filter((p) => signature(p) === sig && !partner.has(p));
        const as = after.problems.filter((p) => signature(p) === sig && !partner.has(p));
        if (bs.length && as.length && bs.length + as.length > 2)
            for (const p of [...bs, ...as])
                ambiguous.add(p);
        const options = bs.flatMap((b) => as.map((a) => ({ b, a, d: distance(b, a, placeOf) })))
            .sort((x, y) => x.d[0] - y.d[0] || x.d[1] - y.d[1]);
        for (const { b, a } of options)
            if (!partner.has(b) && !partner.has(a))
                join(b, a);
    }
    /** Why the other report cannot tell whether `p` is there, or null when it can. */
    const unseen = (p, other, side) => {
        const word = side === "before" ? "after" : "before";
        const names = new Set(p.objects.map((o) => o.name));
        const skipped = (other.skippedItems ?? []).find((s) => names.has(s.name) && (s.check === "all" || s.check === p.check));
        if (skipped)
            return `${skipped.name} was not checked ${word}: ${skipped.reason}`;
        const ids = kinds(p.objects.map((o) => o.id));
        const suppressed = (other.suppressed ?? []).find((s) => s.check === p.check && kinds([...s.objects]) === ids);
        if (suppressed)
            return `suppressed ${word}: ${suppressed.reason}`;
        const looked = (o) => {
            const pair = pairs.find((q) => q[side]?.frame === o.frame);
            if (pair) {
                const there = pair[word];
                return !!there && other.samples.some((s) => s.frame === there.frame);
            }
            // Not one of the frames shown: the state after the last statement, or a frame between two ends.
            const own = (side === "before" ? before : after).samples.find((s) => s.frame === o.frame);
            if (own?.final)
                return other.sceneDuration != null;
            return other.samples.some((s) => Math.abs(s.time - o.time) < 1e-6);
        };
        const missed = (p.all ?? [p.first, p.worst, p.last]).find((o) => !looked(o));
        return missed ? `the moment it was seen at, t=${+missed.time.toFixed(3)}s, was not inspected ${word}` : null;
    };
    const flag = (p) => (ambiguous.has(p) ? { ambiguous: true } : {});
    const out = after.problems.map((a, i) => {
        const b = partner.get(a) ?? null;
        const reason = b ? null : unseen(a, before, "after");
        return {
            number: i + 1, change: b ? "unresolved" : reason ? "unknown" : "new", check: a.check, before: b, after: a,
            ...(reason ? { reason } : {}), ...flag(a),
        };
    });
    for (const b of before.problems) {
        if (partner.has(b))
            continue;
        const reason = unseen(b, after, "before");
        out.push({
            number: out.length + 1, change: reason ? "unknown" : "resolved", check: b.check, before: b, after: null,
            ...(reason ? { reason } : {}), ...flag(b),
        });
    }
    return out;
}
/** The problems one side of a comparison saw at a frame, with the numbers of the comparison. */
export function comparedProblemsAtFrame(problems, side, frame) {
    const own = problems.filter((p) => p[side]);
    return problemsAtFrame({ problems: own.map((p) => p[side]) }, frame).map((p) => ({ ...p, number: own[p.number - 1].number }));
}
//# sourceMappingURL=before_after.js.map