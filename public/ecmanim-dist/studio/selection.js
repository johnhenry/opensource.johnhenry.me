// A headless selection model for Studio (ManimGL's InteractiveScene, first
// slice): which mobjects are selected, changed by a click, a shift-click or a
// rectangle; where to draw their highlights; and "copy as code", the statement
// that carries a moved mobject's new position back into the scene source.
//
// No DOM and no renderer here: positions come in as canvas pixels and are
// tested against each mobject's screen-space bounding box, the same test
// `pickAt()` makes. The caller wires pointer events and redraws.
//
// Not here yet: moving the selection (drag, arrow-key nudge) as undoable
// steps, resize handles, colour palette, group/ungroup (see docs/authoring-studio.md).
import { pickAt } from "./interactive.js";
const RESERVED = new Set("break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static await async implements interface package private protected public arguments eval undefined NaN Infinity".split(" "));
const r6 = (n) => {
    const v = Math.round(n * 1e6) / 1e6;
    return Object.is(v, -0) ? 0 : v;
};
/** Screen-space bounding box of a mobject: its world box's corners through `camera.toPixel()`, as `pickAt()` tests it. Null when it has no box. */
export function screenRectOf(mobject, camera) {
    if (typeof mobject?.getBoundingBox !== "function")
        return null;
    const { min, max } = mobject.getBoundingBox();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const x of [min[0], max[0]]) {
        for (const y of [min[1], max[1]]) {
            for (const z of [min[2], max[2]]) {
                const [sx, sy] = camera.toPixel([x, y, z]);
                if (sx < minX)
                    minX = sx;
                if (sx > maxX)
                    maxX = sx;
                if (sy < minY)
                    minY = sy;
                if (sy > maxY)
                    maxY = sy;
            }
        }
    }
    if (![minX, minY, maxX, maxY].every(Number.isFinite))
        return null;
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
/** True when the scene gave this mobject a name of its own: `name` defaults to the class name. */
function explicitName(m) {
    const name = m?.name;
    if (typeof name !== "string" || !name)
        return null;
    return name !== m?.constructor?.name ? name : null;
}
const centerOf = (m) => {
    if (typeof m?.getCenter !== "function")
        return null;
    const c = m.getCenter();
    return [c[0] || 0, c[1] || 0, c[2] || 0];
};
/** Create a selection over `opts.mobjects`, seen through `opts.camera`. */
export function createSelection(opts) {
    const candidates = () => (typeof opts.mobjects === "function" ? opts.mobjects() : opts.mobjects) ?? [];
    let selected = [];
    const origins = new Map();
    const commit = (next) => {
        const unique = [];
        for (const m of next)
            if (m != null && !unique.includes(m))
                unique.push(m);
        const same = unique.length === selected.length && unique.every((m, i) => m === selected[i]);
        for (const m of Array.from(origins.keys()))
            if (!unique.includes(m))
                origins.delete(m);
        for (const m of unique)
            if (!origins.has(m))
                origins.set(m, centerOf(m));
        if (same)
            return;
        selected = unique;
        opts.onChange?.(selected);
    };
    const session = {
        get selected() { return selected; },
        isSelected: (m) => selected.includes(m),
        select(mobjects) { commit(mobjects == null ? [] : Array.isArray(mobjects) ? mobjects : [mobjects]); },
        add(...mobjects) { commit([...selected, ...mobjects]); },
        remove(...mobjects) { commit(selected.filter((m) => !mobjects.includes(m))); },
        toggle(m) { if (selected.includes(m))
            session.remove(m);
        else
            session.add(m); },
        clear() { commit([]); },
        selectAll() { commit(candidates().filter((m) => screenRectOf(m, opts.camera) != null)); },
        clickAt(px, py, o = {}) {
            const hit = pickAt(px, py, candidates(), opts.camera);
            if (o.toggle) {
                if (hit)
                    session.toggle(hit.mobject);
            }
            else
                commit(hit ? [hit.mobject] : []);
            return hit;
        },
        selectInRect(x0, y0, x1, y1, o = {}) {
            const left = Math.min(x0, x1), right = Math.max(x0, x1), top = Math.min(y0, y1), bottom = Math.max(y0, y1);
            const contain = o.mode === "contain";
            const hits = [];
            for (const m of candidates()) {
                const r = screenRectOf(m, opts.camera);
                if (!r)
                    continue;
                const inside = contain
                    ? r.x >= left && r.x + r.width <= right && r.y >= top && r.y + r.height <= bottom
                    : r.x <= right && r.x + r.width >= left && r.y <= bottom && r.y + r.height >= top;
                if (inside)
                    hits.push(m);
            }
            commit(o.add ? [...selected, ...hits] : hits);
            return hits;
        },
        highlights() {
            const list = candidates();
            const out = [];
            for (const m of selected) {
                const rect = screenRectOf(m, opts.camera);
                if (rect)
                    out.push({ mobject: m, index: list.indexOf(m), rect });
            }
            return out;
        },
        bounds() {
            const hs = session.highlights();
            if (!hs.length)
                return null;
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for (const { rect } of hs) {
                minX = Math.min(minX, rect.x);
                minY = Math.min(minY, rect.y);
                maxX = Math.max(maxX, rect.x + rect.width);
                maxY = Math.max(maxY, rect.y + rect.height);
            }
            return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
        },
        originOf(m) {
            const o = origins.get(m);
            return o ? [...o] : null;
        },
        copyAsCode(o = {}) {
            const list = candidates();
            const nameCount = new Map();
            for (const m of list) {
                const n = explicitName(m);
                if (n)
                    nameCount.set(n, (nameCount.get(n) ?? 0) + 1);
            }
            const lines = [];
            for (const m of selected) {
                const now = centerOf(m);
                if (!now)
                    continue;
                const was = origins.get(m) ?? now;
                const d = [now[0] - was[0], now[1] - was[1], now[2] - was[2]].map(r6);
                const moved = d.some((v) => v !== 0);
                if (!moved && !o.includeUnmoved)
                    continue;
                const call = o.form === "shift" ? `shift([${d.join(", ")}])` : `moveTo([${now.map(r6).join(", ")}])`;
                const cls = m?.constructor?.name ?? "Mobject";
                const index = list.indexOf(m);
                const where = index >= 0 ? `mobjects[${index}]` : "not in the scene's list";
                const name = explicitName(m);
                const usable = name != null && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) && !RESERVED.has(name) && (nameCount.get(name) ?? 1) === 1;
                if (usable)
                    lines.push(`${name}.${call};`);
                else {
                    const why = name == null ? "" : nameCount.get(name) > 1 ? `, name ${JSON.stringify(name)} is shared` : `, name ${JSON.stringify(name)} is not an identifier`;
                    lines.push(`mob.${call}; // ${cls}, ${where}${why}`);
                }
            }
            return lines.length ? lines.join("\n") + "\n" : "";
        },
    };
    return session;
}
/**
 * Draw the selection's highlight boxes on a 2D context that shares the
 * canvas's pixel space (an overlay canvas, or the scene canvas after the
 * frame). Draws nothing for an empty selection. Returns the boxes drawn.
 */
export function renderSelectionOverlay(ctx, session, style = {}) {
    const pad = style.padding ?? 4;
    const boxes = session.highlights().map(({ rect }) => ({ x: rect.x - pad, y: rect.y - pad, width: rect.width + 2 * pad, height: rect.height + 2 * pad }));
    if (!boxes.length)
        return boxes;
    ctx.save?.();
    ctx.strokeStyle = style.color ?? "#58C4DD";
    ctx.lineWidth = style.lineWidth ?? 2;
    ctx.setLineDash?.(style.dash ?? []);
    for (const b of boxes)
        ctx.strokeRect(b.x, b.y, b.width, b.height);
    ctx.restore?.();
    return boxes;
}
//# sourceMappingURL=selection.js.map