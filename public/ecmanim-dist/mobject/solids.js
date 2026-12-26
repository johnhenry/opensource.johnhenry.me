// 3D shapes from ManimGL (manimlib/mobject/three_dimensions.py): a wireframe over
// a surface, flat 3D shapes, and solids made of plain VMobject faces. Drawn like
// every other face by the projection camera's z-buffer; no GPU needed.
import { VMobject, VGroup } from "./VMobject.js";
import { Surface } from "./surface.js";
import { Color } from "../core/color.js";
import { bezier } from "../core/math/bezier.js";
import * as V from "../core/math/vector.js";
// Same light and strengths as Surface and Box.
const DEFAULT_LIGHT = V.normalize([-1, -1, 1]);
const AMBIENT = 0.35;
const DIFFUSE = 0.65;
const GREY = "#888888";
const GREY_A = "#DDDDDD";
const BLUE_D = "#29ABCA";
/**
 * A wireframe over any `Surface` (ManimGL's `SurfaceMesh`): smooth curves of
 * constant u, then of constant v. It is built from the surface as it is now
 * (moved, scaled, turned); it does not follow later changes.
 */
export class SurfaceMesh extends VGroup {
    uvSurface;
    resolution;
    normalNudge;
    constructor(surface, config = {}) {
        super();
        this.uvSurface = surface;
        this.resolution = config.resolution ?? [21, 11];
        this.normalNudge = config.normalNudge ?? 1e-2;
        const style = {
            ...config,
            fillOpacity: config.fillOpacity ?? 0,
            strokeColor: config.strokeColor ?? config.color ?? GREY_A,
            strokeWidth: config.strokeWidth ?? 1,
        };
        const [nu, nv] = surface.resolution;
        const grid = this._grid(surface, nu, nv);
        const at = (rows, x) => {
            const lo = Math.floor(x + 1e-9), hi = Math.min(rows.length - 1, lo + 1), t = Math.max(0, x - lo);
            return t < 1e-9 ? rows[lo] : rows[lo].map((p, k) => V.lerp(p, rows[hi][k], t));
        };
        const columns = grid[0].map((_, j) => grid.map((row) => row[j]));
        const line = (points) => {
            const path = new VMobject(style);
            path.setPointsSmoothly(points);
            this.add(path);
        };
        const spread = (count, last) => Array.from({ length: count }, (_, i) => (count === 1 ? 0 : (i * last) / (count - 1)));
        for (const i of spread(this.resolution[0], nu))
            line(at(grid, i));
        for (const j of spread(this.resolution[1], nv))
            line(at(columns, j));
    }
    // The surface's corner grid, [nu + 1][nv + 1], pushed out along its normals.
    _grid(surface, nu, nv) {
        const faces = surface.submobjects;
        // Face (i, j) is submobject i * nv + j, with anchors (i,j) (i+1,j) (i+1,j+1) (i,j+1).
        const corner = (i, j) => {
            const fi = Math.min(i, nu - 1), fj = Math.min(j, nv - 1);
            const k = i === fi ? (j === fj ? 0 : 3) : (j === fj ? 1 : 2);
            return faces[fi * nv + fj].points[3 * k];
        };
        const grid = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => corner(i, j)));
        const center = surface.getCenter();
        const step = (list, i) => V.sub(list[Math.min(i + 1, list.length - 1)], list[Math.max(i - 1, 0)]);
        return grid.map((row, i) => row.map((p, j) => {
            let n = V.cross(step(grid.map((r) => r[j]), i), step(row, j));
            const out = V.sub(p, center);
            // A pole has no tangent along one direction: use the way out instead.
            if (V.length(n) < 1e-12)
                n = out;
            if (V.length(n) < 1e-12)
                return p;
            n = V.normalize(n);
            if (V.dot(n, out) < -1e-9)
                n = V.neg(n);
            return V.add(p, V.scale(n, this.normalNudge));
        }));
    }
}
/** A flat disk in the xy-plane as a `Surface` (ManimGL's `Disk3D`): u is the radius, v the angle. No face strokes unless given. */
export class Disk3D extends Surface {
    constructor(config = {}) {
        const r = config.radius ?? 1;
        super((u, v) => [r * u * Math.cos(v), r * u * Math.sin(v), 0], {
            uRange: [0, 1],
            vRange: [0, 2 * Math.PI],
            resolution: [1, 99],
            strokeWidth: 0,
            ...config,
            fillColor: config.fillColor ?? config.color ?? (config.checkerboardColors || config.colorFunc ? undefined : GREY),
        });
    }
}
/** A flat square in the xy-plane as a `Surface` (ManimGL's `Square3D`). */
export class Square3D extends Surface {
    constructor(config = {}) {
        const h = (config.sideLength ?? 2) / 2;
        super((u, v) => [h * u, h * v, 0], {
            uRange: [-1, 1],
            vRange: [-1, 1],
            resolution: [1, 1],
            strokeWidth: 0,
            ...config,
            fillColor: config.fillColor ?? config.color ?? (config.checkerboardColors || config.colorFunc ? undefined : GREY),
        });
    }
}
/**
 * A `VGroup` of flat faces that belong to one solid (ManimGL's `VGroup3D`): each
 * filled face is shaded by its direction, like a `Box`. The last argument may be
 * a `VGroup3DConfig`.
 */
