// Safe areas and exclusion zones (#204). Pure geometry: nothing here moves a
// mobject or needs a solver. Regions are resolved in CAMERA space (centered on
// the CURRENT visible frame, Y-up, scene units of that frame), so they stay put
// while the world pans; pass a camera (or `frameSpecOf(camera)`) and the frame
// size is read from it instead of assuming the 14.222 x 8 default. Use
// `SpaceConverter.convertRect` (spaces.ts) to express them in world or frame
// space. Rect `x`/`y` is the minimum-coordinate corner (bottom-left in this
// Y-up space).
//
//   regions     named frame / title / action / caption rectangles from insets
//               (asymmetric, with explicit units) or an explicit rect. `frame`
//               is resolved against the whole frame; title, action and caption
//               are measured against the `frame` REGION (a letterboxed or
//               bleed-inset picture area), not the raw frame
//   exclusions  rectangles that reserve part of the frame (logo, speaker,
//               caption band): static, time-windowed (reserve/release) or
//               moving (keyframed), each optionally `intentional` (overlap
//               allowed) and optionally expanded by a margin
//   usable      the part of a region left after exclusions (and includes)
//
// Presets are versioned (`id@N`); never edit a published preset, add a new one.
import { SPACES, freezeDeep, insetRect, intersectRects, overlapArea, rectArea, rectContains, rectFail, rectIsEmpty, rectOk, rectValue, } from "./geometry.js";
import { syncCamera, visibleFrame } from "./spaces.js";
/** Versioned presets. Add new versions; never change an existing one. */
export const SAFE_AREA_PRESETS = Object.freeze({
    // Classic broadcast percentages: action safe 93%, title safe 90% of each dimension.
    "broadcast-90-93@1": {
        id: "broadcast-90-93@1",
        action: { units: "fraction", insets: { top: 0.035, right: 0.035, bottom: 0.035, left: 0.035 } },
        title: { units: "fraction", insets: { top: 0.05, right: 0.05, bottom: 0.05, left: 0.05 } },
        caption: { units: "fraction", insets: { top: 0.78, right: 0.05, bottom: 0.05, left: 0.05 } },
    },
    // Portrait short-form: reserve the platform's top bar and the lower caption/button stack.
    // Approximate and platform-agnostic; override the numbers for a specific app.
    "vertical-social@1": {
        id: "vertical-social@1",
        action: { units: "fraction", insets: { top: 0.1, right: 0.06, bottom: 0.2, left: 0.06 } },
        title: { units: "fraction", insets: { top: 0.12, right: 0.08, bottom: 0.25, left: 0.08 } },
        caption: { units: "fraction", insets: { top: 0.7, right: 0.12, bottom: 0.12, left: 0.06 } },
    },
    // Square feed posts: even margins, caption band at the bottom.
    "square-feed@1": {
        id: "square-feed@1",
        action: { units: "fraction", insets: { top: 0.05, right: 0.05, bottom: 0.05, left: 0.05 } },
        title: { units: "fraction", insets: { top: 0.08, right: 0.08, bottom: 0.08, left: 0.08 } },
        caption: { units: "fraction", insets: { top: 0.75, right: 0.08, bottom: 0.06, left: 0.08 } },
    },
});
/**
 * The frame size a camera shows right now (camera zoom and MovingCamera frame
 * zoom included), with its pixel size. Use it, or pass the camera itself to
 * {@link resolveSafeAreas}, instead of hard-coding 14.222 x 8.
 */
