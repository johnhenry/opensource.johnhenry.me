import { KeyframeTrack } from "../animation/keyframe_track.ts";
/** What a target reports at one instant. A bare point is a zero-size target. */
export type CameraFollowSample = number[] | {
    center: number[];
    width?: number;
    height?: number;
};
export type CameraFollowTarget = (t: number) => CameraFollowSample;
export interface CameraFollowConfig {
    /** Where the target is, as a function of time since the bake's start. */
    target: CameraFollowTarget;
    /** World-unit box around the camera centre inside which the target may roam
     *  without the camera moving (default 2 x 1.2). {0,0} = always follow. */
    deadZone?: {
        width: number;
        height: number;
    };
    /** 0..1. Once the camera is chasing on an axis it keeps chasing until the
     *  target is back within `deadZone * (1 - hysteresis)` of the centre, which
     *  stops it chattering at the zone edge (default 0.5). */
    hysteresis?: number;
    /** Seconds of target velocity to lead by (default 0). */
    lookAhead?: number;
    /** Critically damped smoothing time of the position, in seconds; roughly the
     *  time to close ~90% of a gap (default 0.35). */
    smoothTime?: number;
    /** Fit the target's bounding box. Without it the height stays constant. */
    autoZoom?: {
        /** Fractional padding around the target box (default 0.3). */
        margin?: number;
        /** Camera height clamp in world units (defaults 2 and 40). */
        minHeight?: number;
        maxHeight?: number;
    };
    /** Smoothing time of the zoom (default `smoothTime * 1.5`). */
    zoomSmoothTime?: number;
}
export interface BakeCameraMotionOptions {
    /** Window length in seconds. */
    duration: number;
    /** Fixed step (default 1/60). The bake is a pure function of this value, so
     *  it is part of the determinism contract. */
    dt?: number;
    /** Camera centre at the start (default [0, 0, 0]). */
    center?: number[];
    /** Camera height at the start (default 8). */
    height?: number;
    /** Width / height of the frame, used to fit a target's width (default 16/9). */
    aspect?: number;
}
export declare class CameraFollow {
    readonly config: Required<Pick<CameraFollowConfig, "deadZone" | "hysteresis" | "lookAhead" | "smoothTime">> & CameraFollowConfig;
    constructor(config: CameraFollowConfig);
    /** Step the follower over [0, duration] and return the baked track. */
    bake(options: BakeCameraMotionOptions): KeyframeTrack<number[]>;
}
/**
 * Bake a `CameraFollow` at a fixed dt into a `KeyframeTrack<number[]>` of
 * `[centerX, centerY, height]`, keyed by time since the window start. Sample
 * it with `track.valueAt(t - start)`.
 */
export declare function bakeCameraMotion(follow: CameraFollow, options: BakeCameraMotionOptions): KeyframeTrack<number[]>;
//# sourceMappingURL=camera_follow.d.ts.map