export class VGroup3D extends VGroup {
    shade;
    lightDirection;
    constructor(...args) {
        const last = args[args.length - 1];
        const config = last && !Array.isArray(last) && !(last instanceof VMobject) ? args.pop() : {};
        super(...args.flat());
        this.shade = config.shade ?? true;
        this.lightDirection = config.lightDirection ? V.normalize(config.lightDirection) : DEFAULT_LIGHT;
        this.applyShading();
    }
    /** Shade the faces again, after changing them or the light. A face recolored since is shaded from its new color. */
    applyShading(lightDirection = this.lightDirection) {
        if (!this.shade)
            return this;
        const light = V.normalize(lightDirection);
        const center = this.getCenter();
        for (const face of this.getFamily()) {
            if (!(face instanceof VMobject) || face.points.length < 7)
                continue;
            const f = face;
            const anchors = face.getAnchors();
            let n = [0, 0, 0];
            const o = anchors[0];
            for (let i = 1; i < anchors.length - 1; i++)
                n = V.add(n, V.cross(V.sub(anchors[i], o), V.sub(anchors[i + 1], o)));
            if (V.length(n) < 1e-12)
                continue;
            n = V.normalize(n);
            // Faces built here wind counter-clockwise seen from outside; for others,
            // away from the center is outside.
            if (!f._windsOutward && V.dot(n, V.sub(face.getCenter(), center)) < 0)
                n = V.neg(n);
            if (f.fillColor !== f._shadedColor)
                f._faceColor = f.fillColor;
            const c = f._faceColor;
            const b = Math.min(1, AMBIENT + DIFFUSE * Math.max(0, V.dot(n, light)));
            f.fillColor = f._shadedColor = new Color(c.r * b, c.g * b, c.b * b, c.a);
        }
        return this;
    }
}
// A closed flat face, counter-clockwise seen from outside.
function solidFace(corners, style) {
    const face = new VMobject(style);
    face.setPointsAsCorners([...corners, corners[0]]);
    face._windsOutward = true;
    return face;
}
/** A cube of six square VMobject faces (ManimGL's `VCube`): opaque, no stroke, `BLUE_D`. */
export class VCube extends VGroup3D {
    constructor(config = {}) {
        const r = (config.sideLength ?? 2) / 2;
        const style = {
            ...config,
            fillColor: config.fillColor ?? config.color ?? BLUE_D,
            fillOpacity: config.fillOpacity ?? 1,
            strokeWidth: config.strokeWidth ?? 0,
        };
        const top = [[r, r, r], [-r, r, r], [-r, -r, r], [r, -r, r]];
        const turned = (angle, axis) => top.map((p) => V.rotateVector(p, angle, axis));
        super(...[top, ...V.compassDirections(4).map((axis) => turned(Math.PI / 2, axis)), turned(Math.PI, V.RIGHT)]
            .map((corners) => solidFace(corners, style)), { shade: config.shade, lightDirection: config.lightDirection });
    }
}
/** A box of six VMobject faces, `width` x `height` x `depth` (default 3 x 2 x 1; ManimGL's `VPrism`). */
export class VPrism extends VCube {
    constructor(config = {}) {
        super(config);
        this.stretchToFitWidth(config.width ?? 3);
        this.stretchToFitHeight(config.height ?? 2);
        this.stretchToFitDepth(config.depth ?? 1);
    }
}
/**
 * A flat shape extruded into a solid (ManimGL's `Prismify`): the shape, a copy of
 * it `depth` away along `direction`, and one wall per straight piece of its
 * outline. Works on a shape with holes, on curves (cut into `curveSegments`
 * pieces) and on a whole group such as an `SVGMobject` or `VText`. Walls and
 * ends take the style of the part they come from.
 */
