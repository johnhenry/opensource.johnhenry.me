import { Animation } from "./Animation.ts";
import type { AnimationConfig } from "./Animation.ts";
import type { Mobject } from "../mobject/Mobject.ts";
export type NumberUpdateFunc = (alpha: number) => number;
export declare class ChangingDecimal extends Animation {
    decimalMob: any;
    numberUpdateFunc: NumberUpdateFunc;
    constructor(decimalMob: Mobject, numberUpdateFunc: NumberUpdateFunc, config?: AnimationConfig);
    interpolateMobject(alpha: number): void;
}
export declare class ChangeDecimalToValue extends ChangingDecimal {
    startValue: number;
    targetValue: number;
    constructor(decimalMob: any, targetValue: number | (AnimationConfig & {
        targetNumber: number;
    }), config?: AnimationConfig);
}
/**
 * ManimGL `CountInFrom(decimal_mob, source_number=0)`: the number counts from
 * `sourceNumber` up (or down) to the value it has when the animation is built,
 * and ends on exactly that value.
 */
export declare class CountInFrom extends ChangingDecimal {
    sourceNumber: number;
    targetValue: number;
    constructor(decimalMob: any, source?: number | (AnimationConfig & {
        sourceNumber?: number;
    }), config?: AnimationConfig);
}
//# sourceMappingURL=numbers.d.ts.map