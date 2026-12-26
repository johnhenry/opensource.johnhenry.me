import { VMobject } from "./VMobject.ts";
import type { VMobjectConfig } from "./VMobject.ts";
import { Mobject } from "./Mobject.ts";
import { Polygon } from "./geometry.ts";
import type { CopyOptions } from "./Mobject.ts";
export interface IconConfig extends VMobjectConfig {
    /** Height in scene units (default 0.5, about one line of text). */
    height?: number;
    /** Where the icon's center goes (default: the origin). */
    point?: number[];
}
/** A filled tick (ManimGL `Checkmark`). Green by default. */
export declare class Checkmark extends Polygon {
    constructor(config?: IconConfig);
}
/** A filled diagonal cross (ManimGL `Exmark`). Red by default. To cross out another mobject, use `Cross`. */
export declare class Exmark extends Polygon {
    constructor(config?: IconConfig);
}
export interface BubbleConfig extends VMobjectConfig {
    /** Body width. Default: fitted to `content`, else 3. */
    width?: number;
    /** Body height, without the tail. Default: fitted to `content`, else 2. */
    height?: number;
    /** The side the tail leaves on: `LEFT` (default) or `RIGHT`. Only the x sign is read. */
    direction?: number[];
    /** A mobject to place inside the body and add as a submobject. */
    content?: Mobject;
    /** Space between `content` and the body's edge (default 0.3). */
    buff?: number;
    /** Where the body's center goes (default: the origin). */
    point?: number[];
}
/**
 * Shared behaviour of `SpeechBubble` and `ThoughtBubble` (ManimGL `Bubble`): a body with a tail whose end, the tip,
 * points at the speaker. Not meant to be constructed directly; it has no outline of its own.
 */
export declare class Bubble extends VMobject {
    /** The side the tail leaves on, `-1` (left) or `1` (right): as constructed, or as `pinTo(..., { autoFlip: true })` turned it. */
    directionSign: -1 | 1;
    /** The mobject placed inside the body, if any. */
    content: Mobject | null;
    /** Indices of the points whose mean is the tip. */
    protected _tipPoints: number[];
    /** Indices of points placed evenly around the body (the tail left out), whose mean is the body's center. */
    protected _bodyPoints: number[];
    protected _buff: number;
    constructor(config?: BubbleConfig);
    /** Body size for the configured width/height, else fitted to the content, else `fallback`. */
    protected _bodySize(config: BubbleConfig, fallback: [number, number]): [number, number];
    /** Replace the outline by one with a body `w` by `h` centered on the origin. */
    protected _draw(_w: number, _h: number): void;
    /** The body size that fits content `w` by `h` with the bubble's `buff` around it. */
    protected _fit(w: number, h: number): [number, number];
    protected _finish(config: BubbleConfig): void;
    /** The end of the tail: the point that goes next to the speaker. Follows shifts, scales and rotations of the bubble. */
    getTip(): number[];
    protected _mean(indices: number[]): number[];
    /** Center of the body, where content goes (the tail is not counted). */
    getBodyCenter(): number[];
    /** Move the whole bubble (and its content) so the tip is at `point`. */
    moveTipTo(point: number[]): this;
    /**
     * Put the tip on a speaker: for a mobject, its upper corner on the side away from the tail (a bubble whose tail
     * leaves on the left sits up and to the right of the speaker, as in ManimGL); for a point, that point.
     *
     * `autoFlip: true` (ManimGL's `auto_flip`) first mirrors the bubble when that leaves it room: a speaker in the right
     * half of the frame gets a tail on the right, so the bubble leans back over the frame, and the left half the reverse.
     * A speaker exactly in the middle, x = 0, changes nothing. The content is never mirrored.
     */
    pinTo(target: Mobject | number[], options?: {
        autoFlip?: boolean;
    }): this;
    /** Center `mobject` in the body without adding it. */
    positionMobjectInside(mobject: Mobject): this;
    /** Mirror the outline, not the content, left to right about the body's center. */
    protected _flipOutline(): void;
    /**
     * Center `mobject` in the body and add it as a submobject, replacing earlier content. The body keeps its size unless
     * `resize: true`, which calls `resizeToContent()` afterwards.
     */
    addContent(mobject: Mobject, options?: {
        resize?: boolean;
    }): this;
    /**
     * Redraw the outline to fit the content as it is now (ManimGL's `resize_to_content`), larger or smaller, with `buff`
     * around it (default: the bubble's own). The tip stays where it is, so a pinned bubble stays pinned. The new outline
     * is upright, with the tail and corners as constructed: a rotation or scale of the bubble is not kept in it. Without
     * content nothing changes.
     */
    resizeToContent(buff?: number): this;
    /** Partial-movie-cache fingerprint: a bubble and its mirror image have the same center and point count. */
    _fingerprintExtra(): string;
    copy(options?: CopyOptions): this;
}
export interface SpeechBubbleConfig extends BubbleConfig {
    /** Corner radius of the body (default 0.3, at most half the shorter side). */
    cornerRadius?: number;
    /** How far the tail reaches below the body (default 0.6). */
    tailHeight?: number;
}
/** A rounded box with a pointed tail (ManimGL `SpeechBubble`), one closed path. */
export declare class SpeechBubble extends Bubble {
    protected _cornerRadius: number;
    protected _tailHeight: number;
    constructor(config?: SpeechBubbleConfig);
    protected _fit(w: number, h: number): [number, number];
    protected _draw(w: number, h: number): void;
}
export interface ThoughtBubbleConfig extends BubbleConfig {
    /** Number of bumps around the cloud (default 9, at least 5). */
    bumps?: number;
    /** How far the trail of small bubbles reaches below the body (default 0.9). */
    tailHeight?: number;
}
/** A cloud with a trail of three shrinking bubbles (ManimGL `ThoughtBubble`): four subpaths of one mobject. */
export declare class ThoughtBubble extends Bubble {
    protected _bumps: number;
    protected _tailHeight: number;
    constructor(config?: ThoughtBubbleConfig);
    protected _fit(w: number, h: number): [number, number];
    protected _draw(w: number, h: number): void;
}
//# sourceMappingURL=icons.d.ts.map