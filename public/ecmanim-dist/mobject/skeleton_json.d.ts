import { Skeleton } from "./skeleton.ts";
import type { HeadSpec, FillSpec } from "./skeleton.ts";
import type { BoneSpec } from "./skeleton_model.ts";
import type { BoundConstraint } from "./skeleton_constraints.ts";
import type { ColorLike } from "../core/types.ts";
/** The current rig JSON format version. */
export declare const RIG_JSON_VERSION = 1;
export interface RigStyleJSON {
    color?: ColorLike;
    strokeWidth: number;
    joints: boolean;
    jointRadius?: number;
    jointColor?: ColorLike;
    heads: HeadSpec[];
    fills: FillSpec[];
}
/** A constraint as stored in rig JSON: every value is a plain number (no functions). */
export type RigConstraintJSON = Omit<BoundConstraint, "slide" | "max"> & {
    slide?: number;
    /** A stretch constraint's explicit `max: Infinity` is stored as `null`. */
    max?: number | null;
};
export interface RigJSON {
    version: 1;
    bones: BoneSpec[];
    placement: {
        root: [number, number];
        rotation: number;
        scale: number;
    };
    style: RigStyleJSON;
    constraints: RigConstraintJSON[];
    constraintOptions: {
        iterations: number;
        tolerance: number;
    };
}
export interface RigToJSONOptions {
    /**
     * What to do with function-valued fields (a connector's `slide` callback).
     * `"error"` (default) throws and names the constraint; `"snapshot"` stores
     * the value the function returns at the time of the call.
     */
    functions?: "error" | "snapshot";
}
/**
 * Serialise a rig to a plain object that survives `JSON.stringify`. Throws
 * when the rig has a function-valued field unless `functions: "snapshot"`.
 */
export declare function rigToJSON(skeleton: Skeleton, options?: RigToJSONOptions): RigJSON;
/**
 * Build a `Skeleton` from rig JSON (an object or its JSON text). The rig is in
 * its rest pose at the saved placement, with its constraints applied. Throws
 * on an unknown `version` or a malformed document.
 */
export declare function rigFromJSON(json: RigJSON | string): Skeleton;
//# sourceMappingURL=skeleton_json.d.ts.map