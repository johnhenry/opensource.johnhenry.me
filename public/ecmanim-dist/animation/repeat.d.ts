import { Animation } from "./Animation.ts";
import type { AnimationConfig } from "./Animation.ts";
import type { RateFunc } from "../core/types.ts";
import type { Mobject } from "../mobject/Mobject.ts";
import type { Swap } from "./hand_over.ts";
export interface RepeatConfig extends AnimationConfig {
    /** Number of times the wrapped animation plays. Must be a finite integer >= 1. */
    count: number;
    /** Odd-indexed cycles (1st, 3rd, ...) play in reverse, so motion "bounces". */
    yoyo?: boolean;
    /** Seconds to hold the wrapped animation's end value between cycles. */
    repeatDelay?: number;
}
export declare class Repeat extends Animation {
    animation: any;
    count: number;
    yoyo: boolean;
    repeatDelay: number;
    private cycles;
    /** Set by setRateFunc(). Declared only: a Repeat without it has no such field. */
    private easesWhole?;
    constructor(animation: any, config: RepeatConfig);
    /** @internal */
    _enterScene(scene: any, again?: boolean): void;
    /** @internal What ends when this ends (hand_over.ts): nothing when it is played backwards at the end. */
    get _inner(): any;
    /** @internal Played backwards at the end, a matching transform leaves its source. */
    get _swap(): Swap | undefined;
    private _endsAtStart;
    /** @internal */
    _rewind(): void;
    begin(): this;
    private windowAt;
    interpolate(alpha: number): void;
    finish(): this;
    getMobjectsToIntroduce(): Mobject[];
    setRateFunc(rateFunc: RateFunc | string): this;
    getMobjectsToRemove(): Mobject[];
}
//# sourceMappingURL=repeat.d.ts.map