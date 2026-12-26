// Animations that drive a DecimalNumber's displayed value. Mirrors
// manim.animation.numbers (ChangingDecimal / ChangeDecimalToValue). Each frame
// the eased alpha is turned into a number via a user function and pushed onto
// the decimal via setValue.
import { isNamed, numberArg } from "../core/number_arg.js";
import { Animation } from "./Animation.js";
export class ChangingDecimal extends Animation {
    decimalMob;
    numberUpdateFunc;
    constructor(decimalMob, numberUpdateFunc, config = {}) {
        // manim suspends the decimal's own updaters while animating its value.
        super(decimalMob, { suspendMobjectUpdating: false, ...config });
        this.decimalMob = decimalMob;
        this.numberUpdateFunc = numberUpdateFunc;
    }
    interpolateMobject(alpha) {
        this.decimalMob.setValue(this.numberUpdateFunc(alpha));
    }
}
export class ChangeDecimalToValue extends ChangingDecimal {
    startValue;
    targetValue;
    constructor(decimalMob, targetValue, config = {}) {
        // CE's name for it is `target_number`.
        if (isNamed(targetValue) && targetValue.targetNumber !== undefined) {
            config = { ...config, ...targetValue };
            targetValue = targetValue.targetNumber;
        }
        const target = numberArg(targetValue, "ChangeDecimalToValue: the target number");
        // Capture the start value at construction (matching manim, which reads
        // number_start_at at __init__ time).
        const startValue = decimalMob.getValue();
        super(decimalMob, (a) => startValue + (target - startValue) * a, config);
        this.startValue = startValue;
        this.targetValue = target;
    }
}
/**
 * ManimGL `CountInFrom(decimal_mob, source_number=0)`: the number counts from
 * `sourceNumber` up (or down) to the value it has when the animation is built,
 * and ends on exactly that value.
 */
export class CountInFrom extends ChangingDecimal {
    sourceNumber;
    targetValue;
    constructor(decimalMob, source = 0, config = {}) {
        if (isNamed(source)) {
            config = { ...config, ...source };
            source = source.sourceNumber ?? 0;
        }
        const sourceNumber = numberArg(source, "CountInFrom: the source number");
        const targetValue = decimalMob.getValue();
        super(decimalMob, (a) => {
            const t = Math.max(0, Math.min(1, a));
            return sourceNumber + (targetValue - sourceNumber) * t;
        }, config);
        this.sourceNumber = sourceNumber;
        this.targetValue = targetValue;
    }
}
//# sourceMappingURL=numbers.js.map