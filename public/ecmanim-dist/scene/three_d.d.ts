import { Camera } from "../renderer/CanvasRenderer.ts";
import type { CameraConfig } from "../renderer/CanvasRenderer.ts";
import { Scene } from "./Scene.ts";
import type { SceneConfig } from "./Scene.ts";
import { VGroup, VMobject } from "../mobject/VMobject.ts";
import { NumberLine } from "../mobject/coordinate_systems.ts";
import type { NumberLineConfig } from "../mobject/coordinate_systems.ts";
import { Sphere, Surface } from "../mobject/surface.ts";
import type { SphereConfig, SurfaceConfig } from "../mobject/surface.ts";
import type { ColorLike, RateFunc } from "../core/types.ts";
import type { Fingerprinter } from "./fingerprint.ts";
export interface ThreeDCameraConfig extends CameraConfig {
    phi?: number;
    theta?: number;
    gamma?: number;
    focalDistance?: number;
    /**
     * Vertical field of view in radians (GL `fovy`). Sets `focalDistance` to
     * `frameHeight / (2 * tan(fovy / 2))`. Ignored when `focalDistance` is also
     * given. Leave both out for the default focal distance of 20.
     */
    fovy?: number;
    zoom?: number;
    lightSource?: number[];
}
/** Orientation options accepted by setOrientation / moveCamera. */
export interface CameraOrientation {
    phi?: number;
    theta?: number;
    gamma?: number;
    zoom?: number;
    focalDistance?: number;
    frameCenter?: number[];
}
/** ManimGL's Euler angles in radians: `theta` is 0, not -PI / 2, for the plain front view of the xy-plane. */
export interface EulerAngles {
    theta?: number | null;
    phi?: number | null;
    gamma?: number | null;
}
export declare class ThreeDCamera extends Camera {
    phi: number;
    theta: number;
    gamma: number;
    focalDistance: number;
    zoom: number;
    lightSource: number[];
    constructor(config?: ThreeDCameraConfig);
    toCameraSpace(p: number[]): number[];
    projectionDepth(p: number[]): number;
    toPixel(p: number[]): [number, number];
    /**
     * A pixel is a whole line of 3D points, so there is no single inverse of
     * `toPixel()`: this returns null. Use `rayFromPixel()`.
     */
    fromPixel(_pixel: number[]): [number, number, number] | null;
    /**
     * The line of world points that `toPixel()` maps to `pixel`: `origin` is the
     * point on the plane through `frameCenter` that faces the camera, and
     * `direction` (unit length) points from the eye through it, away from the
     * viewer. `origin + s * direction` projects to `pixel` for every `s` on the
     * near side of the eye.
     */
    rayFromPixel(pixel: number[]): {
        origin: number[];
        direction: number[];
    };
    getLightDirection(): number[];
    getPhi(): number;
    setPhi(value: number): this;
    getTheta(): number;
    setTheta(value: number): this;
    getGamma(): number;
    setGamma(value: number): this;
    getZoom(): number;
    setZoom(value: number): this;
    getFocalDistance(): number;
    setFocalDistance(value: number): this;
    /**
     * The vertical field of view in radians (GL `get_field_of_view`): the angle
     * the frame height subtends from the focal distance,
     * `2 * atan(frameHeight / (2 * focalDistance))`. `zoom` is not part of it:
     * here zoom scales the projected picture and leaves the focal distance alone.
     */
    getFovy(): number;
    /**
     * Set the focal distance from a vertical field of view in radians (GL
     * `set_field_of_view`): `focalDistance = frameHeight / (2 * tan(fovy / 2))`.
     * `fovy` must be between 0 and pi, exclusive.
     */
    setFovy(fovy: number): this;
    /** Add `dTheta` radians to the azimuth (GL `increment_theta`). */
    incrementTheta(dTheta: number): this;
    /** Add `dPhi` radians to the polar angle (GL `increment_phi`). Not clamped. */
    incrementPhi(dPhi: number): this;
    /** Add `dGamma` radians to the roll (GL `increment_gamma`). */
    incrementGamma(dGamma: number): this;
    /**
     * GL `set_euler_angles(theta, phi, gamma)`, in radians; an angle left out
     * stays. These are **ManimGL's angles**: its `theta` is 0 in the plain front
     * view, where `theta` here, as in Manim CE, is -PI / 2. So this sets the
     * field `theta` to `theta - PI / 2`. `phi` and `gamma` are the same in both.
     */
    setEulerAngles({ theta, phi, gamma }?: EulerAngles): this;
    /**
     * GL `reorient(theta_degrees, phi_degrees, gamma_degrees, center, height)`:
     * {@link setEulerAngles} in **degrees**, with `center` for `frameCenter` and
     * `height` for how much of the world the frame shows from top to bottom.
     * Leave out an argument, or give null, to keep what is set. `height` sets
     * `zoom` to `frameHeight / height`; the focal distance stays, while ManimGL's
     * goes with the height.
     */
    reorient(thetaDegrees?: number | null, phiDegrees?: number | null, gammaDegrees?: number | null, center?: number[] | null, height?: number | null): this;
    setOrientation({ phi, theta, gamma, zoom, focalDistance, frameCenter }?: CameraOrientation): this;
}
export interface MoveCameraConfig {
    runTime?: number;
    rateFunc?: RateFunc;
    /** Animations to run concurrently while the camera moves. */
    addedAnims?: any[];
}
export declare class ThreeDScene extends Scene {
    camera: ThreeDCamera;
    _ambientOn: boolean;
    _ambientRate: number;
    _ambientField: string;
    _depthSort: boolean;
    _illusionOn: boolean;
    _illusionRate: number;
    _illusionTime: number;
    _illusionOriginPhi: number;
    _illusionOriginTheta: number;
    constructor(config?: SceneConfig);
    setCameraOrientation(opts?: CameraOrientation): this;
    /** ManimGL's `frame.reorient(theta, phi, gamma, center, height)`, in degrees: see {@link ThreeDCamera.reorient}. */
    reorient(thetaDegrees?: number | null, phiDegrees?: number | null, gammaDegrees?: number | null, center?: number[] | null, height?: number | null): this;
    /** Manim's default "nicely angled" 3D view (phi ~ 75deg, theta ~ -45deg). */
    setToDefaultAngledCameraOrientation(opts?: CameraOrientation): this;
    moveCamera({ phi, theta, gamma, zoom, focalDistance, frameCenter }?: CameraOrientation, { runTime, rateFunc, addedAnims }?: MoveCameraConfig): Promise<this>;
    private _moveCamera;
    /** @internal What scene.saveState() keeps of the scene besides its camera. */
    _stateFields(): Record<string, unknown>;
    beginAmbientCameraRotation({ rate, about }?: {
        rate?: number;
        about?: string;
    }): this;
    stopAmbientCameraRotation(): this;
    begin3dillusionCameraRotation({ rate, originPhi, originTheta }?: {
        rate?: number;
        originPhi?: number;
        originTheta?: number;
    }): this;
    stop3dillusionCameraRotation(): this;
    updateMobjects(dt: number): void;
    addFixedInFrameMobjects(...mobs: any[]): this;
    removeFixedInFrameMobjects(...mobs: any[]): this;
    addFixedOrientationMobjects(...mobs: any[]): this;
    removeFixedOrientationMobjects(...mobs: any[]): this;
    moveLight(pos: number[]): this;
    /** manim parity: `self.renderer.camera.light_source.move_to(p)` — a
     *  mobject-shaped proxy over setCameraLight, so ports keep their shape:
     *  `scene.lightSource.moveTo([0, 0, -3])`. */
    get lightSource(): {
        moveTo: (pos: number[]) => void;
        getCenter: () => number[];
    };
    setCameraLight(pos: number[]): this;
    enableDepthSorting(on?: boolean): this;
    private _sortByDepth;
    emitFrame(): Promise<void>;
    /** @internal */
    hashAnimations(anims: any[], kind: string, print?: Fingerprinter): string;
    /** @internal */
    protected _stateFingerprint(): string;
}
/** Options of {@link SpecialThreeDScene}. Each replaces the default for the keys it has. */
export interface SpecialThreeDSceneConfig extends SceneConfig {
    threeDAxesConfig?: ThreeDAxesConfig;
    sphereConfig?: SphereConfig;
    defaultAngledCameraPosition?: CameraOrientation;
}
/**
 * `SpecialThreeDScene` of Manim CE 0.19.0 (CE's main branch no longer has it): a {@link ThreeDScene} with a default camera position
 * and with settings for axes and spheres. A subclass can change them by setting
 * the fields, for example `sphereConfig = { radius: 1 }`.
 *
 * Not taken from CE: `cut_axes_at_radius`, which cuts the axes in pieces for
 * its painter's algorithm, and `low_quality_config`.
 */
