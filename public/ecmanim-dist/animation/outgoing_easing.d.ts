import type { RateFunc } from "../core/types.ts";
export type OutgoingMode = {
    kind: "auto";
} | {
    kind: "hold";
} | {
    kind: "rate";
    fn: RateFunc;
};
/** Resolves a `Keyframe.easeOut`-style value to a segment mode. */
export declare function resolveOutgoing(spec: RateFunc | string): OutgoingMode;
/**
 * Monotone-cubic value of one numeric component on the segment (t0,v0)->(t1,v1)
 * at time `t`. `prev` / `next` are the neighbouring keys of the SAME auto run
 * (omit when the neighbouring segment is not auto, or does not exist).
 */
export declare function autoComponent(t: number, t0: number, v0: number, t1: number, v1: number, prev?: {
    t: number;
    v: number;
}, next?: {
    t: number;
    v: number;
}): number;
/** Smoothstep alpha used by auto on non-numeric (custom-interpolated) tracks. */
export declare function autoFallbackAlpha(rawAlpha: number): number;
//# sourceMappingURL=outgoing_easing.d.ts.map