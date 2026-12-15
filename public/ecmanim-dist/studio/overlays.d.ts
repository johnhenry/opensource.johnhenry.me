export interface OnionOptions {
    /** Ghosts per side. Default 2. */
    count?: number;
    /** Spacing between ghosts: frames for raster, seconds for vector. Default 1 frame / 1 s. */
    step?: number;
    /** Show earlier ghosts. Default true. */
    past?: boolean;
    /** Show later ghosts. Default true. */
    future?: boolean;
    /** Tint of earlier ghosts. Default "#ff5555". */
    prevColor?: string;
    /** Tint of later ghosts. Default "#55aaff". */
    nextColor?: string;
    /** Opacity of the nearest ghost; farther ones fade linearly. Default 0.4. */
    opacity?: number;
}
export interface OnionOffset {
    offset: number;
    side: "prev" | "next";
    k: number;
}
/** Ghost offsets in draw order: farthest past ... nearest past, nearest future ... farthest future. */
export declare function onionOffsets(opts?: OnionOptions): OnionOffset[];
export interface OnionFrame extends OnionOffset {
    frame: number;
    tint: string;
    opacity: number;
}
/** Recorded-frame indices to composite around `current`, clamped to [0, totalFrames). `step` is in frames. */
export declare function onionFrames(current: number, totalFrames: number, opts?: OnionOptions): OnionFrame[];
export interface OnionTime extends OnionOffset {
    t: number;
    tint: string;
    opacity: number;
}
/** Times (seconds) to evaluate a time-pure mobject at, clamped to [0, duration]. `step` is in seconds. */
export declare function onionTimes(t: number, duration: number, opts?: OnionOptions): OnionTime[];
export interface SpeedColorOptions {
    /** Colour at speed 0. Default "#3b82f6". */
    slow?: string;
    /** Colour at maxSpeed. Default "#ef4444". */
    fast?: string;
}
/** Linear slow->fast colour ramp as "#rrggbb"; speed is clamped to [0, maxSpeed]. */
export declare function speedColor(speed: number, maxSpeed: number, opts?: SpeedColorOptions): string;
/** What to trace: a `t -> [x, y]` function, a Skeleton joint, or a time-pure mobject's centre. */
export type MotionSource = ((t: number) => number[]) | {
    skeleton: any;
    joint: string;
    track?: {
        valueAt(t: number): any;
    };
} | {
    mobject: any;
};
export interface MotionSample {
    t: number;
    x: number;
    y: number;
    speed: number;
}
export interface MotionPath {
    samples: MotionSample[];
    maxSpeed: number;
    length: number;
}
/**
 * Sample `source` every `step` seconds over [t0, t1] (t1 is always included).
 * `speed` is the finite-difference speed in world units per second; the first
 * sample borrows the first segment's speed.
 */
export declare function sampleMotionPath(source: MotionSource, t0: number, t1: number, step: number): MotionPath;
export interface KeyMarker {
    t: number;
    x: number;
    y: number;
    index: number;
}
/** One marker per keyframe of `track`, positioned where `source` is at that keyframe's time. */
export declare function sampleKeyframeMarkers(source: MotionSource, track: {
    keyframes: Array<{
        t: number;
    }>;
}): KeyMarker[];
export interface PathSegment {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    color: string;
    speed: number;
}
/** World-space polyline segments, each coloured by its end sample's speed. */
export declare function motionPathSegments(path: MotionPath, opts?: SpeedColorOptions): PathSegment[];
export interface VectorGhost extends OnionTime {
    mobject: any;
}
/**
 * Clone `mobject` once per ghost and evaluate each clone at its time via
 * `setTime`. The source is never touched. Requires a time-pure mobject.
 */
export declare function onionVectorGhosts(mobject: any, t: number, duration: number, opts?: OnionOptions): VectorGhost[];
export type CanvasFactory = (w: number, h: number) => any;
export interface RasterOnionOptions extends OnionOptions {
    /** Scratch-canvas factory used for tinting. Without one (and without a DOM) ghosts are drawn untinted. */
    createCanvas?: CanvasFactory;
}
/**
 * Composite the Player's recorded frames around `current` onto `ctx` with
 * tint + opacity. Does not clear `ctx`. Returns the ghosts drawn.
 */
export declare function renderOnionRaster(ctx: any, player: any, current: number, opts?: RasterOnionOptions): OnionFrame[];
export interface MotionPathRenderOptions extends SpeedColorOptions {
    /** Trail stroke width in pixels. Default 3. */
    lineWidth?: number;
    /** Keyframe markers (from sampleKeyframeMarkers). */
    markers?: KeyMarker[];
    markerRadius?: number;
    markerColor?: string;
}
/** Stroke a speed-coloured trail and keyframe dots through `camera.toPixel`. */
export declare function renderMotionPath(ctx: any, path: MotionPath, camera: {
    toPixel(p: number[]): number[];
}, opts?: MotionPathRenderOptions): void;
export interface OverlayHandle {
    /** Clear and redraw. Call after every Player seek / camera change. */
    refresh(): void;
    /** Remove the overlay canvas. */
    detach(): void;
    /** The overlay canvas. */
    canvas: any;
}
export interface OnionSkinOverlayOptions extends RasterOnionOptions {
    /** Vector mode: ghost this time-pure mobject instead of compositing recorded frames. `step` is then seconds. */
    vector?: {
        mobject: any;
        camera: any;
        duration: number;
    };
}
/**
 * Layer an onion-skin overlay above `player.canvas` (pointer-transparent, so
 * attachInteractiveCamera on the player canvas keeps working). Call
 * `handle.refresh()` after each seek.
 */
export declare function attachOnionSkin(player: any, opts?: OnionSkinOverlayOptions): OverlayHandle;
export interface MotionPathOverlayOptions extends MotionPathRenderOptions {
    source: MotionSource;
    t0: number;
    t1: number;
    /** Sampling interval, seconds. */
    step: number;
    /** Mark this track's keyframes on the trail. */
    track?: {
        keyframes: Array<{
            t: number;
        }>;
    };
    createCanvas?: CanvasFactory;
}
/** Layer a speed-coloured motion-path overlay above `target` (the Player canvas). */
export declare function attachMotionPath(target: any, camera: any, opts: MotionPathOverlayOptions): OverlayHandle;
//# sourceMappingURL=overlays.d.ts.map