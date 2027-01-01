import { ZBuffer } from "./zbuffer.ts";
import type { FrameEffect } from "../core/effects.ts";
import type { CameraEffectEntry, CameraEffectLike, CameraEffectOptions } from "../camera/camera_effects.ts";
import type { Ctx2D, ColorLike } from "../core/types.ts";
import type { Mobject } from "../mobject/Mobject.ts";
export interface CameraConfig {
    pixelWidth?: number;
    pixelHeight?: number;
    frameHeight?: number;
    frameWidth?: number;
    frameCenter?: number[];
    background?: ColorLike;
    zoom?: number;
    [key: string]: any;
}
export declare class Camera {
    pixelWidth: number;
    pixelHeight: number;
    frameHeight: number;
    frameWidth: number;
    frameCenter: number[];
    background: ColorLike;
    disableZBuffer?: boolean;
    flatShading?: boolean;
    focalDistance?: number;
    superSample?: number;
    frame?: any;
    zoom?: number;
    rotation?: number;
    frameEffects?: FrameEffect[];
    effects?: CameraEffectEntry[];
    effectTime?: number;
    /** Composed world-space camera offset [dx, dy] from effects. */
    effectOffset?: [number, number];
    /** Composed log-space zoom (zoom factor = exp(effectLogZoom)). */
    effectLogZoom?: number;
    /** Composed roll in radians (added to rotation / gamma). */
    effectRoll?: number;
    constructor(config?: CameraConfig);
    toPixel(p: number[]): [number, number];
    /**
     * Pixel coordinates -> world coordinates on the z = 0 plane: the inverse of
     * `toPixel()` for this 2D camera, including zoom, roll and camera effects.
     * Subclasses whose projection has no single inverse return null
     * (`ThreeDCamera`, which has `rayFromPixel()` instead, and `MappingCamera`).
     */
    fromPixel(pixel: number[]): [number, number, number] | null;
    strokeScale(): number;
    /**
     * Register a camera motion effect (CameraShake, Handheld, CameraImpact,
     * ZoomPulse, or any `(t) => {dx, dy, roll, logZoom}` function). Effects are
     * evaluated from absolute scene time; they never touch `frameCenter`.
     */
    addEffect(fx: CameraEffectLike, opts?: CameraEffectOptions): this;
    /** Remove a previously added effect (by the object/function passed to addEffect). */
    removeEffect(fx: CameraEffectLike): this;
    clearEffects(): this;
    /** Evaluate all effects at absolute scene time `t` (Scene calls this each
     *  frame). A no-op for a camera that has no effects. */
    setEffectTime(t: number): void;
    /** Cache-key description of the registered effects ("" when none). */
    effectsFingerprint(): string;
    preRender(): void;
}
export interface Camera {
    projectionDepth?(p: number[]): number;
}
export interface CanvasRendererOptions {
    /** Synchronous offscreen-canvas factory. Browsers don't need this
     *  (OffscreenCanvas / a detached <canvas> is used automatically); Node
     *  callers pass @napi-rs/canvas's createCanvas here -- it can only be
     *  reached via an async import, so the renderer can't fetch it itself.
     *  Enables the effects pipeline's offscreen compositing and makes
     *  cacheStatic() work under Node. */
    createCanvas?: (w: number, h: number) => any;
}
export declare class CanvasRenderer {
    ctx: Ctx2D;
    camera: Camera;
    _zb?: ZBuffer;
    private _staticCache;
    private _createCanvas?;
    private _sceneMobjects?;
    private _noiseTiles;
    constructor(ctx: Ctx2D, camera: Camera, opts?: CanvasRendererOptions);
    private _makeOffscreen;
    private _fullFramePool;
    private _poolW;
    private _poolH;
    private _borrowFullFrame;
    private _releaseFullFrame;
    clear(): void;
    private _dashBudget;
    renderScene(mobjects: any[]): void;
    private _renderScene;
    private _compositeFrame;
    private _drawFrameOverlays;
    /** SceneRenderer-shaped alias for renderScene(), satisfying the shared
     *  interface in scene_renderer.ts. Purely delegating -- renderScene()
     *  remains the primary, unchanged public method. */
    renderFrame(mobjects: Mobject[]): void;
    renderScene3D(mobjects: any[]): void;
    private _renderScene3D;
    _drawFixed(mob: any, fixedInFrame: boolean, center?: number[]): void;
    _projectVertex(p: number[]): {
        x: number;
        y: number;
        z: number;
        r?: number;
        g?: number;
        b?: number;
    };
    _flatten(mob: any): number[][][];
    _rasterMobject(mob: any): void;
    private _warnedLights;
    _warnLight(light: any): void;
    renderMobjects(mobjects: any[]): void;
    private _warnedShaderTypes;
    private _warnShader;
    drawCompositeGroup(group: any): void;
    drawZoomedDisplay(mob: any): void;
    private _fingerprintMobject;
    private _cameraFingerprint;
    private _pixelBBox;
    private _renderToOffscreen;
    private _drawCachedVMobject;
    private _buildEffectFilter;
    private _drawWithEffects;
    private _noiseTile;
    drawImage(mob: any): void;
    drawDotCloud(mob: any): void;
    drawParticles(mob: any): void;
    private _softSprites;
    private _drawSoftParticle;
    drawText(mob: any): void;
    tracePath(mob: any, proportion?: number, startProportion?: number, close?: boolean): void;
    private _gradientMatrix;
    _buildGradient(mob: any, alpha: number): CanvasGradient | null;
    drawVMobject(mob: any): void;
    private _strokeOutline;
}
//# sourceMappingURL=CanvasRenderer.d.ts.map