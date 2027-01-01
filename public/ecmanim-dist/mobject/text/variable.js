// Variable: a labeled, live-updating number bound to a ValueTracker. Mirrors
// manim.mobject.text.numbers.Variable. Layout is  <label> = <number> arranged
// horizontally, the first two as TeX; the number is a DecimalNumber (or Integer) whose value follows
// `this.tracker` via an updater.
import { VGroup } from "../VMobject.js";
import { Text } from "./Text.js";
import { MathTex, _naturalHeight } from "../mathtex.js";
import { DecimalNumber, ValueTracker } from "../value_tracker.js";
import * as V from "../../core/math/vector.js";
/**
 * CE `Variable`: `label` = the number of `tracker`. A string is TeX, set with
 * `MathTex`, so in the browser and in a script without a scene
 * `await initMathTex()` comes first. As in TeX, letters are italic, spaces are
 * dropped, and `_`, `%` and `#` have their TeX meaning: for words write
 * `"\\text{two words}"`. The label and the "=" are as large as the digits.
 * A mobject is used as it is; with a `Text` the "=" is a `Text` too, and MathJax
 * is not needed.
 */
export class Variable extends VGroup {
    tracker;
    label;
    value;
    _equals;
    constructor(value = 0, label = "x", config = {}) {
        super();
        this.tracker = new ValueTracker(value);
        const VarType = config.varType ?? DecimalNumber;
        const numDecimalPlaces = config.numDecimalPlaces ?? 2;
        // The label may be passed as a string or a prebuilt mobject.
        this.label = typeof label === "string" || typeof label === "number"
            ? new MathTex(String(label))
            : label;
        this._equals = this.label instanceof Text ? new Text("=") : new MathTex("=");
        const numConfig = { ...config, numDecimalPlaces };
        delete numConfig.varType;
        this.value = new VarType(value, numConfig);
        // A formula is scaled to a height of its own, whatever is in it: 0.7 for "x" and for "=".
        const made = [this.label !== label && this.label, this._equals].filter((m) => m instanceof MathTex);
        if (made.length) {
            const zero = new VarType(0, { ...numConfig, numDecimalPlaces: 0, unit: "", includeSign: false, showEllipsis: false });
            const scale = zero.getHeight() / _naturalHeight(new MathTex("0"));
            for (const m of made)
                if (_naturalHeight(m) * scale > 0)
                    m.fontSize = _naturalHeight(m) * scale;
        }
        this.add(this.label, this._equals, this.value);
        this._equals.nextTo(this.label, V.RIGHT, 0.25);
        this.value.nextTo(new VGroup(this.label, this._equals), V.RIGHT, 0.25);
        this.center();
        // Keep the displayed number in sync with the tracker every frame.
        this.value.addUpdater(() => {
            this.value.setValue(this.tracker.getValue());
        });
    }
    getValue() {
        return this.tracker.getValue();
    }
}
//# sourceMappingURL=variable.js.map