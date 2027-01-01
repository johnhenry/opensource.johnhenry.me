// Studio: preview and accept placement corrections without losing authored
// geometry (#208, epic #200). Headless and DOM-free, so it is testable and a
// panel of any kind can sit on top (see `renderCorrectionPanel`, and
// `mountCorrectionPanel` for the Studio harness).
//
// The session never writes the scene except through `accept`,
// `acceptAllCompatible`, `undo`, `redo` and `reset`, each an explicit call.
// Authored positions are recorded the first time an object is touched and are
// never overwritten: `reset` returns every accepted object to them, keeping any
// hand edit made since (a nudge is carried over, not thrown away), and is itself
// one undoable step. Proposals are computed with `planPlacement`, which is
// side-effect free, so previewing (and drawing the proposed-versus-authored
// overlay) cannot change the scene or consume mobject IDs. A proposal is tied to
// the measurements it was made from: after an edit, a font or style change, or
// any change to a shape's geometry, `stale` is true and `accept` refuses until
// `refresh()`. `undo`, `redo` and `reset` refuse (`stale-history`) when the
// objects they would restore were replaced, detached or edited since. Inspection
// works with no provider installed: `proposals` is then empty with
// `provider: false`, and nothing else changes.
import { preserveMobjectIds } from "../mobject/Mobject.js";
import { VGroup } from "../mobject/VMobject.js";
import { Arrow } from "../mobject/geometry.js";
import { Text } from "../mobject/text/Text.js";
import { DecimalNumber } from "../mobject/value_tracker.js";
import { applyPlacement, categoryOf, inspectFrame, measureAnchors, mobjectId, planPlacement, rectCenter, textMeasurementKey, } from "../measure/index.js";
import { cameraPointToWorld, outlineRect } from "../measure/overlay_util.js";
/** A failure whose category comes from the shared reason table (`REASON_CATEGORY`), so `categoryOf(reason)` always agrees. */
const fail = (reason, message, detail) => ({ ok: false, reason, category: categoryOf(reason), ...(message ? { message } : {}), ...(detail !== undefined ? { detail } : {}) });
const solverFail = (p) => ({ ok: false, reason: p.reason, category: p.category ?? categoryOf(p.reason), ...(p.message ? { message: p.message } : {}), ...(p.detail !== undefined ? { detail: p.detail } : {}) });
const r6 = (n) => Math.round(n * 1e6) / 1e6;
/** Cheap, order-sensitive 32-bit hash of a point list (rounded to 1e-6), with its length. */
function hashPoints(pts) {
    if (!pts || !pts.length)
        return "0";
    let h = 2166136261 >>> 0;
    for (const p of pts) {
        for (let i = 0; i < 3; i++) {
            const v = Math.round((p[i] || 0) * 1e6);
            h = Math.imul(h ^ (v | 0), 16777619) >>> 0;
            h = Math.imul(h ^ ((v / 4294967296) | 0), 16777619) >>> 0;
        }
    }
    return `${pts.length}:${h.toString(36)}`;
}
const samePoints = (a, b) => {
    const x = a ?? [], y = b ?? [];
    if (x.length !== y.length)
        return false;
    for (let i = 0; i < x.length; i++)
        for (let k = 0; k < 3; k++)
            if ((x[i][k] || 0) !== (y[i][k] || 0))
                return false;
    return true;
};
const isText = (m) => !!m && (m._isText === true || m instanceof Text || m instanceof DecimalNumber);
const RESERVED = new Set("break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static await async implements interface package private protected public arguments eval undefined NaN Infinity".split(" "));
let overlaySeq = 0;
export function createCorrectionSession(opts) {
    const idOf = opts.ids ?? ((m) => mobjectId(m));
    const roots = () => typeof opts.mobjects === "function" ? opts.mobjects() : opts.mobjects;
    const inspectOpts = () => ({ camera: opts.camera, time: opts.time, frameIndex: opts.frameIndex, ids: idOf, ...(opts.inspect ?? {}) });
    const pinned = new Set();
    const excluded = new Set();
    const dismissed = new Set();
    let authored = {};
    /** The points of every accepted family member as first found (the authored geometry), by mobject. */
    let authoredPts = new Map();
    const undoStack = [];
    const redoStack = [];
    let report;
    let selectedKey = null;
    let plan = null;
    let planFailure = null;
    let baseFingerprint = "";
    let unresolved = [];
    const byId = () => {
        const m = new Map();
        const walk = (x) => { m.set(idOf(x), x); for (const c of x.submobjects)
            walk(c); };
        for (const r of roots())
            walk(r);
        return m;
    };
    const liveSet = () => {
        const s = new Set();
        const walk = (x) => { s.add(x); for (const c of x.submobjects)
            walk(c); };
        for (const r of roots())
            walk(r);
        return s;
    };
    /**
     * What proposals depend on: every object's identity, position, geometry (a hash of its points: a shape that was
     * reshaped or restyled changes it too) and style, and every text's measurement key (content, font, size).
     */
    const fingerprint = () => {
        const parts = [];
        const walk = (x) => {
            let k = "";
            if (isText(x)) {
                try {
                    k = textMeasurementKey(x);
                }
                catch {
                    k = "?";
                }
            }
            const c = typeof x.getCenter === "function" ? x.getCenter().map(r6).join(",") : "";
            const style = [x.opacity, x.fillOpacity, x.strokeOpacity, x.strokeWidth, x.zIndex, x.fillColor?.toHex?.(), x.strokeColor?.toHex?.()].join(",");
            parts.push(`${idOf(x)}|${c}|${hashPoints(x.points)}|${style}|${k}`);
            for (const s of x.submobjects)
                walk(s);
        };
        for (const r of roots())
            walk(r);
        return parts.join(";");
    };
    const movableIds = (p) => {
        // A text is what gets moved; shapes named in crossing/covered stay put (they are authored geometry).
        const map = byId();
        return p.objects.map((o) => o.id).filter((id) => isText(map.get(id)));
    };
    const openProblems = () => report.problems.filter((p) => !dismissed.has(p.key));
    const targetsFor = (ids) => {
        const map = byId();
        const targets = ids.filter((id) => !pinned.has(id) && !excluded.has(id)).map((id) => map.get(id)).filter((m) => !!m);
        const fixed = [...pinned].map((id) => map.get(id)).filter((m) => !!m && !targets.includes(m));
        return { targets, fixed };
    };
    const makePlan = (ids) => {
        if (!opts.provider)
            return null;
        const { targets, fixed } = targetsFor(ids);
        if (targets.length === 0)
            return null;
        return planPlacement(targets, {
            solver: opts.provider, fixed, camera: opts.camera, time: opts.time, frameIndex: opts.frameIndex,
            safeArea: opts.safeArea, ids: idOf,
        });
    };
    const allMovable = () => [...new Set(openProblems().flatMap(movableIds))];
    const failureOf = (p) => p && !p.ok ? solverFail(p) : null;
    const compute = () => {
        report = inspectFrame(roots(), inspectOpts());
        baseFingerprint = fingerprint();
        if (selectedKey && !report.problems.some((p) => p.key === selectedKey))
            selectedKey = null;
        plan = makePlan(selectedKey ? movableIds(report.problems.find((p) => p.key === selectedKey)) : allMovable());
        planFailure = failureOf(plan);
        unresolved = [];
    };
    const view = (p) => {
        const movable = movableIds(p);
        return {
            key: p.key, check: p.check, severity: p.severity, message: p.message,
            objects: p.objects.map((o) => ({ ...o, pinned: pinned.has(o.id), excluded: excluded.has(o.id), movable: movable.includes(o.id) })),
            bounds: [...p.bounds], time: p.time, frame: p.frame, threshold: p.threshold, evidence: p.evidence, dismissed: dismissed.has(p.key),
        };
    };
    const proposalView = (a, name) => ({ id: a.id, name, from: a.from, to: a.to, delta: a.delta });
    const nameOf = (id) => { const m = byId().get(id); return m?.name ?? m?.constructor.name ?? id; };
    const proposalsNow = () => plan && plan.ok ? plan.accepted.map((a) => proposalView(a, nameOf(a.id))) : [];
    const buildDetail = (p) => {
        const anchors = {};
        const map = byId();
        for (const o of p.objects) {
            const m = map.get(o.id);
            if (!m)
                continue;
            const a = measureAnchors(m, { id: o.id });
            anchors[o.id] = Object.fromEntries(Object.entries(a.anchors).map(([k, v]) => [k, { x: v.x, y: v.y }]));
        }
        return {
            ...view(p), anchors,
            policies: { threshold: p.threshold, safeArea: opts.safeArea ?? null, suppressions: report.suppressed.length, provider: !!opts.provider },
            proposals: proposalsNow().filter((x) => p.objects.some((o) => o.id === x.id)),
        };
    };
    const family = (ids) => {
        const map = byId();
        const out = [];
        const seen = new Set();
        for (const id of ids)
            for (const f of map.get(id)?.getFamily() ?? [])
                if (!seen.has(f)) {
                    seen.add(f);
                    out.push(f);
                }
        return out;
    };
    const snapshotPoints = (ids) => family(ids).map((f) => ({ mobject: f, points: f.points.map((p) => p.slice()) }));
    const restorePoints = (snap) => {
        for (const { mobject, points } of snap)
            mobject.points = points.map((p) => p.slice());
    };
    const centers = (ids) => {
        const map = byId();
        return Object.fromEntries(ids.map((id) => [id, map.get(id).getCenter().slice()]));
    };
    const cloneAuthored = () => ({ authored: Object.fromEntries(Object.entries(authored).map(([k, v]) => [k, v.slice()])), pts: new Map([...authoredPts].map(([m, p]) => [m, p.map((q) => q.slice())])) });
    /** Refuse to restore a snapshot whose objects were replaced, detached or edited since the step was taken. */
    const checkSnapshot = (snap, what) => {
        const live = liveSet();
        for (const { mobject, points } of snap) {
            if (!live.has(mobject))
                return fail("stale-history", `${what}: ${idOf(mobject)} was replaced or removed from the scene since`, { id: idOf(mobject), why: "detached" });
            if (!samePoints(mobject.points, points))
                return fail("stale-history", `${what}: ${idOf(mobject)} was edited since; undoing would discard that edit (reset keeps edits)`, { id: idOf(mobject), why: "modified" });
        }
        return null;
    };
    const record = (kind, ids, before, beforePoints, prior) => {
        const after = centers(ids);
        undoStack.push({
            kind, ids, before, after, beforePoints, afterPoints: snapshotPoints(ids),
            authoredBefore: prior.authored, authoredAfter: Object.fromEntries(Object.entries(authored).map(([k, v]) => [k, v.slice()])),
        });
        // The authored point map travels with the entry through a side table (it holds Mobject keys).
        pointsBefore.set(undoStack[undoStack.length - 1], prior.pts);
        pointsAfter.set(undoStack[undoStack.length - 1], new Map([...authoredPts]));
        redoStack.length = 0;
    };
    const pointsBefore = new WeakMap();
    const pointsAfter = new WeakMap();
    /** Remember each moving object's authored geometry the first time it is touched. */
    const rememberAuthored = (ids, before, beforePoints) => {
        for (const id of ids)
            if (!(id in authored))
                authored[id] = before[id].slice();
        for (const { mobject, points } of beforePoints)
            if (!authoredPts.has(mobject))
                authoredPts.set(mobject, points.map((p) => p.slice()));
    };
    const finish = () => {
        const before = new Set(report.problems.map((p) => p.key));
        compute();
        unresolved = report.problems.filter((p) => before.has(p.key) && !dismissed.has(p.key)).map((p) => p.key);
        return unresolved;
    };
    const knownTarget = (id) => byId().has(id) ? { ok: true } : fail("unknown-target", `no object ${id} in the scene`, { id });
    const reselect = () => { if (selectedKey)
        session.select(selectedKey); };
    const apply = (p) => {
        const moving = p.accepted.map((a) => a.id);
        const before = centers(moving), bp = snapshotPoints(moving);
        const prior = cloneAuthored();
        const res = applyPlacement(p, { camera: opts.camera });
        if (!res.ok)
            return solverFail(res);
        rememberAuthored(moving, before, bp);
        record("accept", moving, before, bp, prior);
        return { moving };
    };
    const session = {
        refresh() { compute(); },
        get report() { return report; },
        get diagnostics() { return report.problems.map(view); },
        get provider() { return !!opts.provider; },
        get stale() { return fingerprint() !== baseFingerprint; },
        get selected() { return selectedKey; },
        get detail() { const p = selectedKey ? report.problems.find((x) => x.key === selectedKey) : null; return p ? buildDetail(p) : null; },
        select(key) {
            selectedKey = key;
            if (key === null) {
                plan = makePlan(allMovable());
                planFailure = failureOf(plan);
                return null;
            }
            const p = report.problems.find((x) => x.key === key);
            if (!p) {
                selectedKey = null;
                return null;
            }
            plan = makePlan(movableIds(p));
            planFailure = failureOf(plan);
            return buildDetail(p);
        },
        next() { const o = openProblems(); if (!o.length)
            return null; const i = o.findIndex((p) => p.key === selectedKey); const k = o[(i + 1) % o.length].key; session.select(k); return k; },
        prev() { const o = openProblems(); if (!o.length)
            return null; const i = o.findIndex((p) => p.key === selectedKey); const k = o[(i <= 0 ? o.length : i) - 1].key; session.select(k); return k; },
        get plan() { return plan; },
        get proposals() { return proposalsNow(); },
        get planFailure() { return planFailure; },
        get unresolvedAfter() { return plan && plan.ok && plan.after ? plan.after.problems.map((p) => p.key) : []; },
        pin(id) { const k = knownTarget(id); if (!k.ok)
            return k; pinned.add(id); excluded.delete(id); reselect(); return { ok: true }; },
        unpin(id) { const k = knownTarget(id); if (!k.ok)
            return k; pinned.delete(id); reselect(); return { ok: true }; },
        exclude(id) { const k = knownTarget(id); if (!k.ok)
            return k; excluded.add(id); pinned.delete(id); reselect(); return { ok: true }; },
        reinclude(id) { const k = knownTarget(id); if (!k.ok)
            return k; excluded.delete(id); reselect(); return { ok: true }; },
        dismiss(key) { dismissed.add(key); if (selectedKey === key)
            selectedKey = null; },
        undismiss(key) { dismissed.delete(key); },
        isPinned: (id) => pinned.has(id),
        isExcluded: (id) => excluded.has(id),
        accept(ids) {
            if (!opts.provider)
                return fail("no-provider", "no correction provider is installed; inspection still works");
            if (session.stale)
                return fail("stale-proposal", "the scene, a font or a shape changed since these proposals were made; call refresh()");
            if (ids) {
                const map = byId();
                const unknown = ids.filter((id) => !map.has(id));
                if (unknown.length)
                    return fail("unknown-target", `no object ${unknown.join(", ")} in the scene`, { ids: unknown });
            }
            const wanted = ids ? [...ids] : selectedKey ? movableIds(report.problems.find((p) => p.key === selectedKey)) : allMovable();
            const p = makePlan(wanted);
            if (!p)
                return fail("nothing-to-accept", "no movable object is selected (pinned and excluded objects are never moved)");
            if (!p.ok)
                return solverFail(p);
            const r = apply(p);
            if ("ok" in r)
                return r;
            return { ok: true, ids: r.moving, remaining: finish() };
        },
        acceptAllCompatible() {
            if (!opts.provider)
                return fail("no-provider", "no correction provider is installed; inspection still works");
            if (session.stale)
                return fail("stale-proposal", "the scene, a font or a shape changed since these proposals were made; call refresh()");
            const all = allMovable().filter((id) => !pinned.has(id) && !excluded.has(id));
            if (!all.length)
                return fail("nothing-to-accept", "no movable object has an open diagnostic");
            const full = makePlan(all);
            let chosen = [];
            const skipped = [];
            if (full && full.ok)
                chosen = all;
            else {
                // Greedy, in report order: keep each object whose addition still yields a valid plan.
                for (const id of all) {
                    const trial = makePlan([...chosen, id]);
                    if (trial && trial.ok)
                        chosen.push(id);
                    else
                        skipped.push(id);
                }
            }
            if (!chosen.length)
                return fail("no-compatible-proposal", "no proposal is valid on its own", { skipped });
            const p = makePlan(chosen);
            if (!p.ok)
                return solverFail(p);
            const r = apply(p);
            if ("ok" in r)
                return r;
            return { ok: true, ids: r.moving, skipped, remaining: finish() };
        },
        reset() {
            const ids = Object.keys(authored);
            if (!ids.length)
                return fail("nothing-to-reset", "nothing was accepted");
            const live = liveSet();
            for (const m of authoredPts.keys())
                if (!live.has(m))
                    return fail("stale-history", `reset: ${idOf(m)} was replaced or removed from the scene since`, { id: idOf(m), why: "detached" });
            const beforePoints = [...authoredPts.keys()].map((mobject) => ({ mobject, points: mobject.points.map((p) => p.slice()) }));
            const beforeC = centers(ids);
            const prior = cloneAuthored();
            // What we last left each object at: the newest accept step since the previous reset that touched it.
            const lastApplied = new Map();
            for (let i = undoStack.length - 1; i >= 0; i--) {
                const e = undoStack[i];
                if (e.kind === "reset")
                    break;
                for (const { mobject, points } of e.afterPoints)
                    if (!lastApplied.has(mobject))
                        lastApplied.set(mobject, points);
            }
            for (const [mobject, base] of authoredPts) {
                const cur = mobject.points;
                const applied = lastApplied.get(mobject);
                if (!applied || samePoints(cur, applied))
                    mobject.points = base.map((p) => p.slice()); // untouched since: bit-exact
                else {
                    // Hand-edited since: carry the edit over by moving the geometry back by the distance we moved it.
                    const d = [0, 1, 2].map((k) => (base[0]?.[k] || 0) - (applied[0]?.[k] || 0));
                    mobject.points = cur.map((p) => [p[0] + d[0], p[1] + d[1], (p[2] || 0) + d[2]]);
                }
            }
            authored = {};
            authoredPts = new Map();
            record("reset", ids, beforeC, beforePoints, prior);
            finish();
            return { ok: true, ids };
        },
        undo() {
            const e = undoStack[undoStack.length - 1];
            if (!e)
                return fail("nothing-to-undo");
            const bad = checkSnapshot(e.afterPoints, "undo");
            if (bad)
                return bad;
            undoStack.pop();
            // A reset step's snapshot covers the whole authored family; an accept step's covers what it moved.
            restorePoints(e.beforePoints);
            authored = Object.fromEntries(Object.entries(e.authoredBefore).map(([k, v]) => [k, v.slice()]));
            authoredPts = new Map(pointsBefore.get(e) ?? []);
            redoStack.push(e);
            finish();
            return { ok: true, ids: e.ids };
        },
        redo() {
            const e = redoStack[redoStack.length - 1];
            if (!e)
                return fail("nothing-to-redo");
            const bad = checkSnapshot(e.beforePoints, "redo");
            if (bad)
                return bad;
            redoStack.pop();
            restorePoints(e.afterPoints);
            authored = Object.fromEntries(Object.entries(e.authoredAfter).map(([k, v]) => [k, v.slice()]));
            authoredPts = new Map(pointsAfter.get(e) ?? []);
            undoStack.push(e);
            finish();
            return { ok: true, ids: e.ids };
        },
        get canUndo() { return undoStack.length > 0; },
        get canRedo() { return redoStack.length > 0; },
        get authored() { return authored; },
        get unresolved() { return unresolved; },
        overlay(o = {}) {
            const showAuthored = o.authored ?? true, showProposed = o.proposed ?? true, showArrows = o.arrows ?? true;
            const proposals = proposalsNow();
            // Scratch geometry: built without consuming IDs from the scene's counter, then given IDs of its own (negative,
            // so they can never equal a scene object's) in case the caller does add it to a scene.
            const g = preserveMobjectIds(() => {
                const group = new VGroup();
                for (const p of proposals) {
                    if (showAuthored) {
                        const b = outlineRect(p.from, opts.camera, { color: "#9AA0A6", strokeWidth: 2, opacity: 0.8 });
                        if (b)
                            group.add(b);
                    }
                    if (showProposed) {
                        const b = outlineRect(p.to, opts.camera, { color: "#34C759", strokeWidth: 2 });
                        if (b)
                            group.add(b);
                    }
                    if (showArrows) {
                        const a = rectCenter(p.from), b = rectCenter(p.to);
                        if (Math.hypot(b.x - a.x, b.y - a.y) > 1e-6) {
                            const wa = cameraPointToWorld(a, opts.camera), wb = cameraPointToWorld(b, opts.camera);
                            if (wa && wb)
                                group.add(new Arrow(wa, wb, { color: "#34C759", strokeWidth: 3 }));
                        }
                    }
                }
                return group;
            });
            for (const m of g.getFamily())
                m.id = -(++overlaySeq);
            return g;
        },
        exportCode() {
            const map = byId();
            const nameCount = new Map();
            for (const m of map.values()) {
                const n = m.name;
                if (typeof n === "string")
                    nameCount.set(n, (nameCount.get(n) ?? 0) + 1);
            }
            const lines = ["// Placement corrections accepted in Studio. Authored positions are the 'was' values."];
            for (const [id, was] of Object.entries(authored)) {
                const m = map.get(id);
                if (!m)
                    continue;
                const now = m.getCenter();
                const d = [now[0] - was[0], now[1] - was[1], now[2] - was[2]].map(r6);
                const name = m.name;
                lines.push(`// ${id}: was [${was.map(r6).join(", ")}]`);
                if (typeof name === "string" && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) && !RESERVED.has(name) && nameCount.get(name) === 1) {
                    lines.push(`${name}.shift([${d.join(", ")}]);`);
                }
                else {
                    lines.push(`// ${id}${typeof name === "string" && name ? ` (name "${name}")` : ""}: shift([${d.join(", ")}]) -- not exported as code: ${typeof name !== "string" || !name ? "it has no name" : nameCount.get(name) > 1 ? "its name is shared with another object" : "its name is not a usable identifier"}`);
                }
            }
            return lines.join("\n") + "\n";
        },
        exportPatch() {
            const map = byId();
            const out = ["--- authored", "+++ corrected"];
            for (const [id, was] of Object.entries(authored)) {
                const m = map.get(id);
                if (!m)
                    continue;
                const now = m.getCenter();
                out.push(`@@ ${id} @@`, `-center [${was.map(r6).join(", ")}]`, `+center [${now.map(r6).join(", ")}]`);
            }
            return out.join("\n") + "\n";
        },
        handleKey(key, mods = {}) {
            const cmd = !!(mods.ctrl || mods.meta);
            const k = mods.shift && key.length === 1 ? key.toUpperCase() : key;
            if (cmd && !mods.alt && (k === "z" || k === "Z")) {
                if (mods.shift) {
                    session.redo();
                    return "redo";
                }
                session.undo();
                return "undo";
            }
            if (cmd || mods.alt)
                return null; // browser and OS chords (Ctrl+R reload, Cmd+A select all, ...) are not ours
            switch (k) {
                case "ArrowDown":
                case "j":
                    session.next();
                    return "next";
                case "ArrowUp":
                case "k":
                    session.prev();
                    return "prev";
                case "a":
                    session.accept();
                    return "accept";
                case "A":
                    session.acceptAllCompatible();
                    return "accept-all";
                case "d":
                    if (selectedKey) {
                        session.dismiss(selectedKey);
                        return "dismiss";
                    }
                    return null;
                case "z":
                    session.undo();
                    return "undo";
                case "Z":
                case "y":
                    session.redo();
                    return "redo";
                case "r":
                    session.reset();
                    return "reset";
                case "p":
                case "e": {
                    const p = selectedKey ? report.problems.find((x) => x.key === selectedKey) : null;
                    const id = p ? movableIds(p)[0] : undefined;
                    if (!id)
                        return null;
                    if (k === "p") {
                        if (pinned.has(id))
                            session.unpin(id);
                        else
                            session.pin(id);
                        return pinned.has(id) ? "pin" : "unpin";
                    }
                    if (excluded.has(id))
                        session.reinclude(id);
                    else
                        session.exclude(id);
                    return excluded.has(id) ? "exclude" : "reinclude";
                }
                default: return null;
            }
        },
    };
    compute();
    return session;
}
/**
 * A DOM panel over a session: diagnostics list, a detail view of the selected one (bounds, anchors, source,
 * time, policies), proposed-versus-authored rows, pin and exclude toggles per movable object, overlay toggles,
 * and buttons for every action. Pass any `document`. Keyboard handling is `session.handleKey`. Failed actions
 * show their reason and category in `[data-error]`.
 */
