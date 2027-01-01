import { VGroup } from "../VMobject.ts";
import { DecimalNumber, ValueTracker } from "../value_tracker.ts";
import type { DecimalNumberConfig } from "../value_tracker.ts";
export interface VariableConfig extends DecimalNumberConfig {
    varType?: any;
    numDecimalPlaces?: number;
}
/**
 * CE `Variable`: `label` = the number of `tracker`. A string is TeX, set with
 * `MathTex`, so in the browser and in a script without a scene
 * `await initMathTex()` comes first. As in TeX, letters are italic, spaces are
 * dropped, and `_`, `%` and `#` have their TeX meaning: for words write
 * `"\\text{two words}"`. The label and the "=" are as large as the digits.
 * A mobject is used as it is; with a `Text` the "=" is a `Text` too, and MathJax
 * is not needed.
 */
export declare class Variable extends VGroup {
    tracker: ValueTracker;
    label: any;
    value: DecimalNumber;
    private _equals;
    constructor(value?: number, label?: any, config?: VariableConfig);
    getValue(): number;
}
//# sourceMappingURL=variable.d.ts.map