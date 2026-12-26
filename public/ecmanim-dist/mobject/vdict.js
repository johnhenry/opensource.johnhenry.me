// Manim CE's VDict (mobject/types/vectorized_mobject.py): a VMobject whose
// direct children can also be looked up by key. CE's `vdict[key]`,
// `vdict[key] = mob`, `key in vdict` and `del vdict[key]` are `get(key)`,
// `set(key, mob)`, `has(key)` and `remove(key)` here.
import { Mobject } from "./Mobject.js";
import { VMobject } from "./VMobject.js";
import { Tex } from "./mathtex.js";
import { LEFT } from "../core/math/vector.js";
function isMobject(v) {
    return v instanceof Mobject;
}
function isPairList(v) {
    return Array.isArray(v) && v.length > 0 && v.every((e) => Array.isArray(e) && e.length === 2 && isMobject(e[1]));
}
function mappingEntries(mapping) {
    if (mapping instanceof Map)
        return [...mapping.entries()];
    if (Array.isArray(mapping))
        return mapping;
    return Object.entries(mapping);
}
/**
 * A VMobject that keeps its children under keys (Manim CE's `VDict`).
 *
 * ```ts
 * const d = new VDict({ sq: new Square(), ci: new Circle() });
 * d.get("sq")!.setColor(RED);
 * d.set("ci", new Triangle());        // replaces the circle
 * d.addKeyValuePair("label", text);
 * d.remove("sq");
 * ```
 *
 * The keyed mobjects are ordinary submobjects, in insertion order, so the dict
 * moves, scales, copies and animates as a group does.
 */
export class VDict extends VMobject {
    /** Key to child, in insertion order (CE `submob_dict`). */
    submobDict;
    /** CE `show_keys`. */
    showKeys;
    constructor(mapping = {}, config = {}) {
        super(config);
        this.showKeys = config.showKeys ?? false;
        this.submobDict = new Map();
        this.add(mapping);
    }
    /**
     * Add every pair of one or more mappings (CE `VDict.add(mapping_or_iterable)`).
     * A plain mobject is added as a child with no key, as `Mobject.add` does.
     */
    add(...items) {
        for (const item of items) {
            if (item == null)
                continue;
            if (isMobject(item))
                super.add(item);
            else if (Array.isArray(item) && !isPairList(item))
                super.add(item);
            else
                for (const [key, mob] of mappingEntries(item))
                    this.addKeyValuePair(key, mob);
        }
        return this;
    }
    /**
     * Remove by key (CE `VDict.remove(key)`; an unknown key throws), or remove
     * the given mobjects as `Mobject.remove` does, dropping their keys too.
     */
    remove(...items) {
        for (const item of items) {
            if (isMobject(item) || (Array.isArray(item) && item.every(isMobject) && !this.submobDict.has(item))) {
                const mobs = new Set(Array.isArray(item) ? item : [item]);
                super.remove(...mobs);
                for (const [key, mob] of [...this.submobDict])
                    if (mobs.has(mob))
                        this.submobDict.delete(key);
                continue;
            }
            const mob = this.submobDict.get(item);
            if (mob === undefined)
                throw new Error(`VDict has no key ${describeKey(item)}.`);
            this.submobDict.delete(item);
            // The same mobject may sit under another key; it stays a child until its last key goes.
            if (![...this.submobDict.values()].includes(mob))
                super.remove(mob);
        }
        return this;
    }
    /** The mobject under `key`, or `undefined` (CE `vdict[key]`, which raises instead). */
    get(key) {
        return this.submobDict.get(key);
    }
    /** Whether `key` is in the dict (CE `key in vdict`). */
    has(key) {
        return this.submobDict.has(key);
    }
    /**
     * Put `mobject` under `key` (CE `vdict[key] = mobject`). An existing key's
     * mobject is removed first, so the new one goes to the end of the children.
     */
    set(key, mobject) {
        if (this.submobDict.has(key))
            this.remove(key);
        return this.addKeyValuePair(key, mobject);
    }
    /** The keyed mobjects, in insertion order (CE `get_all_submobjects`). */
    getAllSubmobjects() {
        return [...this.submobDict.values()];
    }
    /**
     * Add one pair (CE `add_key_value_pair`). Unlike {@link set}, an existing
     * key is overwritten in the lookup without removing its old mobject from the
     * children, as in CE.
     */
    addKeyValuePair(key, value) {
        if (!isMobject(value))
            throw new TypeError(`VDict values must be mobjects (key ${describeKey(key)}).`);
        if (this.showKeys) {
            const keyText = new Tex(String(typeof key === "symbol" ? key.description ?? "" : key));
            keyText.nextTo(value, LEFT);
            value.add(keyText);
        }
        this.submobDict.set(key, value);
        super.add(value);
        return this;
    }
    copy() {
        const c = super.copy();
        // Mobject.copy() gives the copy a new Map only when an entry had to be
        // repointed; an empty dict would otherwise share its Map with the copy.
        if (c.submobDict === this.submobDict && this.submobDict.size === 0)
            c.submobDict = new Map();
        return c;
    }
}
function describeKey(key) {
    return typeof key === "string" ? JSON.stringify(key) : String(typeof key === "symbol" ? key.toString() : key);
}
//# sourceMappingURL=vdict.js.map