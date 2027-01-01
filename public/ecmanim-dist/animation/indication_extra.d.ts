import { Animation, Transform } from "./Animation.ts";
import type { AnimationConfig } from "./Animation.ts";
import { AnimationGroup, Succession } from "./composition.ts";
import { Wiggle } from "./extra.ts";
import type { Mobject } from "../mobject/Mobject.ts";
import type { Vec3 } from "../core/types.ts";
/** Config accepted by the passing-flash animations. */
export interface PassingFlashConfig extends AnimationConfig {
    timeWidth?: number;
    nSegments?: number;
}
/**
 * ShowPassingFlash: a bright segment of the outline slides from the start of the
 * mobject to the end. Implemented by sliding a [strokeStart, strokeEnd] window
 * of width `timeWidth` from just before 0 to just past 1. Remover: the temporary
 * highlight is removed and the mobject fully restored when done.
 */
export declare class ShowPassingFlash extends Animation {
    timeWidth: number;
    startStroke: Array<{
        start: number;
        end: number;
    }>;
    constructor(vmobject: Mobject, config?: PassingFlashConfig);
    /** Partial-movie cache-key salt: the window's length, the outline it runs along (also inside a group), and the easing. */
    _hashExtra(): string;
    setup(): void;
    interpolateMobject(alpha: number): void;
    usesSubmobjectStagger(): boolean;
    finish(): this;
}
/**
 * ShowPassingFlashWithThinningStrokeWidth: like ShowPassingFlash, but the flash
 * segment's stroke width tapers toward its trailing edge. `nSegments` controls
 * the resolution of the taper (here approximated by scaling the whole stroke
 * width by a triangular envelope over the sweep).
 */
export declare class ShowPassingFlashWithThinningStrokeWidth extends ShowPassingFlash {
    nSegments: number;
    startWidths: number[];
    constructor(vmobject: Mobject, config?: PassingFlashConfig);
    setup(): void;
    interpolateMobject(alpha: number): void;
    finish(): this;
}
/** Config for ApplyWave. */
export interface ApplyWaveConfig extends AnimationConfig {
    direction?: Vec3 | number[];
    amplitude?: number;
    /** Selects the sine wave, of this wavelength, unless `waveFunc` or `ripples` is given too. */
    wavelength?: number;
    timeWidth?: number;
    /** The shape of one flank of a wave, a function from [0, 1] to [0, 1] (CE
     *  `wave_func`). Default `smooth`. */
    waveFunc?: (t: number) => number;
    /** How many ripples the wave has, alternately along and against `direction`
     *  (CE `ripples`). Default 1. */
    ripples?: number;
}
/**
 * ApplyWave: a transverse wave passes through the mobject, which returns to its
 * original shape at alpha=1. As in CE, `ripples` ripples whose flanks have the
 * shape `waveFunc` (default `smooth`), `timeWidth` mobject widths long
 * altogether, run through it from left to right and displace it along
 * `direction`.
 *
 * With `wavelength`, and neither `waveFunc` nor `ripples`, each point is instead
 * displaced by a sine whose phase depends on its position along the axis
 * perpendicular to `direction` and on the there-and-back alpha.
 */
export declare class ApplyWave extends Animation {
    direction: number[];
    amplitude: number;
    wavelength: number;
    timeWidth: number;
    waveFunc: ((t: number) => number) | null;
    ripples: number | null;
    startPoints: number[][][];
    axisMin: number;
    axisSpan: number;
    constructor(mobject: Mobject, config?: ApplyWaveConfig);
    /** Partial-movie cache-key salt: every option. */
    _hashExtra(): string;
    setup(): void;
    usesSubmobjectStagger(): boolean;
    private _propagationAxis;
    interpolateMobject(alpha: number): void;
    finish(): this;
}
/** Config for Blink. */
export interface BlinkConfig extends AnimationConfig {
    timeOn?: number;
    timeOff?: number;
    blinks?: number;
    hideAtEnd?: boolean;
}
/**
 * Blink: toggle the mobject's opacity on and off `blinks` times. Each cycle
 * lasts timeOn + timeOff; the mobject is visible during the first timeOn slice.
 */
export declare class Blink extends Animation {
    timeOn: number;
    timeOff: number;
    blinks: number;
    hideAtEnd: boolean;
    startOpacities: Array<{
        fill: number;
        stroke: number;
        op: number;
    }>;
    constructor(mobject: Mobject, config?: BlinkConfig);
    /** Partial-movie cache-key salt: every option. */
    _hashExtra(): string;
    setup(): void;
    private _visibleAt;
    interpolateMobject(alpha: number): void;
    finish(): this;
}
/** Config of {@link FlashAround} and {@link FlashUnder}. */
export interface FlashAroundConfig extends PassingFlashConfig {
    /** Gap between the mobject and the path (default 0.1). */
    buff?: number;
    /** Path colour (default YELLOW). */
    color?: any;
    /** Path stroke width (default 4). */
    strokeWidth?: number;
}
/**
 * FlashAround (ManimGL): a flash runs once around a rectangle drawn about
 * `mobject`. The rectangle is a temporary path (`.path`), added when the
 * animation starts and removed when it ends; the mobject itself is not
 * changed. `timeWidth` defaults to 1, as in ManimGL, so the whole outline is
 * lit mid-way. ManimGL's `taper_width` is not ported: the flash has one
 * stroke width along its length.
 */
