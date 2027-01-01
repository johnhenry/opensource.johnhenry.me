import { VGroup, VMobject } from "./VMobject.ts";
import { Mobject } from "./Mobject.ts";
import type { ArrowTip, ArrowTipConfig } from "./tips.ts";
/** Options of {@link TipableVMobject.addTip}. */
export interface AddTipOptions {
    /** A tip you built, used at the size it has. Else a new one is made. */
    tip?: ArrowTip;
    /** The class of a new tip. Default `ArrowTriangleFilledTip`. */
    tipShape?: new (config: ArrowTipConfig) => ArrowTip;
    /** Default 0.35, or the whole length when that is less. */
    tipLength?: number;
    /** Default the tip's length. For the triangle tips. */
    tipWidth?: number;
    /** Put it at the start instead of the end. */
    atStart?: boolean;
}
/**
 * Turn `tip` (whose sharp point is `tipPoint` and whose back is centred on
 * `base`) to point along `direction` and put its point on `at`, keeping its
 * size. With a zero `direction` it is only moved. Returns false, and does
 * nothing, for a tip without a length: it has no direction to turn and would
 * stay invisible, so the caller builds a new one.
 */
export declare function placeTip(tip: VMobject, tipPoint: number[], base: number[], at: number[], direction: number[]): boolean;
/**
 * An open path that can have a tip at its end and at its start (CE
 * `TipableVMobject`): `Line`, `Arc` and everything built on them.
 *
 * With a tip, `getEnd()` (or `getStart()`) is the point of that tip, and the
 * path itself stops at the tip's base.
 */
export declare class TipableVMobject extends VMobject {
    /** The tip at the end, once there was one. {@link hasTip} says whether it is attached. */
    tip?: VMobject;
    /** The tip at the start, once there was one. */
    startTip?: VMobject;
    /** @internal The attached tip at one end. */
    _tipAt(atStart: boolean): VMobject | undefined;
    /** @internal */
    _setTipAt(atStart: boolean, tip: VMobject): void;
    /** @internal The sharp point of a tip and the middle of its back; undefined for a tip without points. */
    _tipEnds(tip: VMobject | undefined): {
        point: number[];
        base: number[];
    } | undefined;
    /** @internal The first and the last point of the path itself, without tips. */
    _shaftStart(): number[];
    /** @internal */
    _shaftEnd(): number[];
    /** The start: the point of the start tip if there is one (CE `get_start`). */
    getStart(): number[];
    /** The end: the point of the tip if there is one (CE `get_end`). */
    getEnd(): number[];
    /** CE `has_tip()`: whether there is a tip at the end. */
    hasTip(): boolean;
    /** CE `has_start_tip()`. */
    hasStartTip(): boolean;
    /** CE `get_tips()`: a new group with the attached tips, first the one at the end, then the one at the start. */
    getTips(): VGroup;
    /** CE `get_tip()`: the tip at the end, else the one at the start. Throws when there is none. */
    getTip(): VMobject;
    /**
     * CE `add_tip(tip, tip_shape, tip_length, tip_width, at_start)`: put a tip at
     * the end, or with `atStart` at the start, in the colour of the stroke. The
     * whole thing stays as long as it is: the path is cut back to the tip's base.
     * A tip that is already there is replaced.
     */
    addTip(options?: AddTipOptions): this;
    /** A tip at each end, with the same options ({@link addTip}). */
    addBothTips(options?: Omit<AddTipOptions, "tip" | "atStart">): this;
    /** CE `pop_tips()`: take the tips off and return them in a group. The path then runs to where their points were. */
    popTips(): VGroup;
    /** CE `reset_endpoints_based_on_tip(tip, at_start)`: let the path end at the base of `tip`. Nothing happens to one without a length. */
    resetEndpointsBasedOnTip(tip: VMobject, atStart?: boolean): this;
    /** @internal CE `get_default_tip_length`. */
    _defaultTipLength(): number;
    /** Take one tip off; the path goes on to where its point was. */
    private _dropTip;
    /** @internal The direction in which the path leaves at one end. Zero when it has no length. */
    _outward(atStart: boolean): number[];
    /** @internal Lay the path between two points in the shape it has, leaving the tips and other parts alone. */
    _setShaftEnds(start: number[], end: number[]): void;
    /**
     * @internal Lay the whole thing between two points: the path, and the tips
     * at their own size with their points on the ends. A tip without a length
     * cannot be turned; it stays, for the caller to replace.
     */
    _layWithTips(start: number[], end: number[]): void;
    /** As `Mobject.become`; the tips are then the copied ones, so the ends stay right. */
    become(mobject: Mobject, options?: Parameters<VMobject["become"]>[1]): this;
}
//# sourceMappingURL=tipable.d.ts.map