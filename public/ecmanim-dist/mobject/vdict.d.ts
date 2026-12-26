import { Mobject } from "./Mobject.ts";
import { VMobject } from "./VMobject.ts";
import type { VMobjectConfig } from "./VMobject.ts";
/** A VDict key: anything a `Map` can key on. A plain-object mapping gives string keys. */
export type VDictKey = string | number | symbol | object;
/**
 * What {@link VDict} is built from or added to: a plain object of key to
 * mobject, a `Map`, or a list of `[key, mobject]` pairs.
 */
export type VDictMapping = Record<string, Mobject> | Map<VDictKey, Mobject> | Array<[VDictKey, Mobject]>;
/** Configuration for {@link VDict}. */
export interface VDictConfig extends VMobjectConfig {
    /**
     * Put a `Tex` of each key to the left of its mobject, as a child of it (CE
     * `show_keys`, for debugging). Needs `await initMathTex()` first, as any
     * `Tex` does. Default false.
     */
    showKeys?: boolean;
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
export declare class VDict extends VMobject {
    /** Key to child, in insertion order (CE `submob_dict`). */
    submobDict: Map<VDictKey, Mobject>;
    /** CE `show_keys`. */
    showKeys: boolean;
    constructor(mapping?: VDictMapping, config?: VDictConfig);
    /**
     * Add every pair of one or more mappings (CE `VDict.add(mapping_or_iterable)`).
     * A plain mobject is added as a child with no key, as `Mobject.add` does.
     */
    add(...items: Array<Mobject | Mobject[] | VDictMapping>): this;
    /**
     * Remove by key (CE `VDict.remove(key)`; an unknown key throws), or remove
     * the given mobjects as `Mobject.remove` does, dropping their keys too.
     */
    remove(...items: Array<VDictKey | Mobject | Mobject[]>): this;
    /** The mobject under `key`, or `undefined` (CE `vdict[key]`, which raises instead). */
    get(key: VDictKey): Mobject | undefined;
    /** Whether `key` is in the dict (CE `key in vdict`). */
    has(key: VDictKey): boolean;
    /**
     * Put `mobject` under `key` (CE `vdict[key] = mobject`). An existing key's
     * mobject is removed first, so the new one goes to the end of the children.
     */
    set(key: VDictKey, mobject: Mobject): this;
    /** The keyed mobjects, in insertion order (CE `get_all_submobjects`). */
    getAllSubmobjects(): Mobject[];
    /**
     * Add one pair (CE `add_key_value_pair`). Unlike {@link set}, an existing
     * key is overwritten in the lookup without removing its old mobject from the
     * children, as in CE.
     */
    addKeyValuePair(key: VDictKey, value: Mobject): this;
    copy(): this;
}
//# sourceMappingURL=vdict.d.ts.map