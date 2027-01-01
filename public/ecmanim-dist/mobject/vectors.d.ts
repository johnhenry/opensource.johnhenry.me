import { VMobject } from "./VMobject.ts";
import { Arrow, Line } from "./geometry.ts";
import type { ArrowConfig } from "./geometry.ts";
import { Text } from "./text/Text.ts";
export interface VectorConfig extends ArrowConfig {
    buff?: number;
}
/** An Arrow from the origin to `direction`. */
export declare class Vector extends Arrow {
    direction: number[];
    constructor(direction?: number[], config?: VectorConfig);
    /**
     * A label showing the vector's components. Returns a Text (a full Matrix is
     * out of scope here); positioned to the right of the arrow's tip.
     */
    coordinateLabel(config?: {
        fontSize?: number;
    }): Text;
}
export interface DoubleArrowConfig extends ArrowConfig {
    /** Gap left at each end (default 0.25, as CE); 0 makes the tips touch `start` and `end`. */
    buff?: number;
    tipLength?: number;
}
/** A line with an arrowhead at BOTH ends. The shaft runs between the bases of the two tips. */
export declare class DoubleArrow extends Line {
    tipLength: number;
    tipStart: VMobject;
    tipEnd: VMobject;
    private _fullTipLength;
    private _tipRatio;
    constructor(start?: number[], end?: number[], config?: DoubleArrowConfig);
    _tipAt(atStart: boolean): VMobject | undefined;
    _setTipAt(atStart: boolean, tip: VMobject): void;
    /** The outline of the tips built here is [point, back corner, back corner, point]. */
    _tipEnds(tip: VMobject | undefined): {
        point: number[];
        base: number[];
    } | undefined;
    _defaultTipLength(): number;
    /** Cut the shaft back from the points of the attached tips to their bases (CE `add_tip`). */
    private _retractShaft;
    /**
     * CE `put_start_and_end_on`: the arrow runs exactly from `start` to `end`, and
     * both tips move with it at their own size, their points on the two ends.
     * `buff` is not applied again.
     */
    putStartAndEndOn(start: number[], end: number[]): this;
    private _buildTipAt;
}
//# sourceMappingURL=vectors.d.ts.map