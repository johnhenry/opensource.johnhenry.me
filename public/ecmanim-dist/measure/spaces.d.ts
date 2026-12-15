import type { CoordinateSpace, Failure, FailureCategory, Point, Rect, SpaceName } from "./geometry.ts";
/** The camera surface this module needs (satisfied by `Camera` and `ThreeDCamera`). */
export interface CameraLike {
    pixelWidth: number;
    pixelHeight: number;
    frameWidth: number;
    frameHeight: number;
    frameCenter: number[];
    toPixel(p: number[]): [number, number];
    projectionDepth?(p: number[]): number;
    focalDistance?: number;
    zoom?: number;
    rotation?: number;
    effectLogZoom?: number;
    /** Renderer falls back to the 2D painter path (fixed-in-frame is then not honored). */
    disableZBuffer?: boolean;
    /** Animatable camera frame mobject, synced onto the camera by `preRender`. */
    frame?: any;
    preRender?(): void;
}
export type Vec3Like = number[] | {
    x: number;
    y: number;
    z?: number;
};
export declare function isThreeDCamera(c: CameraLike): boolean;
/**
 * Does the renderer honor `_fixedInFrame` for this camera? Only the 3D
 * z-buffer path draws fixed-in-frame mobjects in flat frame space
 * (`CanvasRenderer.renderScene3D`); a 2D camera, or a 3D camera with
 * `disableZBuffer`, draws them through the camera like everything else, so
 * measurement mirrors that and ignores the flag there.
 */
export declare function honorsFixedInFrame(c: CameraLike): boolean;
/**
 * A detached copy of `camera` with the renderer's `preRender()` sync applied
 * (MovingCamera frame center / size / roll). The live camera is never written.
 */
export declare function syncCamera<T extends CameraLike>(camera: T): T;
/** Combined zoom factor: `camera.zoom` times the camera-effect zoom. */
export declare function cameraZoomFactor(c: CameraLike): number;
/**
 * Extent, in scene units, of the frame the camera currently shows. A 2D
 * camera divides by zoom (zoom > 1 shows MORE, i.e. zooms out); a 3D camera
 * multiplies by zoom (zoom > 1 zooms in); a MovingCamera frame mobject changes
 * `frameWidth`/`frameHeight` directly. All of them end up here.
 */
