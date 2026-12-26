// Slider (ManimGL number_line.py): a number line with a tip that points at the
// value of a tracker, and the value written beside the tip.
import { Fingerprinter } from "../scene/fingerprint.js";
import { VGroup } from "./VMobject.js";
import { NumberLine } from "./coordinate_systems.js";
import { MathTex } from "./mathtex.js";
import { ArrowTriangleFilledTip } from "./tips.js";
import { VectorDecimalNumber } from "./vector_value_tracker.js";
import * as V from "../core/math/vector.js";
import { YELLOW } from "../core/color.js";
/** How tall a digit is, as a part of its font size. */
const DIGIT_HEIGHT = 0.73;
/**
 * Slider (ManimGL): shows the value of a `ValueTracker` on a number line. The
 * tip and the number follow the tracker on every frame, so animate the tracker:
 * `play(tracker.animate.setValue(2))`. The picture depends on the tracker's
 * value and on where the line is, and on nothing else.
 */
export class Slider extends VGroup {
    valueTracker;
    numberLine;
    tip;
    /** The value, with its name in front if there is one. */
    label;
    decimal;
    labelBuff;
    labelDirection;
    /** Length of the line as it was built, to see how much the slider was scaled since. */
    _length;
    constructor(valueTracker, config = {}) {
        if (typeof valueTracker?.getValue !== "function")
            throw new TypeError("Slider: the first argument must be a ValueTracker.");
        const { xRange = [-5, 5], varName, width = 3, arrowWidth = 0.15, arrowLength = 0.15, arrowColor = YELLOW, fontSize = 0.25, labelBuff = 0.1, numDecimalPlaces = 2, tickSize = 0.05, angle = 0, labelDirection = V.rotateVector(V.UP, angle), addTickLabels = true, tickLabelFontSize = 0.17, } = config;
        super();
        this.valueTracker = valueTracker;
        this.labelBuff = labelBuff;
        this.labelDirection = V.normalize(labelDirection);
        const away = V.neg(this.labelDirection);
        this.numberLine = new NumberLine({
            xRange, length: width, tickSize, rotation: angle, includeNumbers: addTickLabels,
            fontSize: tickLabelFontSize, labelDirection: away, lineToNumberBuff: 2 * tickSize, ...config.numberLineConfig,
        });
        this._length = this._lengthNow();
        if (!Number.isFinite(this._length))
            throw new RangeError(`Slider: the range ${this.numberLine.xMin} to ${this.numberLine.xMax} does not fit the scaling of its line. A logarithmic line takes only numbers above 0.`);
        this.tip = new ArrowTriangleFilledTip({ tipLength: arrowLength, tipWidth: arrowWidth, color: arrowColor, ...config.arrowTipConfig });
        this.tip.rotate(V.angleOf(away) - this.tip.getTipAngle());
        this.decimal = new VectorDecimalNumber(valueTracker.getValue(), { fontSize, numDecimalPlaces, ...config.decimalConfig });
        this.label = new VGroup();
        if (varName) {
            // Set with a zero, which tells the size and the place of the value.
            const tex = new MathTex(varName, "=", "0");
            const [name, equals, zero] = tex.submobjects;
            tex.scale((DIGIT_HEIGHT * fontSize) / zero.getHeight());
            name.setColor(arrowColor);
            this.decimal.shift([zero.getLeft()[0] - this.decimal.getLeft()[0], zero.getCenter()[1] - this.decimal.getCenter()[1], 0]);
            this.label.add(name, equals);
        }
        this.label.add(this.decimal);
        this.add(this.numberLine, this.tip, this.label);
        this.showValue();
        this.addUpdater((m) => { m.showValue(); }, {
            hashExtra: (print = new Fingerprinter()) => `slider:${this.valueTracker.getValue()}:${this.labelBuff}:${print.value(this.labelDirection)}`,
        });
    }
    /** Put the tip and the number at the tracker's value now. The slider does this itself on every frame. */
    showValue() {
        const value = this.valueTracker.getValue();
        const at = this.numberLine.numberToPoint(value);
        if (!at.every(Number.isFinite))
            throw new RangeError(`Slider: the value ${value} has no place on the line, whose range is ${this.numberLine.xMin} to ${this.numberLine.xMax}. A logarithmic line takes only numbers above 0.`);
        this.tip.shift(V.sub(at, this.tip.getTipPoint()));
        this.decimal.setValue(value);
        // The digits are new and have the size they were made with.
        const scale = this._lengthNow() / this._length;
        if (Math.abs(scale - 1) > 1e-9)
            this.decimal.scale(scale, { aboutPoint: this.decimal.getBoundaryPoint(this.decimal.edgeToFix) });
        this.label.nextTo(this.tip, this.labelDirection, this.labelBuff * scale);
        return this;
    }
    _lengthNow() {
        return V.length(V.sub(this.numberLine.numberToPoint(this.numberLine.xMax), this.numberLine.numberToPoint(this.numberLine.xMin)));
    }
}
//# sourceMappingURL=slider.js.map