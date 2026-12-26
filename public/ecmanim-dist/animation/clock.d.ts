import { AnimationGroup } from "./composition.ts";
import type { AnimationConfig } from "./Animation.ts";
import type { Clock } from "../mobject/icons_composite.ts";
export interface ClockPassesTimeConfig extends AnimationConfig {
    /** Hours that go by (default 12). Negative runs the clock backwards. */
    hoursPassed?: number;
}
/**
 * Turn a clock's hands by `hoursPassed` hours (ManimGL `ClockPassesTime`): the
 * hour hand by a twelfth of a turn an hour, the minute hand by a whole turn.
 * 5 seconds at a constant speed by default. Add the clock to the scene first.
 *
 * ```ts
 * const clock = new Clock();
 * scene.add(clock);
 * await scene.play(new ClockPassesTime(clock, { hoursPassed: 3, runTime: 2 }));
 * ```
 */
export declare class ClockPassesTime extends AnimationGroup {
    clock: Clock;
    hoursPassed: number;
    constructor(clock: Clock, config?: ClockPassesTimeConfig);
    begin(): this;
    /** Partial-movie-cache fingerprint: the hours decide where the hands go. */
    _hashExtra(): string;
}
//# sourceMappingURL=clock.d.ts.map