export declare class SpecialThreeDScene extends ThreeDScene {
    /** For {@link getAxes}: thin axes with longer ticks at 0, 1 and 2. */
    threeDAxesConfig: ThreeDAxesConfig;
    /** For {@link getSphere}: radius 2 and a resolution of 24 by 48. */
    sphereConfig: SphereConfig;
    /** 70 degrees from the z-axis, theta -110 degrees. */
    defaultAngledCameraPosition: CameraOrientation;
    constructor(config?: SpecialThreeDSceneConfig);
    /** CE `get_axes()`: a `ThreeDAxes` with `threeDAxesConfig`. It is not added to the scene. */
    getAxes(): ThreeDAxes;
    /** CE `get_sphere(**kwargs)`: a `Sphere` with `sphereConfig`, and `config` over it. It is not added to the scene. */
    getSphere(config?: SphereConfig): Sphere;
    /** CE `get_default_camera_position()`: a copy of `defaultAngledCameraPosition`, in the form `moveCamera()` takes. */
    getDefaultCameraPosition(): CameraOrientation;
    /** CE `set_camera_to_default_position()`: at once; use `moveCamera(this.getDefaultCameraPosition())` to go there. */
    setCameraToDefaultPosition(): this;
}
export interface ThreeDAxesConfig {
    xRange?: number[];
    yRange?: number[];
    zRange?: number[];
    xLength?: number;
    yLength?: number;
    zLength?: number;
    axisColors?: string[];
    axisConfig?: NumberLineConfig;
    /** Per-axis overrides applied on top of `axisConfig`, same merge order as 2D Axes's identically-named config fields (ecmanim#38). */
    xAxisConfig?: NumberLineConfig;
    yAxisConfig?: NumberLineConfig;
    zAxisConfig?: NumberLineConfig;
    /**
     * CE `z_normal`: turn the ticks of the z-axis about the axis, to the angle of
     * this direction. `[0, -1, 0]`, CE's default, lays them along x, to be seen
     * from the front; without it they lie along y.
     */
    zNormal?: number[];
    [key: string]: any;
}
export declare class ThreeDAxes extends VGroup {
    xRange: number[];
    yRange: number[];
    zRange: number[];
    xLength: number;
    yLength: number;
    zLength: number;
    xAxis: NumberLine;
    yAxis: NumberLine;
    zAxis: NumberLine;
    _xUnit: number;
    _yUnit: number;
    _zUnit: number;
    constructor(config?: ThreeDAxesConfig);
    /**
     * Build one axis's number labels in WORLD space via coordsToPoint --
     * correct regardless of that axis's post-construction rotation (mirrors
     * 2D Axes's `_buildYNumbers()`). `coordIndex` selects which of
     * coordsToPoint's (x, y, z) arguments `axis`'s own range varies;
     * `worldOffset` nudges the label beside its tick rather than on top of
     * the axis line, in WORLD space (unlike the buggy pre-rotation local
     * offset this replaces).
     */
    private _buildAxisNumbers;
    _xRef(): number;
    _yRef(): number;
    _zRef(): number;
    _axisPointRaw(axis: NumberLine, v: number, dir: number[]): number[];
    coordsToPoint(x: number, y?: number, z?: number): number[];
    c2p(x: number, y?: number, z?: number): number[];
    pointToCoords(p: number[]): number[];
    p2c(p: number[]): number[];
    getAxis(index: number): NumberLine;
    getXAxis(): NumberLine;
    getYAxis(): NumberLine;
    getZAxis(): NumberLine;
    getOrigin(): number[];
    /**
     * A curve in space, in these axes' coordinates: `fn(t)` returns `[x, y, z]`.
     * As on the 2D `Axes`, `tRange` is `[min, max, step]` with 0 to a full turn
     * as its default, and values that are not finite are left out.
     */
    plotParametricCurve(fn: (t: number) => number[], { tRange, color }?: {
        tRange?: number[];
        color?: ColorLike;
    }): VMobject;
    /**
     * CE `plot(function, x_range)`: the graph y = `fn(x)`, in the xy-plane of
     * these axes. `xRange` is `[min, max, step]`; by default the x range in 200
     * steps. For z = f(x, y) see {@link ThreeDAxes.plotSurface}.
     */
    plot(fn: (x: number) => number, { xRange, color }?: {
        xRange?: number[];
        color?: ColorLike;
    }): VMobject;
    /** CE `input_to_graph_point(x, graph)`: the point of a graph of {@link ThreeDAxes.plot} at `x`. Also `i2gp`. */
    inputToGraphPoint(x: number, graph: any): number[];
    i2gp(x: number, graph: any): number[];
    /**
     * CE `plot_surface(function, u_range, v_range, colorscale, colorscale_axis=2)`:
     * the surface z = `func(x, y)` in these axes' coordinates. `uRange` and
     * `vRange` are the x and y ranges and default to the axes' own. `colorscale`
     * (a list of colours, or of `[colour, value]` pairs) colours the faces by
     * their data coordinate on `colorscaleAxis` (0 x, 1 y, 2 z), as
     * `Surface.setFillByValue` does. Other options go to `Surface`.
     */
    plotSurface(func: (x: number, y: number) => number, config?: SurfaceConfig & {
        colorscale?: Array<ColorLike | [ColorLike, number]> | null;
        colorscaleAxis?: number;
    }): Surface;
    /**
     * Labels for the three axes. A string becomes `MathTex` (white by default),
     * as on the 2D `Axes`, just past the positive end of its axis; the string is
     * also on the label's `label` property. A mobject is used as it is, centred
     * on the axis end. The labels lie in the xy-plane: use
     * `addFixedOrientationMobjects` to keep them facing the camera.
     */
    getAxisLabels(xLabel?: any, yLabel?: any, zLabel?: any): VGroup;
    /** CE `get_z_axis_label`: the z label of {@link ThreeDAxes.getAxisLabels} alone. */
    getZAxisLabel(label?: any): VMobject;
    /** Build the labels with {@link ThreeDAxes.getAxisLabels}, add them to the axes and return them. */
    addAxisLabels(xLabel?: any, yLabel?: any, zLabel?: any): VGroup;
    private _endLabel;
}
//# sourceMappingURL=three_d.d.ts.map