export function frameSpecOf(camera) {
    const cam = syncCamera(camera);
    const v = visibleFrame(cam);
    return { width: v.width, height: v.height, pixelWidth: cam.pixelWidth, pixelHeight: cam.pixelHeight };
}
function isCamera(x) {
    return typeof x.toPixel === "function";
}
/** Frame rect centered on the camera-space origin. */
export function frameRect(frame) {
    return { x: -frame.width / 2, y: -frame.height / 2, width: frame.width, height: frame.height };
}
function toScene(len, unit, axisSize, pixels, diags, region) {
    if (unit === "scene")
        return len;
    if (unit === "fraction")
        return len * axisSize;
    if (pixels == null || pixels <= 0) {
        diags.push({ reason: "missing-pixel-size", severity: "error", message: `region "${region}" uses px units but the frame has no pixel size`, region });
        return NaN;
    }
    return (len / pixels) * axisSize;
}
function resolveRegion(spec, name, frame, base, diags) {
    if (!spec)
        return name === "frame" ? base : null;
    if (spec.rect) {
        const r = spec.rect;
        const x = toScene(r.x, spec.units, frame.width, frame.pixelWidth, diags, name);
        const wd = toScene(r.width, spec.units, frame.width, frame.pixelWidth, diags, name);
        const yTop = toScene(r.y, spec.units, frame.height, frame.pixelHeight, diags, name);
        const ht = toScene(r.height, spec.units, frame.height, frame.pixelHeight, diags, name);
        const out = { x: base.x + x, y: base.y + base.height - yTop - ht, width: wd, height: ht };
        return validate(out, name, base, diags);
    }
    const ins = spec.insets ?? {};
    const get = (v, size, px) => toScene(v ?? 0, spec.units, size, px, diags, name);
    const scene = {
        top: get(ins.top, frame.height, frame.pixelHeight),
        bottom: get(ins.bottom, frame.height, frame.pixelHeight),
        left: get(ins.left, frame.width, frame.pixelWidth),
        right: get(ins.right, frame.width, frame.pixelWidth),
    };
    if (![scene.top, scene.bottom, scene.left, scene.right].every(Number.isFinite)) {
        diags.push({ reason: "invalid-region", severity: "error", message: `region "${name}" has a non-finite inset`, region: name });
        return null;
    }
    const raw = {
        x: base.x + scene.left, y: base.y + scene.bottom,
        width: base.width - scene.left - scene.right, height: base.height - scene.top - scene.bottom,
    };
    if (raw.width <= 0 || raw.height <= 0) {
        diags.push({ reason: "empty-region", severity: "error", message: `region "${name}" is empty: its insets leave no area`, region: name });
        return null;
    }
    return validate(insetRect(base, scene, "up"), name, base, diags);
}
function validate(r, name, base, diags) {
    if (![r.x, r.y, r.width, r.height].every(Number.isFinite) || r.width < 0 || r.height < 0) {
        diags.push({ reason: "invalid-region", severity: "error", message: `region "${name}" is not a valid rectangle`, region: name });
        return null;
    }
    if (rectIsEmpty(r)) {
        diags.push({ reason: "empty-region", severity: "error", message: `region "${name}" is empty`, region: name });
        return null;
    }
    if (!rectContains(base, r, 1e-9)) {
        diags.push({ reason: "region-outside-frame", severity: "warning", message: `region "${name}" extends past the ${name === "frame" ? "frame" : "frame region"}`, region: name });
    }
    return r;
}
function lerpRect(a, b, k) {
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, width: a.width + (b.width - a.width) * k, height: a.height + (b.height - a.height) * k };
}
/** Rect of an exclusion at time `t`, or null if inactive/invalid. */
export function exclusionAt(ex, t) {
    const mode = ex.mode ?? "exclude";
    const active = (ex.from == null || t >= ex.from) && (ex.to == null || t < ex.to);
    let rect = null;
    if (active) {
        if (ex.keyframes && ex.keyframes.length) {
            const k = [...ex.keyframes].sort((p, q) => p.t - q.t);
            if (t <= k[0].t)
                rect = k[0].rect;
            else if (t >= k[k.length - 1].t)
                rect = k[k.length - 1].rect;
            else {
                const i = k.findIndex((p) => p.t > t);
                const a = k[i - 1], b = k[i];
                rect = lerpRect(a.rect, b.rect, (t - a.t) / (b.t - a.t));
            }
        }
        else
            rect = ex.rect ?? null;
        if (rect && ex.expand) {
            const w = rect.width + 2 * ex.expand, h = rect.height + 2 * ex.expand;
            rect = w < 0 || h < 0 ? null : { x: rect.x - ex.expand, y: rect.y - ex.expand, width: w, height: h };
        }
    }
    return { id: ex.id, mode, active, rect, allowOverlap: [...(ex.allowOverlap ?? [])] };
}
/** Rectangles covering `base` minus `holes` (disjoint, axis-aligned, sorted by y then x). */
export function subtractRects(base, holes) {
    let pieces = [base];
    for (const h of holes) {
        const next = [];
        for (const p of pieces) {
            const i = intersectRects(p, h);
            if (!i || rectArea(i) <= 0) {
                next.push(p);
                continue;
            }
            const px1 = p.x + p.width, py1 = p.y + p.height, ix1 = i.x + i.width, iy1 = i.y + i.height;
            if (i.y > p.y)
                next.push({ x: p.x, y: p.y, width: p.width, height: i.y - p.y });
            if (iy1 < py1)
                next.push({ x: p.x, y: iy1, width: p.width, height: py1 - iy1 });
            if (i.x > p.x)
                next.push({ x: p.x, y: i.y, width: i.x - p.x, height: i.height });
            if (ix1 < px1)
                next.push({ x: ix1, y: i.y, width: px1 - ix1, height: i.height });
        }
        pieces = next;
    }
    return pieces.filter((p) => p.width > 1e-12 && p.height > 1e-12).sort((a, b) => a.y - b.y || a.x - b.x);
}
/**
 * Resolve named regions and exclusion zones at time `time` for a frame. Inputs are
 * never mutated; the result is frozen and independent of any solver.
 */
