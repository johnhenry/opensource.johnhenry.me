import type { Skeleton } from "../mobject/skeleton.ts";
import type { IKChain } from "../mobject/ik.ts";
import type { Camera } from "../renderer/CanvasRenderer.ts";
import type { PropControl } from "./props.ts";
export interface RigControlTarget {
    skeleton: Skeleton;
    /** Named IK chains to expose (the key is the control-name prefix `ik:<key>.`). */
    chains?: Record<string, IKChain>;
}
export interface RigControl extends PropControl {
    group: "constraint" | "ik" | "bone" | "rig";
    /** Current value (undefined = unset, e.g. no joint limit). */
    value: unknown;
    /** Write a new value through to the rig and refresh. Throws on invalid input (state unchanged). */
    set(value: unknown): void;
}
/**
 * Describe a rig's editable parameters as controls. Listed: per constraint
 * `enabled` plus its value fields (connector `slide` when it is a number,
 * weighted `weight.<joint>`, angleLock `reference`/`multiplier`/`offset`,
 * stretch `min`/`max`/`restLength`/`widthResponse`); the set's fixed-point
 * `rig.iterations` / `rig.tolerance`; per IK chain `bendSide`, `allowStretch`,
 * `pinned` (and a numeric `effectorAngle`); per bone `limit.min` / `limit.max`.
 * Structural fields (bones, anchors) are not editable and are not listed.
 */
export declare function rigToControls(target: RigControlTarget): RigControl[];
/** Set one control by name (see `rigToControls`). Throws on an unknown name or invalid value. */
export declare function applyRigControl(target: RigControlTarget, name: string, value: unknown): void;
export interface IKHandle {
    /** The chain's key in the `chains` record. */
    name: string;
    chain: IKChain;
    /** World position being reached for (the pin when pinned, else the target). */
    position: [number, number];
}
export declare function ikHandles(chains: Record<string, IKChain>): IKHandle[];
/** The nearest handle within `radiusPx` (default 14) of pixel (px, py), or null. */
export declare function pickIKHandle(px: number, py: number, chains: Record<string, IKChain>, camera: Camera, radiusPx?: number): IKHandle | null;
export interface IKDragOptions {
    chains: Record<string, IKChain>;
    camera: Camera;
    /** Pixel radius for grabbing a handle. Default 14. */
    pickRadius?: number;
    /** Called after each move, once the chain has re-solved. */
    onChange?: (handle: IKHandle) => void;
}
export interface IKDrag {
    /** Name of the chain being dragged, or null. */
    readonly active: string | null;
    /** Start a drag if a handle is under (px, py); returns it, else null. */
    pointerDown(px: number, py: number): IKHandle | null;
    /** Move the grabbed target/pin to (px, py) and re-solve. False when nothing is grabbed. */
    pointerMove(px: number, py: number): boolean;
    pointerUp(): void;
}
/**
 * Pure drag state machine. Dragging replaces the chain's target with the fixed
 * dragged point (or moves the pin when the chain is pinned), preserving the grab
 * offset, and calls `chain.solve()` on every move. The new target stays after
 * release (re-assign `chain.target` to restore a driven one).
 */
export declare function createIKDrag(opts: IKDragOptions): IKDrag;
export interface AttachIKDragOptions extends IKDragOptions {
    /** Called after every move so the caller can redraw. */
    render: () => void;
}
/** Wire `createIKDrag` to pointer events on `canvas`; `detach()` removes the listeners. */
export declare function attachIKDrag(canvas: any, camera: Camera, opts: Omit<AttachIKDragOptions, "camera">): {
    detach(): void;
};
//# sourceMappingURL=rig.d.ts.map