import { Animation, Transform, FadeToColor } from "./Animation.ts";
import type { AnimationConfig } from "./Animation.ts";
import { AnimationGroup } from "./composition.ts";
import type { Mobject } from "../mobject/Mobject.ts";
export { FadeToColor };
export declare class TransformFromCopy extends Transform {
    constructor(mobject: Mobject, target: Mobject, config?: AnimationConfig);
}
export declare class ClockwiseTransform extends Transform {
    constructor(mobject: Mobject, target: Mobject, config?: AnimationConfig);
}
export declare class CounterclockwiseTransform extends Transform {
    constructor(mobject: Mobject, target: Mobject, config?: AnimationConfig);
}
export declare class MoveToTarget extends Transform {
    constructor(mobject: Mobject, config?: AnimationConfig);
}
export declare class Restore extends Transform {
    constructor(mobject: Mobject, config?: AnimationConfig);
}
export declare class ApplyFunction extends Transform {
    constructor(fn: (p: number[]) => number[], mobject: Mobject, config?: AnimationConfig);
}
export declare class ApplyPointwiseFunction extends Transform {
    constructor(fn: (p: number[]) => number[], mobject: Mobject, config?: AnimationConfig);
}
export declare class ApplyPointwiseFunctionToCenter extends Transform {
    constructor(fn: (p: number[]) => number[], mobject: Mobject, config?: AnimationConfig);
}
export declare class ApplyMatrix extends Transform {
    constructor(matrix: number[][], mobject: Mobject, config?: AnimationConfig & {
        aboutPoint?: number[];
    });
}
export declare class ApplyComplexFunction extends Transform {
    constructor(fn: (z: {
        re: number;
        im: number;
    }) => {
        re: number;
        im: number;
    } | number[], mobject: Mobject, config?: AnimationConfig);
}
export declare class ScaleInPlace extends Transform {
    constructor(mobject: Mobject, scaleFactor: number | (AnimationConfig & {
        scaleFactor: number;
    }), config?: AnimationConfig);
}
export declare class FadeTransform extends Transform {
    toFadeOut: any;
    toFadeIn: any;
    stretch: boolean;
    dimToMatch: number;
    group: any;
    startFillOut: number;
    startStrokeOut: number;
    startFillIn: number;
    startStrokeIn: number;
    constructor(mobject: Mobject, target: Mobject, config?: AnimationConfig & {
        stretch?: boolean;
        dimToMatch?: number;
    });
    begin(): this;
    setup(): void;
    /** A cross-fade of two wholes: a `lagRatio` does not spread it. */
    usesSubmobjectStagger(): boolean;
    private setOpacity;
    interpolate(alpha: number): void;
    finish(): this;
    getMobjectsToIntroduce(): Mobject[];
    getMobjectsToRemove(): Mobject[];
}
export declare class FadeTransformPieces extends AnimationGroup {
    constructor(mobject: Mobject, target: Mobject, config?: AnimationConfig & {
        stretch?: boolean;
        dimToMatch?: number;
    });
}
export declare class CyclicReplace extends AnimationGroup {
    constructor(...args: any[]);
}
export declare class Swap extends CyclicReplace {
    constructor(a: Mobject, b: Mobject, config?: AnimationConfig & {
        pathArc?: number;
    });
}
/**
 * CE's `TransformAnimations(start_anim, end_anim)`: play two animations at the
 * same time and turn the picture of the first into that of the second. Both
 * run for the whole time (the longer of the two run times, or `runTime`);
 * `rateFunc` is how the picture moves over, by default in the middle fifth.
 *
 * The first animation's mobject shows all of this and stays in the scene; the
 * second animation runs on a copy, so its own mobject is not touched.
 *
 * ```ts
 * await scene.play(new TransformAnimations(new Rotate(square, Math.PI), circle.animate.shift([0, 1, 0])));
 * ```
 */
export declare class TransformAnimations extends Animation {
    /** The two animations as they run: copies, on copies of their mobjects. */
    startAnim: any;
    endAnim: any;
    private _introduce;
    private _remove;
    private _grown;
    constructor(startAnim: any, endAnim: any, config?: AnimationConfig);
    setup(): void;
    interpolate(alpha: number): void;
    interpolateMobject(share: number): void;
    finish(): this;
    getMobjectsToIntroduce(): Mobject[];
    getMobjectsToRemove(): Mobject[];
    _hashExtra(): string;
}
//# sourceMappingURL=transform_extra.d.ts.map