export function resolveSafeAreas(frameOrCamera, spec, exclusions = [], time = 0) {
    const frame = isCamera(frameOrCamera) ? frameSpecOf(frameOrCamera) : frameOrCamera;
    const diags = [];
    const base = frameRect(frame);
    const rects = { frame: null, title: null, action: null, caption: null };
    rects.frame = resolveRegion(spec.frame, "frame", frame, base, diags);
    // Title / action / caption are measured against the FRAME REGION (a letterbox
    // or bleed inset), so fractions and insets mean what they say inside it.
    const fr = rects.frame ?? base;
    const sub = {
        width: fr.width, height: fr.height,
        pixelWidth: frame.pixelWidth != null ? frame.pixelWidth * (fr.width / frame.width) : undefined,
        pixelHeight: frame.pixelHeight != null ? frame.pixelHeight * (fr.height / frame.height) : undefined,
    };
    rects.title = resolveRegion(spec.title, "title", sub, fr, diags);
    rects.action = resolveRegion(spec.action, "action", sub, fr, diags);
    rects.caption = resolveRegion(spec.caption, "caption", sub, fr, diags);
    // Unspecified title/action default to the frame so callers can always ask.
    if (!spec.action)
        rects.action = rects.frame;
    if (!spec.title)
        rects.title = rects.action;
    if (!spec.caption)
        rects.caption = null;
    const regions = {};
    for (const name of ["frame", "title", "action", "caption"]) {
        const r = rects[name];
        if (r) {
            regions[name] = rectOk(r);
            continue;
        }
        const why = [...diags].reverse().find((d) => d.region === name);
        regions[name] = rectFail(why ? why.reason : "not-specified", undefined, why?.message);
    }
    const resolved = exclusions.map((e) => exclusionAt(e, time));
    for (let i = 0; i < exclusions.length; i++) {
        const r = resolved[i];
        const e = exclusions[i];
        if (r.active && !r.rect) {
            diags.push({ reason: "exclusion-invalid", severity: "error", message: `exclusion "${e.id}" has no valid rectangle at t=${time}`, exclusion: e.id });
        }
        if (r.rect && rects.frame && !intersectRects(r.rect, rects.frame)) {
            diags.push({ reason: "exclusion-outside-region", severity: "info", message: `exclusion "${e.id}" lies outside the frame`, exclusion: e.id });
        }
    }
    const excl = resolved.filter((r) => r.active && r.rect && r.mode === "exclude").map((r) => r.rect);
    const incl = resolved.filter((r) => r.active && r.rect && r.mode === "include").map((r) => r.rect);
    for (let i = 0; i < excl.length; i++) {
        for (let j = i + 1; j < excl.length; j++) {
            if (overlapArea(excl[i], excl[j]) > 0) {
                diags.push({ reason: "exclusions-overlap", severity: "info", message: "two active exclusion zones overlap; they are merged when computing usable space" });
            }
        }
    }
    let usable = [];
    const action = rects.action;
    if (action) {
        let pieces = subtractRects(action, excl);
        if (incl.length) {
            const kept = [];
            for (const p of pieces)
                for (const inc of incl) {
                    const i = intersectRects(p, inc);
                    if (i && rectArea(i) > 0)
                        kept.push(i);
                }
            pieces = kept;
        }
        usable = pieces;
        if (usable.length === 0) {
            diags.push({ reason: "usable-empty", severity: "warning", message: "no usable area remains in the action region after exclusions" });
        }
    }
    const cs = SPACES.camera;
    return freezeDeep({
        version: 1, space: { name: cs.name, units: cs.units, origin: cs.origin, yAxis: cs.yAxis }, time, frame: base, regions,
        exclusions: resolved, usable, diagnostics: diags,
    });
}
/**
 * Test a camera-space rect (optionally a content id for intentional-overlap exceptions)
 * against resolved areas. `region` selects which named region must contain the rect (default `action`).
 * Active `include` zones restrict where content may go; `exclude` zones collide.
 */
