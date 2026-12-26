import { VGroup } from "./VMobject.ts";
import { NumberLine } from "./coordinate_systems.ts";
import type { NumberLineConfig } from "./coordinate_systems.ts";
import { ArrowTriangleFilledTip } from "./tips.ts";
import type { ArrowTipConfig } from "./tips.ts";
import { VectorDecimalNumber } from "./vector_value_tracker.ts";
import type { VectorDecimalNumberConfig } from "./vector_value_tracker.ts";
import type { ValueTracker } from "./value_tracker.ts";
import type { ColorLike } from "../core/types.ts";
/** Config of {@link Slider}. */
export interface SliderConfig {
    /** `[min, max, step]` of the number line. Default [-5, 5]. */
    xRange?: number[];
    /** A name to write before the value, as TeX: `"x"` gives "x = 1.00". Default none. */
    varName?: string;
    /** Length of the number line. Default 3. */
    width?: number;
    /** Width and length of the tip. Default 0.15 each. */
    arrowWidth?: number;
    arrowLength?: number;
    /** Colour of the tip and of the name. Default yellow. */
    arrowColor?: ColorLike;
    /** Size of the name and the value. Default 0.25. */
    fontSize?: number;
    /** Gap between the tip and the value. Default 0.1. */
    labelBuff?: number;
    /** Default 2. */
    numDecimalPlaces?: number;
    /** Half the length of a tick. Default 0.05. */
    tickSize?: number;
    /** More options for the parts. They win over the ones above. */
    numberLineConfig?: NumberLineConfig;
    arrowTipConfig?: ArrowTipConfig;
    decimalConfig?: VectorDecimalNumberConfig;
    /** Turn the line by this angle, in radians. Default 0. The name and the value stay upright; `rotate()` later would turn the name and not the value. */
    angle?: number;
    /** The side of the line with the tip and the value. Default up, turned by `angle`. */
    labelDirection?: number[];
    /** Write numbers at the ticks, on the other side. Default true. */
    addTickLabels?: boolean;
    /** Default 0.17. */
    tickLabelFontSize?: number;
}
/**
 * Slider (ManimGL): shows the value of a `ValueTracker` on a number line. The
 * tip and the number follow the tracker on every frame, so animate the tracker:
 * `play(tracker.animate.setValue(2))`. The picture depends on the tracker's
 * value and on where the line is, and on nothing else.
 */
export declare class Slider extends VGroup {
    valueTracker: ValueTracker;
    numberLine: NumberLine;
    tip: ArrowTriangleFilledTip;
    /** The value, with its name in front if there is one. */
    label: VGroup;
    decimal: VectorDecimalNumber;
    labelBuff: number;
    labelDirection: number[];
    /** Length of the line as it was built, to see how much the slider was scaled since. */
    private _length;
    constructor(valueTracker: ValueTracker, config?: SliderConfig);
    /** Put the tip and the number at the tracker's value now. The slider does this itself on every frame. */
    showValue(): this;
    private _lengthNow;
}
//# sourceMappingURL=slider.d.ts.map