export declare function visibleFrame(c: CameraLike): {
    width: number;
    height: number;
};
/** True when the camera has been moved away from its default view (pan, zoom, roll, effects, frame, tilt). */
export declare function cameraIsMoved(c: CameraLike): boolean;
/** Result of projecting a point forward. */
export type ProjectResult = {
    ok: true;
    point: Point;
    depth: number | null;
} | {
    ok: false;
    reason: "behind-camera" | "near-plane" | "non-finite";
    category: FailureCategory;
    detail?: string;
    message?: string;
    point: Point | null;
    depth: number | null;
};
export type UnprojectFailure = "no-plane-given" | "plane-edge-on" | "plane-not-reached" | "singular-camera" | "did-not-converge" | "non-finite" | "behind-camera" | "no-depth-support";
/** Result of unprojecting a frame/camera point. `ok: false` may carry the ray of candidate points. */
export type UnprojectResult = {
    ok: true;
    point: [number, number, number]; /** residual in frame px */
    error: number;
} | {
    ok: false;
    reason: UnprojectFailure;
    category: FailureCategory;
    detail?: string;
    message?: string;
    /** Every world point that projects to the input, when it is a ray (`no-plane-given`, `plane-edge-on`). */
    ray?: {
        origin: [number, number, number];
        direction: [number, number, number];
    };
};
export interface SpaceOptions {
    /**
     * Treat inputs as fixed-in-frame overlays (renderer's flat frame mapping: no
     * pan, zoom, roll or perspective beyond frame size). Honored only where the
     * renderer honors it (3D camera with the z-buffer); ignored otherwise.
     */
    fixedInFrame?: boolean;
    /** Smallest perspective denominator accepted before a point counts as near-plane clipped. Default 1e-3 (the renderer's own clamp). */
    nearPlane?: number;
    /** Apply the renderer's `preRender()` camera sync on a detached copy first. Default true. */
    sync?: boolean;
}
/** A rectangle converted between spaces, with both the envelope and the exact quad. */
export type RectConversion = {
    ok: true;
    /** Axis-aligned rectangle enclosing the converted quad, in the target space (min corner + size). */
    rect: Rect;
    /** The four converted corners (precise visible geometry of the source rect). */
    quad: Point[];
    /** True when `rect` equals the quad (no rotation, shear or perspective). */
    exact: boolean;
    /** The space `rect` and `quad` are in. */
    space: CoordinateSpace;
} | Failure;
export type PointConversion = {
    ok: true;
    point: Point;
} | Failure;
/** Forward and inverse conversions bound to one camera snapshot. */
export declare class SpaceConverter {
    /** The camera conversions run against (a detached, synced copy by default). */
    readonly camera: CameraLike;
    /** Whether the flat fixed-in-frame mapping is in effect (requested AND honored by the renderer). */
    readonly fixedInFrame: boolean;
    readonly fixedInFrameRequested: boolean;
    readonly nearPlane: number;
    private readonly sync;
    constructor(camera: CameraLike, opts?: SpaceOptions);
    /** Same camera, different options (e.g. fixed-in-frame). */
    with(opts: SpaceOptions): SpaceConverter;
    /** Extent of the frame the camera currently shows, in scene units. */
    get visible(): {
        width: number;
        height: number;
    };
    private flatPixel;
    private pixelOf;
    private get threeD();
    /** Project a world point to frame pixels. Reports behind-camera / near-plane / non-finite results. */
    worldToFrame(p: Vec3Like): ProjectResult;
    private safePoint;
    /**
     * Unproject a frame pixel to world space.
     *   - 2D cameras: the point on the plane z = `target.z` (default 0); a 2D camera has a unique inverse unless singular.
     *   - 3D cameras: pass `{ z }` (a world plane) or `{ depth }` (camera-space depth); otherwise `ok: false`
     *     with reason `no-plane-given` and the `ray`.
     * Failures are `ok: false` with a stable `reason`: `plane-edge-on` (the plane contains the view direction),
     * `plane-not-reached` (the view ray meets the plane behind the camera, e.g. a pixel above the horizon),
     * `singular-camera`, `behind-camera`, `non-finite`, `did-not-converge`, `no-depth-support`.
     */
    frameToWorld(px: Point, target?: {
        z?: number;
        depth?: number;
    }): UnprojectResult;
    /** A plane hit is only valid in front of the camera (positive perspective denominator). */
    private reachable;
    private planeMaker;
    /** Is the plane's image in the frame degenerate everywhere (view direction in the plane)? */
    private planeIsEdgeOn;
    /**
     * Solve for the world point whose projection is `px` with one world coordinate pinned.
     * `fixedAxis` is the pinned axis index (0/1/2) and `value` its value; unknowns are the other two.
     * Returns null when Newton's method fails (singular or divergent).
     */
    private solvePlane;
    /** The set of world points projecting to `px` under a 3D camera, as a ray (`ok: false`, `no-plane-given`). */
    private ray;
    private solveDepth;
    /** Frame pixel -> camera space (centered on the visible frame, Y-up, scene units of the visible frame). Pure arithmetic. */
    frameToCamera(px: Point): Point;
    /** Camera space -> frame pixel. */
    cameraToFrame(p: Point): Point;
    /** World point -> camera space. */
    worldToCamera(p: Vec3Like): ProjectResult;
    /** Camera-space point -> world (see {@link frameToWorld} for `target`). */
    cameraToWorld(p: Point, target?: {
        z?: number;
        depth?: number;
    }): UnprojectResult;
    /** Local offset (from `origin`, a world point) -> world. Translation only. */
    localToWorld(local: Point, origin: Point): Point;
    /** World -> local offset from `origin`. */
    worldToLocal(world: Point, origin: Point): Point;
    /**
     * Convert a world-space direction to the frame direction (pixels, Y-down) at `at`
     * (a world point; the conversion is local to that point for rolled or perspective cameras).
     * Returns the image of the vector `dir`, not a unit vector.
     */
    worldDirectionToFrame(dir: Point, at?: Vec3Like): Point | null;
    /** Frame-pixel direction at pixel `at` -> world direction on the z = target.z plane (2D or planar 3D). */
    frameDirectionToWorld(dir: Point, at: Point, target?: {
        z?: number;
    }): Point | null;
    /**
     * Convert a rectangle between spaces. Reports the enclosing rect (`rect`) AND the
     * exact converted quad, so callers can tell a tight rectangle from an
     * over-approximation (`exact`). For rects in `world`/`local` the plane is z = `z`.
     * `localOrigin` (world point) is required when either side is `local`.
     */
    convertRect(rect: Rect, from: SpaceName, to: SpaceName, opts?: {
        z?: number;
        localOrigin?: Point;
    }): RectConversion;
    /**
     * Convert one point between any two spaces. Going from `frame`/`camera` to
     * `world`/`local`, pass `z` (a world plane) or `depth` (3D camera depth). When
     * a `depth` fixes the point, the solved z is kept for any further projection
     * (so frame -> camera with a depth round-trips exactly).
     */
    convertPoint(p: Point, from: SpaceName, to: SpaceName, opts?: {
        z?: number;
        localOrigin?: Point;
        depth?: number;
    }): PointConversion;
}
/** Create a converter bound to `camera` (a `Camera`, `ThreeDCamera`, ...). */
export declare function createSpaceConverter(camera: CameraLike, opts?: SpaceOptions): SpaceConverter;
//# sourceMappingURL=spaces.d.ts.map