export function checkPlacement(rect, areas, opts = {}) {
    const area = rectArea(rect);
    // The picture area: the frame region when there is one (letterbox / bleed), else the whole frame.
    const frame = rectValue(areas.regions.frame) ?? areas.frame;
    const inter = intersectRects(rect, frame);
    const frameVisibleFraction = area > 0 ? (inter ? rectArea(inter) / area : 0) : (inter ? 1 : 0);
    const regionState = {};
    for (const name of ["frame", "title", "action", "caption"]) {
        const r = rectValue(areas.regions[name]);
        if (!r) {
            regionState[name] = "unavailable";
            continue;
        }
        if (rectContains(r, rect, 1e-9))
            regionState[name] = "inside";
        else
            regionState[name] = intersectRects(rect, r) && overlapArea(rect, r) > 0 ? "overflow" : (area === 0 && intersectRects(rect, r) ? "overflow" : "outside");
    }
    const collisions = [];
    const includes = [];
    for (const r of areas.exclusions) {
        if (!r.active || !r.rect)
            continue;
        if (r.mode === "include") {
            includes.push(r.rect);
            continue;
        }
        const a = overlapArea(rect, r.rect);
        if (a > 1e-12) {
            const intentional = r.allowOverlap.includes("*") || (opts.contentId != null && r.allowOverlap.includes(opts.contentId));
            collisions.push({ id: r.id, area: a, intentional });
        }
    }
    let outsideInclude = null;
    if (includes.length) {
        const left = subtractRects(rect, includes);
        outsideInclude = left.reduce((acc, p) => acc + rectArea(p), 0);
        // A zero-area rect is inside when its point lies in some include zone.
        if (area === 0)
            outsideInclude = includes.some((z) => rectContains(z, rect, 1e-9)) ? 0 : 1;
    }
    const want = rectValue(areas.regions[opts.region ?? "action"]);
    const contained = !!want && rectContains(want, rect, 1e-9);
    const includeOk = outsideInclude == null || outsideInclude <= 1e-12 * Math.max(1, area);
    const ok = contained && includeOk && collisions.every((c) => c.intentional);
    return { inFrame: frameVisibleFraction >= 1 - 1e-12, frameVisibleFraction, regions: regionState, collisions, outsideInclude, ok };
}
//# sourceMappingURL=safe_areas.js.map