// Studio authoring helpers for skeleton rigs (epic #61, #92). Everything here is
// framework-agnostic and renderer-independent:
//  - `rigToControls` / `applyRigControl`: turn a rig's constraints, IK chains and
//    joint limits into `PropControl`-shaped descriptors (plus a live `value` and a
//    `set()` that writes through and refreshes), for any props panel to render.
//  - `ikHandles` / `pickIKHandle` / `createIKDrag` / `attachIKDrag`: grab an IK
//    target (or pin) in the viewport and drag it; the chain re-solves per move.
// No DOM is touched except through the `canvas` you pass to `attachIKDrag`. 2D
// cameras only (the pixel -> world map is the camera's own affine `toPixel`).
const num = (v, what) => {
    if (v === undefined || v === null || (typeof v === "string" && v.trim() === ""))
        return undefined;
    const n = typeof v === "number" ? v : Number(v);
    if (!Number.isFinite(n))
        throw new TypeError(`rig control ${what}: expected a finite number (got ${String(v)})`);
    return n;
};
const need = (v, what) => {
    if (v === undefined)
        throw new TypeError(`rig control ${what}: a value is required`);
    return v;
};
/**
 * Describe a rig's editable parameters as controls. Listed: per constraint
 * `enabled` plus its value fields (connector `slide` when it is a number,
 * weighted `weight.<joint>`, angleLock `reference`/`multiplier`/`offset`,
 * stretch `min`/`max`/`restLength`/`widthResponse`); the set's fixed-point
 * `rig.iterations` / `rig.tolerance`; per IK chain `bendSide`, `allowStretch`,
 * `pinned` (and a numeric `effectorAngle`); per bone `limit.min` / `limit.max`.
 * Structural fields (bones, anchors) are not editable and are not listed.
 */
export function rigToControls(target) {
    const { skeleton: sk } = target;
    const m = sk.model;
    const out = [];
    const add = (c) => out.push({ label: c.name, ...c });
    const refresh = () => { sk.refresh(); };
    const cs = sk.constraints;
    if (cs) {
        for (const id of cs.ids()) {
            const c = cs.get(id);
            const base = `constraint:${id}`;
            add({ group: "constraint", name: `${base}.enabled`, control: "checkbox", value: c.enabled, set: (v) => { c.enabled = !!v; refresh(); } });
            const numField = (field, opts = {}) => add({
                group: "constraint", name: `${base}.${field}`, control: "number", value: c[field], min: opts.min,
                set: (v) => {
                    const n = num(v, `${base}.${field}`);
                    if (n === undefined) {
                        if (!opts.clearable)
                            need(n, `${base}.${field}`);
                        delete c[field];
                    }
                    else
                        c[field] = n;
                    refresh();
                },
            });
            switch (c.type) {
                case "connector":
                    if (typeof c.slide === "number")
                        numField("slide");
                    break;
                case "weighted":
                    for (const a of c.anchors) {
                        add({ group: "constraint", name: `${base}.weight.${a.joint}`, control: "number", value: a.weight, set: (v) => { a.weight = need(num(v, `${base}.weight.${a.joint}`), `${base}.weight.${a.joint}`); refresh(); } });
                    }
                    break;
                case "angleLock":
                    add({ group: "constraint", name: `${base}.reference`, control: "select", options: ["parent", "world"], value: c.reference ?? "parent", set: (v) => {
                            if (v !== "parent" && v !== "world")
                                throw new Error(`rig control ${base}.reference: must be "parent" or "world"`);
                            c.reference = v;
                            refresh();
                        } });
                    numField("multiplier");
                    numField("offset");
                    break;
                case "stretch":
                    numField("min", { min: 0 });
                    numField("max", { min: 0 });
                    numField("restLength", { min: 0, clearable: true });
                    numField("widthResponse", { clearable: true });
                    break;
            }
        }
        add({ group: "rig", name: "rig.iterations", control: "number", min: 1, value: cs.iterations, set: (v) => { cs.configure({ iterations: need(num(v, "rig.iterations"), "rig.iterations") }); refresh(); } });
        add({ group: "rig", name: "rig.tolerance", control: "number", min: 0, value: cs.tolerance, set: (v) => { cs.configure({ tolerance: need(num(v, "rig.tolerance"), "rig.tolerance") }); refresh(); } });
    }
    for (const [key, ik] of Object.entries(target.chains ?? {})) {
        const base = `ik:${key}`;
        add({ group: "ik", name: `${base}.bendSide`, control: "select", options: ["left", "right", "auto"], value: ik.bendSide, set: (v) => {
                if (v !== "left" && v !== "right" && v !== "auto")
                    throw new Error(`rig control ${base}.bendSide: must be left, right or auto`);
                ik.bendSide = v;
                ik.solve();
            } });
        add({ group: "ik", name: `${base}.allowStretch`, control: "checkbox", value: ik.allowStretch, set: (v) => { ik.allowStretch = !!v; ik.solve(); } });
        add({ group: "ik", name: `${base}.pinned`, control: "checkbox", value: ik.pinned, set: (v) => { if (v)
                ik.pin();
            else
                ik.unpin(); } });
        if (typeof ik.effectorAngle === "number") {
            add({ group: "ik", name: `${base}.effectorAngle`, control: "number", value: ik.effectorAngle, set: (v) => { ik.effectorAngle = need(num(v, `${base}.effectorAngle`), `${base}.effectorAngle`); ik.solve(); } });
        }
    }
    for (const id of m.ids) {
        for (const end of ["min", "max"]) {
            const name = `bone:${id}.limit.${end}`;
            add({ group: "bone", name, control: "number", value: m.limitsOf(id)?.[end], set: (v) => {
                    const n = num(v, name);
                    const next = { ...(m.limitsOf(id) ?? {}) };
                    if (n === undefined)
                        delete next[end];
                    else
                        next[end] = n;
                    m.setLimits(id, Object.keys(next).length ? next : null);
                } });
        }
    }
    return out;
}
/** Set one control by name (see `rigToControls`). Throws on an unknown name or invalid value. */
export function applyRigControl(target, name, value) {
    const c = rigToControls(target).find((x) => x.name === name);
    if (!c)
        throw new Error(`applyRigControl: unknown control "${name}"`);
    c.set(value);
}
export function ikHandles(chains) {
    return Object.entries(chains).map(([name, chain]) => ({ name, chain, position: chain.currentTarget() }));
}
/** The nearest handle within `radiusPx` (default 14) of pixel (px, py), or null. */
export function pickIKHandle(px, py, chains, camera, radiusPx = 14) {
    let best = null, bd = radiusPx;
    for (const h of ikHandles(chains)) {
        const [sx, sy] = camera.toPixel([h.position[0], h.position[1], 0]);
        const d = Math.hypot(sx - px, sy - py);
        if (d <= bd) {
            best = h;
            bd = d;
        }
    }
    return best;
}
/** Pixel -> world (z = 0) for a 2D camera, by inverting its affine `toPixel`. */
function pixelToWorld(camera, px, py) {
    const o = camera.toPixel([0, 0, 0]), ex = camera.toPixel([1, 0, 0]), ey = camera.toPixel([0, 1, 0]);
    const a = ex[0] - o[0], b = ey[0] - o[0], c = ex[1] - o[1], d = ey[1] - o[1];
    const det = a * d - b * c;
    if (Math.abs(det) < 1e-12)
        return [0, 0];
    const dx = px - o[0], dy = py - o[1];
    return [(d * dx - b * dy) / det, (-c * dx + a * dy) / det];
}
/**
 * Pure drag state machine. Dragging replaces the chain's target with the fixed
 * dragged point (or moves the pin when the chain is pinned), preserving the grab
 * offset, and calls `chain.solve()` on every move. The new target stays after
 * release (re-assign `chain.target` to restore a driven one).
 */
