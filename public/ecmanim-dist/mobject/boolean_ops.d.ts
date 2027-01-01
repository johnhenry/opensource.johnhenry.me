import { VMobject } from "./VMobject.ts";
import type { VMobjectConfig } from "./VMobject.ts";
import type { BooleanOp } from "./boolean_curves.ts";
type Ring2D = number[][];
type Polygon2D = Ring2D[];
type MultiPolygon2D = Polygon2D[];
export declare class _BooleanOps extends VMobject {
    constructor(config?: VMobjectConfig);
    protected _convertVmobjectToPolygon(vmobject: VMobject): Polygon2D;
    protected _applyResult(multipolygon: MultiPolygon2D): void;
    protected _build(op: BooleanOp, mobs: VMobject[], curves: boolean): void;
}
/**
 * Trailing options of `Union`, `Intersection`, `Difference` and `Exclusion`:
 * style for the result, and `curves`.
 */
export interface BooleanOpConfig {
    /**
     * Keep curves as curves: the outline is made of exact pieces of the inputs'
     * own curves, as in Manim CE. With false it is a polygon with 6 sides per
     * curve. Default true.
     */
    curves?: boolean;
    color?: any;
    fillColor?: any;
    fillOpacity?: number;
    strokeColor?: any;
    strokeWidth?: number;
    strokeOpacity?: number;
}
export declare class Union extends _BooleanOps {
    constructor(...args: any[]);
}
export declare class Intersection extends _BooleanOps {
    constructor(...args: any[]);
}
export declare class Difference extends _BooleanOps {
    constructor(subject: VMobject, ...args: any[]);
}
export declare class Exclusion extends _BooleanOps {
    constructor(...args: any[]);
}
export {};
//# sourceMappingURL=boolean_ops.d.ts.map