export function renderCorrectionPanel(session, doc, popts = {}) {
    const root = doc.createElement("div");
    root.setAttribute("data-ecmanim", "correction-panel");
    root.tabIndex = 0;
    const overlayOptions = { authored: true, proposed: true, arrows: true };
    let lastError = null;
    const el = (tag, attrs = {}, text) => {
        const e = doc.createElement(tag);
        for (const [k, v] of Object.entries(attrs))
            e.setAttribute(k, v);
        if (text !== undefined)
            e.textContent = text;
        return e;
    };
    const note = (r) => { lastError = r && r.ok === false ? r : null; };
    const f2 = (n) => n.toFixed(2);
    const rectText = (r) => `(${f2(r.x)}, ${f2(r.y)}) ${f2(r.width)} x ${f2(r.height)}`;
    const render = () => {
        root.textContent = "";
        const head = el("div", {}, session.provider ? `${session.diagnostics.length} diagnostics` : `${session.diagnostics.length} diagnostics (no correction provider installed)`);
        root.appendChild(head);
        if (session.stale)
            root.appendChild(el("div", { "data-stale": "" }, "Scene changed: proposals are stale."));
        if (lastError)
            root.appendChild(el("div", { "data-error": lastError.reason, "data-category": lastError.category }, `${lastError.reason} (${lastError.category})${lastError.message ? `: ${lastError.message}` : ""}`));
        const list = el("ul");
        for (const d of session.diagnostics) {
            const li = el("li", { "data-key": d.key }, `${d.severity} ${d.check}: ${d.message}${d.dismissed ? " (dismissed)" : ""}`);
            if (d.key === session.selected)
                li.setAttribute("data-selected", "");
            if (session.unresolved.includes(d.key))
                li.setAttribute("data-unresolved", "");
            li.onclick = () => { session.select(d.key); lastError = null; render(); };
            list.appendChild(li);
        }
        root.appendChild(list);
        const detail = session.detail;
        if (detail) {
            const box = el("div", { "data-detail": detail.key });
            box.appendChild(el("div", {}, `${detail.check} (${detail.severity})${detail.time != null ? ` at ${f2(detail.time)} s` : ""}${detail.frame != null ? `, frame ${detail.frame}` : ""}; threshold ${detail.threshold}`));
            detail.bounds.forEach((b, i) => box.appendChild(el("div", { "data-bounds": String(i) }, `bounds ${i + 1}: ${rectText(b)}`)));
            for (const o of detail.objects) {
                const row = el("div", { "data-object": o.id });
                row.appendChild(el("span", {}, `${o.name} [${o.id}]${o.source ? ` at ${o.source}` : ""}${o.movable ? "" : " (fixed: authored geometry)"}`));
                const a = detail.anchors[o.id];
                if (a?.center)
                    row.appendChild(el("span", { "data-anchor": "center" }, ` center (${f2(a.center.x)}, ${f2(a.center.y)})`));
                if (o.movable) {
                    const pin = el("button", { "data-action": "pin", "data-id": o.id }, o.pinned ? "Unpin" : "Pin");
                    pin.onclick = () => { note(o.pinned ? session.unpin(o.id) : session.pin(o.id)); render(); };
                    const ex = el("button", { "data-action": "exclude", "data-id": o.id }, o.excluded ? "Reinclude" : "Exclude");
                    ex.onclick = () => { note(o.excluded ? session.reinclude(o.id) : session.exclude(o.id)); render(); };
                    row.appendChild(pin);
                    row.appendChild(ex);
                }
                box.appendChild(row);
            }
            const pol = detail.policies;
            box.appendChild(el("div", { "data-policies": "" }, `policies: threshold ${pol.threshold}, safe area ${pol.safeArea ? rectText(pol.safeArea) : "none"}, ${pol.suppressions} suppressed, ${pol.provider ? "provider installed" : "no provider"}`));
            root.appendChild(box);
        }
        if (session.planFailure)
            root.appendChild(el("div", { "data-plan-failure": session.planFailure.reason }, `no proposal: ${session.planFailure.reason} (${session.planFailure.category})`));
        for (const p of session.proposals) {
            root.appendChild(el("div", { "data-proposal": p.id }, `${p.name}: (${f2(p.from.x)}, ${f2(p.from.y)}) -> (${f2(p.to.x)}, ${f2(p.to.y)})`));
        }
        const toggles = el("div", { "data-overlay-toggles": "" });
        for (const k of ["authored", "proposed", "arrows"]) {
            const label = el("label");
            const box = el("input", { type: "checkbox", "data-toggle": k });
            box.checked = overlayOptions[k];
            box.onchange = () => { overlayOptions[k] = !!box.checked; popts.onChange?.({ overlay: overlayOptions }); };
            label.appendChild(box);
            label.appendChild(doc.createTextNode(` ${k} `));
            toggles.appendChild(label);
        }
        root.appendChild(toggles);
        const btn = (label, fn) => { const b = el("button", { "data-action": label.toLowerCase().replace(/ /g, "-") }, label); b.onclick = () => { note(fn()); render(); }; root.appendChild(b); return b; };
        btn("Accept", () => session.accept());
        btn("Accept all compatible", () => session.acceptAllCompatible());
        btn("Dismiss", () => { if (session.selected)
            session.dismiss(session.selected); });
        btn("Undo", () => session.undo());
        btn("Redo", () => session.redo());
        btn("Reset", () => session.reset());
        btn("Refresh", () => { session.refresh(); });
        popts.onChange?.({ overlay: overlayOptions });
    };
    root.addEventListener?.("keydown", (e) => {
        const tag = String(e.target?.tagName ?? "").toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "select")
            return;
        if (session.handleKey(e.key, { shift: e.shiftKey, ctrl: e.ctrlKey, meta: e.metaKey, alt: e.altKey })) {
            e.preventDefault?.();
            render();
        }
    });
    render();
    return { root, render, overlayOptions };
}
/**
 * Mount the correction panel on a Studio player: a session over the player's live mobjects and camera, the DOM
 * panel appended to `container`, and the overlay drawn on top of the frame through the player's own camera (so it
 * is right under a panned or zoomed one). Corrections edit the live frame the player is showing; the recorded
 * frames are not rewritten, so use `exportCode()` to carry an accepted move back into the scene source.
 */
export function mountCorrectionPanel(o) {
    const doc = o.doc ?? globalThis.document;
    const session = createCorrectionSession({
        mobjects: () => o.player.liveMobjects ?? [], camera: o.player.camera, provider: o.provider ?? null, safeArea: o.safeArea, inspect: o.inspect,
    });
    let panel;
    const redraw = () => { o.player.rerenderCurrentFrame([session.overlay(panel ? panel.overlayOptions : undefined)]); };
    panel = renderCorrectionPanel(session, doc, { onChange: redraw });
    o.container.appendChild(panel.root);
    return { session, panel, redraw, dispose: () => { try {
            o.container.removeChild(panel.root);
        }
        catch { /* already gone */ } } };
}
//# sourceMappingURL=corrections.js.map