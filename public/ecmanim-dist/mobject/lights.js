// Light mobjects (#180, step 1): AmbientLight, SunLight, PointLight, SpotLight.
//
// A light is a mobject with no geometry (its `points` are empty, so the Canvas
// and SVG renderers draw nothing for it and it does not take part in bounding
// boxes). The Three.js backend reads lights from the scene: when a scene
// rendered with `lit: true` contains any, they replace the renderer's default
// directional + ambient pair; with none, the default pair is used as before.
// The Canvas renderer cannot use them (it shades 3D surfaces from the camera's
// single `lightSource`) and warns once per light.
//
// A light is placed with `position` (and `lookAt` for the lights that aim).
// The usual transforms (shift, moveTo, rotate, scale, .animate) move both when
// called on the light. A transform called on a Group works on its members'
// points, so it does not move a light inside the group.
import { Mobject } from "./Mobject.js";
const vec3 = (v, what, fallback) => {
    const p = v ?? fallback;
    if (!Array.isArray(p) || p.length < 2 || !p.every((x) => typeof x === "number" && Number.isFinite(x))) {
        throw new TypeError(`${what} must be a point [x, y, z] of finite numbers`);
    }
    return [p[0], p[1], p[2] ?? 0];
};
const num = (v, what, fallback, min = -Infinity) => {
    const n = v ?? fallback;
    if (typeof n !== "number" || !Number.isFinite(n) || n < min)
        throw new TypeError(`${what} must be a finite number${min > -Infinity ? ` >= ${min}` : ""} (got ${String(v)})`);
    return n;
};
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Base class of the light mobjects. Not drawn; read by the Three.js renderer. */
export class LightMobject extends Mobject {
    /** Marks a light for the renderers. */
    _isLight = true;
    lightType;
    intensity;
    /** Where the light is, in world coordinates. Unused by `AmbientLight`. */
    position;
    /** The point a `SunLight` / `SpotLight` shines toward. */
    lookAt;
    constructor(lightType, config, defaults) {
        super({ ...config, color: config.color ?? "#FFFFFF" });
        this.lightType = lightType;
        this.intensity = num(config.intensity, `${this.constructor.name}: intensity`, defaults.intensity, 0);
        this.position = vec3(config.position, `${this.constructor.name}: position`, defaults.position);
        this.lookAt = vec3(config.lookAt, `${this.constructor.name}: lookAt`, [0, 0, 0]);
    }
    setIntensity(intensity) {
        this.intensity = num(intensity, `${this.constructor.name}: intensity`, 0, 0);
        return this;
    }
    getPosition() { return [...this.position]; }
    setPosition(position) {
        this.position = vec3(position, `${this.constructor.name}: position`, [0, 0, 0]);
        return this;
    }
    /** Aim the light at a point (`SunLight`, `SpotLight`). */
    pointAt(target) {
        this.lookAt = vec3(target, `${this.constructor.name}: lookAt`, [0, 0, 0]);
        return this;
    }
    // --- a light has no points: transforms act on position / lookAt -----------
    // (getCenter, moveTo, nextTo, ... all measure this zero-size box).
    getBoundingBox() { return { min: [...this.position], max: [...this.position] }; }
    applyToPoints(fn) {
        this.position = vec3(fn([...this.position]), "light position", [0, 0, 0]);
        this.lookAt = vec3(fn([...this.lookAt]), "light lookAt", [0, 0, 0]);
        return this;
    }
    applyPointsFunctionAboutPoint(fn, aboutPoint) {
        const about = aboutPoint ?? this.position;
        const map = (p) => {
            const q = fn([[p[0] - about[0], p[1] - about[1], p[2] - about[2]]])[0];
            return [q[0] + about[0], q[1] + about[1], q[2] + about[2]];
        };
        this.position = map(this.position);
        this.lookAt = map(this.lookAt);
        return this;
    }
    copy(options) {
        const c = super.copy(options);
        c.position = [...this.position];
        c.lookAt = [...this.lookAt];
        return c;
    }
    /** Blend colour (base class), intensity, position and aim, so `.animate` and `Transform` work on a light. */
    interpolate(start, target, alpha) {
        super.interpolate(start, target, alpha);
        if (start?._isLight && target?._isLight) {
            this.intensity = lerp(start.intensity, target.intensity, alpha);
            this.position = lerp3(start.position, target.position, alpha);
            this.lookAt = lerp3(start.lookAt, target.lookAt, alpha);
        }
        return this;
    }
}
/** Even light from every direction. Default intensity 0.35 (the renderer's default ambient level). */
export class AmbientLight extends LightMobject {
    constructor(config = {}) {
        super("ambient", config, { intensity: 0.35, position: [0, 0, 0] });
    }
}
/** A directional light: parallel rays, like the sun (Three.js `DirectionalLight`). Default intensity 1. */
export class SunLight extends LightMobject {
    constructor(config = {}) {
        const { direction, ...rest } = config;
        if (direction !== undefined && config.position !== undefined)
            throw new Error("SunLight: give either position or direction, not both");
        const k = 1 / Math.sqrt(3);
        super("sun", rest, { intensity: 1, position: [-k, -k, k] });
        if (direction !== undefined)
            this.setDirection(direction);
    }
    /** Aim by direction of travel: the light sits 10 units back along it from `lookAt`. */
    setDirection(direction) {
        const d = vec3(direction, "SunLight: direction", [0, 0, -1]);
        const len = Math.hypot(d[0], d[1], d[2]);
        if (!(len > 0))
            throw new Error("SunLight: direction must not be the zero vector");
        this.position = [this.lookAt[0] - (d[0] / len) * 10, this.lookAt[1] - (d[1] / len) * 10, this.lookAt[2] - (d[2] / len) * 10];
        return this;
    }
}
/** A light that shines in all directions from one point (Three.js `PointLight`). Default intensity 1. */
export class PointLight extends LightMobject {
    distance;
    decay;
    constructor(config = {}) {
        super("point", config, { intensity: 1, position: [0, 0, 3] });
        this.distance = num(config.distance, "PointLight: distance", 0, 0);
        this.decay = num(config.decay, "PointLight: decay", 2, 0);
    }
    interpolate(start, target, alpha) {
        super.interpolate(start, target, alpha);
        if (typeof start?.distance === "number" && typeof target?.distance === "number")
            this.distance = lerp(start.distance, target.distance, alpha);
        if (typeof start?.decay === "number" && typeof target?.decay === "number")
            this.decay = lerp(start.decay, target.decay, alpha);
        return this;
    }
}
/** A cone of light from one point toward `lookAt` (Three.js `SpotLight`). Default intensity 1. */
export class SpotLight extends LightMobject {
    distance;
    decay;
    angle;
    penumbra;
    constructor(config = {}) {
        super("spot", config, { intensity: 1, position: [0, 0, 5] });
        this.distance = num(config.distance, "SpotLight: distance", 0, 0);
        this.decay = num(config.decay, "SpotLight: decay", 2, 0);
        this.angle = num(config.angle, "SpotLight: angle", Math.PI / 6, 0);
        if (this.angle > Math.PI / 2)
            throw new TypeError(`SpotLight: angle must be at most PI / 2 (got ${this.angle})`);
        this.penumbra = num(config.penumbra, "SpotLight: penumbra", 0, 0);
        if (this.penumbra > 1)
            throw new TypeError(`SpotLight: penumbra must be between 0 and 1 (got ${this.penumbra})`);
    }
    interpolate(start, target, alpha) {
        super.interpolate(start, target, alpha);
        for (const k of ["distance", "decay", "angle", "penumbra"]) {
            if (typeof start?.[k] === "number" && typeof target?.[k] === "number")
                this[k] = lerp(start[k], target[k], alpha);
        }
        return this;
    }
}
//# sourceMappingURL=lights.js.map