export declare class FlashAround extends ShowPassingFlash {
    /** The temporary path the flash runs along. */
    path: any;
    constructor(mobject: Mobject, config?: FlashAroundConfig);
    /** The path for `mobject`: a surrounding rectangle here, an underline in {@link FlashUnder}. */
    static buildPath(mobject: Mobject, buff: number, color: any, strokeWidth: number): any;
}
/** FlashUnder (ManimGL): {@link FlashAround} along a line under the mobject. */
export declare class FlashUnder extends FlashAround {
    static buildPath(mobject: Mobject, buff: number, color: any, strokeWidth: number): any;
}
/**
 * ShowCreationThenFadeOut (ManimGL): draw the mobject, then fade it out, and
 * remove it from the scene at the end. A `Succession` of `Create` and
 * `FadeOut`, each with its own default run time (so 2 s in all unless
 * `runTime` is given, which the two share in proportion).
 */
export declare class ShowCreationThenFadeOut extends Succession {
    constructor(mobject: Mobject, config?: AnimationConfig);
}
/**
 * ShowCreationThenDestruction (ManimGL): {@link ShowPassingFlash} with a
 * window twice as long as the path (`timeWidth: 2`), so the mobject is drawn
 * from its start, is whole mid-way, and is erased from its start. It is
 * removed from the scene at the end.
 */
export declare class ShowCreationThenDestruction extends ShowPassingFlash {
    constructor(vmobject: Mobject, config?: PassingFlashConfig);
}
/** ShowPassingFlashAround (ManimGL): {@link FlashAround} with a short flash (`timeWidth` 0.1) on a thinner path (`strokeWidth` 2). The rectangle moves with the mobject. */
export declare class ShowPassingFlashAround extends FlashAround {
    constructor(mobject: Mobject, config?: FlashAroundConfig);
}
/** ShowCreationThenDestructionAround (ManimGL): {@link ShowCreationThenDestruction} of a rectangle about the mobject (`strokeWidth` 2), which moves with it. */
export declare class ShowCreationThenDestructionAround extends FlashAround {
    constructor(mobject: Mobject, config?: FlashAroundConfig);
}
/** Config of {@link ShowCreationThenFadeAround} and {@link CircleIndicate}: the path's look, and the animation options. */
export interface AroundConfig extends AnimationConfig {
    /** Gap between the mobject and the path (default 0.1; {@link CircleIndicate} 0.25). */
    buff?: number;
    /** Path colour (default YELLOW). */
    color?: any;
    /** Path stroke width (default 2; {@link CircleIndicate} 3). */
    strokeWidth?: number;
}
/** ShowCreationThenFadeAround (ManimGL): {@link ShowCreationThenFadeOut} of a rectangle about the mobject, which moves with it. The mobject itself is not changed. */
export declare class ShowCreationThenFadeAround extends ShowCreationThenFadeOut {
    /** The temporary rectangle. */
    path: any;
    constructor(mobject: Mobject, config?: AroundConfig);
}
/** Config of {@link CircleIndicate}. */
export interface CircleIndicateConfig extends AroundConfig {
    /** The circle grows by this factor to its full size and back (default 1.2). */
    scaleFactor?: number;
}
/**
 * CircleIndicate (ManimGL): a circle about the mobject grows and appears, then
 * shrinks and disappears again. As in ManimGL the circle is as wide as the
 * mobject plus `buff` on each side, whatever the mobject's height.
 */
export declare class CircleIndicate extends Transform {
    /** The temporary circle that is animated. */
    path: any;
    constructor(mobject: Mobject, config?: CircleIndicateConfig);
}
/** WiggleOutThenIn: ManimGL's name for {@link Wiggle}. The same class. */
export declare const WiggleOutThenIn: typeof Wiggle;
/**
 * TurnInsideOut (ManimGL): each outline changes places with itself, its points
 * in the opposite order, along an arc (`pathArc`, default a quarter turn). The
 * mobject turns inside out on the way and looks the same at the end.
 */
export declare class TurnInsideOut extends Transform {
    constructor(mobject: Mobject, config?: AnimationConfig);
}
/** Config of {@link FlashyFadeIn}. */
export interface FlashyFadeInConfig extends AnimationConfig {
    /** Stroke width of the flash (default 2). */
    strokeWidth?: number;
    /** The fade starts after this fraction of the time, 0 to 1 (default 0). */
    fadeLag?: number;
    /** Length of the flash, as a fraction of each outline (default 1). */
    timeWidth?: number;
}
/**
 * FlashyFadeIn (ManimGL): the mobject fades in while a flash runs along its
 * outlines, then the flash is gone. As in ManimGL `rateFunc` (default smooth)
 * is that of the fade. ManimGL thins the flash towards its ends; here it has
 * one width, as in {@link FlashAround}.
 */
export declare class FlashyFadeIn extends AnimationGroup {
    /** The temporary copy, without fill, that the flash runs along. */
    outline: any;
    fadeLag: number;
    constructor(vmobject: Mobject, config?: FlashyFadeInConfig);
    /** Partial-movie cache-key salt: the lag is inside the rate function of the fade. */
    _hashExtra(print?: any): string;
}
//# sourceMappingURL=indication_extra.d.ts.map