export class Prismify extends VGroup3D {
    constructor(shape, config = {}) {
        const direction = config.direction ?? V.IN;
        const vect = V.scale(direction, config.depth ?? 1);
        if (V.length(vect) < 1e-12)
            throw new Error("Prismify: depth and direction must not be zero");
        const perCurve = Math.max(1, Math.floor(config.curveSegments ?? 8));
        const pieces = [];
        for (const part of shape.getFamily()) {
            if (!(part instanceof VMobject) || part.points.length < 4)
                continue;
            pieces.push(...extrude(part, vect, perCurve));
        }
        super(...pieces, { shade: config.shade, lightDirection: config.lightDirection });
    }
}
function extrude(part, vect, perCurve) {
    const style = {
        fillColor: part.fillColor, fillOpacity: part.fillOpacity,
        strokeColor: part.strokeColor, strokeWidth: part.strokeWidth, strokeOpacity: part.strokeOpacity,
    };
    // Outline loops as straight pieces, without the repeated closing point.
    const loops = [];
    for (const sp of part.getSubpaths()) {
        const loop = [];
        const push = (p) => {
            if (!loop.length || V.distance(loop[loop.length - 1], p) > 1e-9)
                loop.push(V.clone(p));
        };
        if (sp.length)
            push(sp[0]);
        for (let i = 0; i + 3 < sp.length; i += 3) {
            const [a, c1, c2, b] = [sp[i], sp[i + 1], sp[i + 2], sp[i + 3]];
            const chord = V.sub(b, a);
            const straight = part._straightPath ||
                (V.length(V.cross(V.sub(c1, a), chord)) < 1e-9 && V.length(V.cross(V.sub(c2, a), chord)) < 1e-9);
            for (let k = 1; k <= (straight ? 1 : perCurve); k++)
                push(straight ? b : bezier(a, c1, c2, b, k / perCurve));
        }
        if (loop.length > 1 && V.distance(loop[0], loop[loop.length - 1]) < 1e-9)
            loop.pop();
        if (loop.length >= 3)
            loops.push(loop);
    }
    if (!loops.length)
        return [];
    // Flat coordinates seen from outside the near end, that is, against `vect`.
    const normal = (() => {
        let best = [0, 0, 0];
        for (const l of loops) {
            let n = [0, 0, 0];
            for (let i = 1; i < l.length - 1; i++)
                n = V.add(n, V.cross(V.sub(l[i], l[0]), V.sub(l[i + 1], l[0])));
            if (V.length(n) > V.length(best))
                best = n;
        }
        if (V.length(best) < 1e-12)
            return V.normalize(V.neg(vect));
        return V.normalize(V.dot(best, vect) > 0 ? V.neg(best) : best);
    })();
    const ex = V.normalize(V.cross(Math.abs(normal[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], normal));
    const ey = V.cross(normal, ex);
    const flat = loops.map((l) => l.map((p) => [V.dot(p, ex), V.dot(p, ey)]));
    const inside = (p, ring) => {
        let odd = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [xi, yi] = ring[i], [xj, yj] = ring[j];
            if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi)
                odd = !odd;
        }
        return odd;
    };
    const area = (ring) => ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
    // Even-odd nesting, as the renderer fills: a loop inside an odd number of
    // others is a hole. Solid loops run counter-clockwise, holes clockwise.
    const around = flat.map((r, i) => flat.flatMap((s, j) => (j !== i && inside(r[0], s) ? [j] : [])));
    loops.forEach((l, i) => {
        if ((area(flat[i]) > 0) === (around[i].length % 2 === 1)) {
            l.reverse();
            flat[i].reverse();
        }
    });
    const near = [], far = [], walls = [];
    const cap = (corners, capStyle) => {
        near.push(solidFace(corners, capStyle));
        far.push(solidFace(corners.map((p) => V.add(p, vect)).reverse(), capStyle));
    };
    loops.forEach((outer, i) => {
        if (around[i].length % 2 === 1)
            return;
        const holes = loops.flatMap((_, j) => (around[j].length === around[i].length + 1 && around[j].includes(i) ? [j] : []));
        const ring = flat[i];
        const convex = ring.every((p, k) => {
            const q = ring[(k + 1) % ring.length], r = ring[(k + 2) % ring.length];
            return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]) >= -1e-9;
        });
        if (!holes.length && convex) {
            cap(outer, style);
            return;
        }
        // The z-buffer fills a face as a fan, which is only right for a convex
        // one: cut this end into triangles, and draw the outline on its own.
        const ids = [i, ...holes];
        const pts = ids.flatMap((k) => loops[k]);
        const ends = [];
        ids.reduce((n, k) => { ends.push(n + loops[k].length); return n + loops[k].length; }, 0);
        const tris = V.earclipTriangulation(ids.flatMap((k) => flat[k]).map((p) => [p[0], p[1], 0]), ends);
        for (let t = 0; t + 2 < tris.length; t += 3) {
            const tri = [tris[t], tris[t + 1], tris[t + 2]];
            const [a, b, c] = tri.map((k) => [V.dot(pts[k], ex), V.dot(pts[k], ey)]);
            if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0)
                tri.reverse();
            cap(tri.map((k) => pts[k]), { ...style, strokeWidth: 0, strokeOpacity: 0 });
        }
        if ((part.strokeWidth ?? 0) > 0)
            for (const k of ids)
                cap(loops[k], { ...style, fillOpacity: 0 });
    });
    for (const l of loops) {
        l.forEach((p, k) => {
            const q = l[(k + 1) % l.length];
            walls.push(solidFace([q, p, V.add(p, vect), V.add(q, vect)], style));
        });
    }
    return [...near, ...walls, ...far];
}
//# sourceMappingURL=solids.js.map