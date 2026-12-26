import { Animation, FadeIn, FadeOut } from "./Animation.ts";
import type { AnimationConfig, FadeConfig } from "./Animation.ts";
import type { Mobject } from "../mobject/Mobject.ts";
/** GL `FadeInFromPoint(mobject, point)`: fade in while growing out of `point` into place. */
export declare class FadeInFromPoint extends FadeIn {
    constructor(mobject: Mobject, point: number[], config?: FadeConfig);
}
/** GL `FadeOutToPoint(mobject, point)`: fade out while shrinking into `point`. */
export declare class FadeOutToPoint extends FadeOut {
    constructor(mobject: Mobject, point: number[], config?: FadeConfig);
}
/**
 * GL `VFadeIn(vmobject)`: fade the fill and stroke opacity of the whole family
 * in from 0. Unlike {@link FadeIn} it never touches the points and leaves the
 * mobject's updaters running, so it can play while the mobject is moved by an
 * updater or by another animation in the same `play()`.
 */
export declare class VFadeIn extends Animation {
    /** Fill / stroke opacity of each family member when the animation began. */
    startOpacities: Array<{
        fill: number;
        stroke: number;
    }>;
    constructor(vmobject: Mobject, config?: AnimationConfig);
    begin(): this;
    /** The opacity factor at eased progress `alpha` (VFadeOut flips it). */
    protected fadeFactor(alpha: number): number;
    interpolateMobject(alpha: number): void;
    /** Put the opacities back as they were (used by the removers once the mobject has left). */
    protected restoreOpacities(): void;
}
/**
 * GL `VFadeOut(vmobject)`: fade fill and stroke opacity out to 0, then remove
 * the mobject. As with {@link FadeOut}, the opacities are put back once it has
 * left the scene, so adding it again shows it.
 */
export declare class VFadeOut extends VFadeIn {
    constructor(vmobject: Mobject, config?: AnimationConfig);
    protected fadeFactor(alpha: number): number;
    finish(): this;
}
/** GL `VFadeInThenOut(vmobject)`: fade in and back out (`thereAndBack`), then remove the mobject. */
export declare class VFadeInThenOut extends VFadeIn {
    constructor(vmobject: Mobject, config?: AnimationConfig);
    finish(): this;
}
//# sourceMappingURL=fading_extra.d.ts.map