// Explainer icons, drawn as plain vector paths (no bundled SVG, no font):
// Checkmark, Exmark, and the two bubbles (SpeechBubble, ThoughtBubble) with
// their shared Bubble base. Named after ManimGL's `svg/drawings.py`, which
// builds the same shapes from TeX dingbats and SVG files; these are original
// outlines, so they render identically in Node and the browser and need
// neither MathJax nor an asset. The ones made of several parts (Clock,
// DieFace, Speedometer, ...) are in icons_composite.ts, and VectorizedEarth is
// behind its own entry point (src/earth.ts).
import { VMobject } from "./VMobject.js";
import { Mobject } from "./Mobject.js";
import { Polygon } from "./geometry.js";
import * as V from "../core/math/vector.js";
import { GREEN, RED, WHITE, BLACK } from "../core/color.js";
/** Outline of a polyline drawn `thickness` wide with mitred joins and square ends: left side out, right side back. */
function thickPolyline(path, thickness) {
    const h = thickness / 2;
    const normals = [];
    for (let i = 0; i + 1 < path.length; i++) {
        const dx = path[i + 1][0] - path[i][0], dy = path[i + 1][1] - path[i][1];
        const len = Math.hypot(dx, dy) || 1;
        normals.push([-dy / len, dx / len]);
    }
    const side = (sign) => path.map((p, i) => {
        const a = normals[Math.max(0, i - 1)], b = normals[Math.min(normals.length - 1, i)];
        // Mitre: the point at distance h from both neighbouring segments.
        const mx = a[0] + b[0], my = a[1] + b[1];
        const k = (sign * h) / Math.max(1e-9, (mx * a[0] + my * a[1]) / 2) / 2;
        return [p[0] + mx * k, p[1] + my * k, 0];
    });
    return [...side(1), ...side(-1).reverse()];
}
function finishIcon(icon, config) {
    icon.setHeight(config.height ?? 0.5);
    icon.moveTo(config.point ?? V.ORIGIN);
}
/** A filled tick (ManimGL `Checkmark`). Green by default. */
export class Checkmark extends Polygon {
    constructor(config = {}) {
        super(thickPolyline([[-0.5, 0.05, 0], [-0.15, -0.35, 0], [0.5, 0.45, 0]], 0.17), {
            color: GREEN, fillOpacity: 1, strokeWidth: 0, ...config,
        });
        finishIcon(this, config);
    }
}
/** A filled diagonal cross (ManimGL `Exmark`). Red by default. To cross out another mobject, use `Cross`. */
export class Exmark extends Polygon {
    constructor(config = {}) {
        // A plus sign with arms of half-width a, turned 45 degrees.
        const a = 0.12, l = 0.6;
        const plus = [[a, a], [a, l], [-a, l], [-a, a], [-l, a], [-l, -a], [-a, -a], [-a, -l], [a, -l], [a, -a], [l, -a], [l, a]];
        const c = Math.SQRT1_2;
        super(plus.map(([x, y]) => [c * (x - y), c * (x + y), 0]), {
            color: RED, fillOpacity: 1, strokeWidth: 0, ...config,
        });
        finishIcon(this, config);
    }
}
/** Handle length that makes a cubic Bezier quarter turn of radius 1 a circular arc. */
const KAPPA = 0.5522847498;
/**
 * Shared behaviour of `SpeechBubble` and `ThoughtBubble` (ManimGL `Bubble`): a body with a tail whose end, the tip,
 * points at the speaker. Not meant to be constructed directly; it has no outline of its own.
 */