export function createIKDrag(opts) {
    let grabbed = null;
    let offset = [0, 0];
    return {
        get active() { return grabbed ? grabbed.name : null; },
        pointerDown(px, py) {
            const h = pickIKHandle(px, py, opts.chains, opts.camera, opts.pickRadius);
            if (!h)
                return null;
            const w = pixelToWorld(opts.camera, px, py);
            offset = [h.position[0] - w[0], h.position[1] - w[1]];
            grabbed = h;
            return h;
        },
        pointerMove(px, py) {
            if (!grabbed)
                return false;
            const w = pixelToWorld(opts.camera, px, py);
            const p = [w[0] + offset[0], w[1] + offset[1]];
            const ch = grabbed.chain;
            if (ch.pinned)
                ch.pin(p);
            else
                ch.target = () => [p[0], p[1]];
            ch.solve();
            grabbed.position = p;
            opts.onChange?.(grabbed);
            return true;
        },
        pointerUp() { grabbed = null; },
    };
}
/** Wire `createIKDrag` to pointer events on `canvas`; `detach()` removes the listeners. */
export function attachIKDrag(canvas, camera, opts) {
    const drag = createIKDrag({ ...opts, camera });
    const pos = (ev) => {
        const r = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { left: 0, top: 0 };
        return [ev.clientX - r.left, ev.clientY - r.top];
    };
    const down = (ev) => { const [x, y] = pos(ev); if (drag.pointerDown(x, y))
        canvas.setPointerCapture?.(ev.pointerId); };
    const move = (ev) => { const [x, y] = pos(ev); if (drag.pointerMove(x, y))
        opts.render(); };
    const up = (ev) => { if (drag.active !== null)
        canvas.releasePointerCapture?.(ev.pointerId); drag.pointerUp(); };
    canvas.addEventListener?.("pointerdown", down);
    canvas.addEventListener?.("pointermove", move);
    canvas.addEventListener?.("pointerup", up);
    canvas.addEventListener?.("pointerleave", up);
    return {
        detach() {
            canvas.removeEventListener?.("pointerdown", down);
            canvas.removeEventListener?.("pointermove", move);
            canvas.removeEventListener?.("pointerup", up);
            canvas.removeEventListener?.("pointerleave", up);
        },
    };
}
//# sourceMappingURL=rig.js.map