export class Bubble extends VMobject {
    /** The side the tail leaves on, `-1` (left) or `1` (right): as constructed, or as `pinTo(..., { autoFlip: true })` turned it. */
    directionSign;
    /** The mobject placed inside the body, if any. */
    content = null;
    /** Indices of the points whose mean is the tip. */
    _tipPoints = [];
    /** Indices of points placed evenly around the body (the tail left out), whose mean is the body's center. */
    _bodyPoints = [];
    _buff;
    constructor(config = {}) {
        const { width: _w, height: _h, direction, content: _c, buff, point: _p, ...style } = config;
        super({ strokeColor: WHITE, strokeWidth: 3, fillColor: BLACK, fillOpacity: 0.8, ...style });
        this.directionSign = (direction?.[0] ?? -1) > 0 ? 1 : -1;
        this._buff = buff ?? 0.3;
    }
    /** Body size for the configured width/height, else fitted to the content, else `fallback`. */
    _bodySize(config, fallback) {
        const fitted = config.content ? this._fit(config.content.getWidth(), config.content.getHeight()) : fallback;
        return [config.width ?? fitted[0], config.height ?? fitted[1]];
    }
    /** Replace the outline by one with a body `w` by `h` centered on the origin. */
    _draw(_w, _h) { }
    /** The body size that fits content `w` by `h` with the bubble's `buff` around it. */
    _fit(w, h) {
        return [w + 2 * this._buff, h + 2 * this._buff];
    }
    _finish(config) {
        if (config.point)
            this.shift(V.sub(config.point, this.getBodyCenter()));
        if (config.content)
            this.addContent(config.content);
    }
    /** The end of the tail: the point that goes next to the speaker. Follows shifts, scales and rotations of the bubble. */
    getTip() {
        return this._mean(this._tipPoints);
    }
    _mean(indices) {
        const sum = [0, 0, 0];
        for (const i of indices)
            for (let k = 0; k < 3; k++)
                sum[k] += this.points[i][k];
        return sum.map((v) => v / Math.max(1, indices.length));
    }
    /** Center of the body, where content goes (the tail is not counted). */
    getBodyCenter() {
        return this._mean(this._bodyPoints);
    }
    /** Move the whole bubble (and its content) so the tip is at `point`. */
    moveTipTo(point) {
        return this.shift(V.sub(point, this.getTip()));
    }
    /**
     * Put the tip on a speaker: for a mobject, its upper corner on the side away from the tail (a bubble whose tail
     * leaves on the left sits up and to the right of the speaker, as in ManimGL); for a point, that point.
     *
     * `autoFlip: true` (ManimGL's `auto_flip`) first mirrors the bubble when that leaves it room: a speaker in the right
     * half of the frame gets a tail on the right, so the bubble leans back over the frame, and the left half the reverse.
     * A speaker exactly in the middle, x = 0, changes nothing. The content is never mirrored.
     */
    pinTo(target, options = {}) {
        if (options.autoFlip) {
            const x = target instanceof Mobject ? target.getCenter()[0] : target[0];
            if (Math.abs(x) > 1e-9 && Math.sign(x) !== this.directionSign)
                this._flipOutline();
        }
        if (target instanceof Mobject)
            return this.moveTipTo(target.getCorner([-this.directionSign, 1, 0]));
        return this.moveTipTo(target);
    }
    /** Center `mobject` in the body without adding it. */
    positionMobjectInside(mobject) {
        mobject.moveTo(this.getBodyCenter());
        return this;
    }
    /** Mirror the outline, not the content, left to right about the body's center. */
    _flipOutline() {
        const x = this.getBodyCenter()[0];
        this.points = this.points.map((p) => [2 * x - p[0], p[1], p[2]]);
        this.directionSign = this.directionSign < 0 ? 1 : -1;
    }
    /**
     * Center `mobject` in the body and add it as a submobject, replacing earlier content. The body keeps its size unless
     * `resize: true`, which calls `resizeToContent()` afterwards.
     */
    addContent(mobject, options = {}) {
        if (this.content)
            this.remove(this.content);
        this.positionMobjectInside(mobject);
        this.content = mobject;
        this.add(mobject);
        return options.resize ? this.resizeToContent() : this;
    }
    /**
     * Redraw the outline to fit the content as it is now (ManimGL's `resize_to_content`), larger or smaller, with `buff`
     * around it (default: the bubble's own). The tip stays where it is, so a pinned bubble stays pinned. The new outline
     * is upright, with the tail and corners as constructed: a rotation or scale of the bubble is not kept in it. Without
     * content nothing changes.
     */
    resizeToContent(buff) {
        if (!this.content)
            return this;
        if (buff != null)
            this._buff = buff;
        const tip = this.getTip();
        const z = this.getBodyCenter()[2];
        const [w, h] = this._fit(this.content.getWidth(), this.content.getHeight());
        this.points = [];
        this.subpathStarts = [];
        this._draw(w, h);
        this.points = this.points.map((p) => [p[0], p[1], p[2] + z]);
        const move = V.sub(tip, this.getTip());
        this.points = this.points.map((p) => V.add(p, move));
        this.positionMobjectInside(this.content);
        return this;
    }
    /** Partial-movie-cache fingerprint: a bubble and its mirror image have the same center and point count. */
    _fingerprintExtra() {
        // An outline replaced from elsewhere (become(), a Transform) may have fewer points than the tip's indices.
        return this._tipPoints.length && this._tipPoints.every((i) => i < this.points.length) ? `tip:${this.getTip().map((v) => Math.round(v * 1000)).join(",")}` : "";
    }
    copy(options) {
        const c = super.copy(options);
        const at = this.content ? this.submobjects.indexOf(this.content) : -1;
        c.content = at >= 0 ? c.submobjects[at] : null;
        return c;
    }
}
/** A rounded box with a pointed tail (ManimGL `SpeechBubble`), one closed path. */
export class SpeechBubble extends Bubble {
    _cornerRadius;
    _tailHeight;
    constructor(config = {}) {
        const { cornerRadius, tailHeight, ...bubble } = config;
        super(bubble);
        this._cornerRadius = cornerRadius ?? 0.3;
        this._tailHeight = tailHeight ?? 0.6;
        this._draw(...this._bodySize(config, [3, 2]));
        this._finish(config);
    }
    _fit(w, h) {
        const [bw, bh] = super._fit(w, h);
        return [Math.max(bw, 1.2), Math.max(bh, 0.8)];
    }
    _draw(w, h) {
        const r = Math.max(0, Math.min(this._cornerRadius, w / 2, h / 2));
        const tail = this._tailHeight;
        const s = this.directionSign;
        const x = w / 2, y = h / 2, k = r * KAPPA;
        // The tail leaves the bottom edge near the `direction` side and leans further that way.
        const flat = Math.max(0, w - 2 * r);
        const near = s * (x - r - 0.1 * flat), far = s * (x - r - 0.35 * flat);
        const tip = [s * (x - r + 0.05 * flat), -y - tail, 0];
        // Mirror the outline for a tail on the right, so both directions are drawn in the same order.
        const m = (px, py) => [-s * px, py, 0];
        // Counter-clockwise for the left-hand tail, starting on the bottom edge on the far side of the tail.
        this.startNewPath(m(x - r, -y));
        this.addCubicBezier(m(x - r + k, -y), m(x, -y + r - k), m(x, -y + r));
        this.addLineTo(m(x, y - r));
        this.addCubicBezier(m(x, y - r + k), m(x - r + k, y), m(x - r, y));
        this.addLineTo(m(-x + r, y));
        this.addCubicBezier(m(-x + r - k, y), m(-x, y - r + k), m(-x, y - r));
        this.addLineTo(m(-x, -y + r));
        this.addCubicBezier(m(-x, -y + r - k), m(-x + r - k, -y), m(-x + r, -y));
        this.addLineTo([near, -y, 0]);
        this.addLineTo(tip);
        this._tipPoints = [this.points.length - 1];
        this.addLineTo([far, -y, 0]);
        this.close();
        // The eight anchors where the corners meet the sides: symmetric about the body's center.
        this._bodyPoints = Array.from({ length: 8 }, (_, i) => 3 * i);
    }
}
/** A cloud with a trail of three shrinking bubbles (ManimGL `ThoughtBubble`): four subpaths of one mobject. */
export class ThoughtBubble extends Bubble {
    _bumps;
    _tailHeight;
    constructor(config = {}) {
        const { bumps, tailHeight, ...bubble } = config;
        super(bubble);
        this._bumps = Math.max(5, Math.round(bumps ?? 9));
        this._tailHeight = tailHeight ?? 0.9;
        this._draw(...this._bodySize(config, [3, 2]));
        this._finish(config);
    }
    _fit(w, h) {
        // Content sits inside the ellipse the bumps stand on, so the ellipse is the content's box times sqrt(2).
        const [bw, bh] = super._fit(w, h);
        return [Math.max(bw * Math.SQRT2, 1.6), Math.max(bh * Math.SQRT2, 1.1)];
    }
    _draw(w, h) {
        const n = this._bumps;
        const tail = this._tailHeight;
        const s = this.directionSign;
        const rx = w / 2, ry = h / 2;
        const on = (a, grow = 1) => [rx * grow * Math.cos(a), ry * grow * Math.sin(a), 0];
        const step = (2 * Math.PI) / n;
        // Each bump is one cubic between neighbouring points of the ellipse, its handles pushed outwards.
        this.startNewPath(on(0));
        for (let i = 0; i < n; i++) {
            const a = i * step;
            this.addCubicBezier(on(a + 0.12 * step, 1.32), on(a + 0.88 * step, 1.32), on(i + 1 === n ? 0 : a + step));
        }
        // The bumps' anchors are evenly spaced on the ellipse (the last one repeats the first).
        this._bodyPoints = Array.from({ length: n }, (_, i) => 3 * i);
        // The trail: three circles from under the body towards the thinker, each smaller than the last.
        const radii = [0.2, 0.13, 0.08].map((r) => r * Math.min(1, ry));
        const fromY = -ry * 1.35 - radii[0];
        const from = [s * 0.45 * rx, fromY, 0];
        const to = [s * (0.45 * rx + 0.55 * tail), Math.min(-ry - tail, fromY - 2 * radii[0]), 0];
        radii.forEach((r, i) => {
            const t = i / (radii.length - 1);
            const c = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, 0];
            const k = r * KAPPA;
            const start = this.points.length;
            this.startNewPath([c[0] + r, c[1], 0]);
            this.addCubicBezier([c[0] + r, c[1] + k, 0], [c[0] + k, c[1] + r, 0], [c[0], c[1] + r, 0]);
            this.addCubicBezier([c[0] - k, c[1] + r, 0], [c[0] - r, c[1] + k, 0], [c[0] - r, c[1], 0]);
            this.addCubicBezier([c[0] - r, c[1] - k, 0], [c[0] - k, c[1] - r, 0], [c[0], c[1] - r, 0]);
            this.addCubicBezier([c[0] + k, c[1] - r, 0], [c[0] + r, c[1] - k, 0], [c[0] + r, c[1], 0]);
            // The tip is the center of the last circle: the mean of its right, top, left and bottom anchors.
            if (i === radii.length - 1)
                this._tipPoints = [start, start + 3, start + 6, start + 9];
        });
    }
}
//# sourceMappingURL=icons.js.map