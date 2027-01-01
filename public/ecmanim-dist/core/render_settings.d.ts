export interface RenderSettings {
    /** The scene's params, when `options.params` was given. */
    resolvedParams?: Record<string, any>;
    pixelWidth: number;
    pixelHeight: number;
    fps: number;
    background: string;
    vectorFont?: string;
}
/**
 * `options` with what it leaves out taken from `config`: the format, the
 * transparent background, the last frame only, the animation range. What the
 * caller gave always wins. That includes a `format` against the two settings
 * that would replace it: a given format is written as a video although `config`
 * says `save_last_frame`, and a given "mp4", which has no alpha channel, stays
 * opaque although `config` says `transparent`. Throws when a value it
 * takes from `config` cannot be used, see renderConfig().
 *
 * `picture`: one frame of the whole scene is drawn, so the format, the last
 * frame and the range in `config` are not for it.
 */
export declare function fillFromConfig<T extends Record<string, any>>(options: T, picture?: boolean): T;
/**
 * `options` have been through {@link fillFromConfig}. With `transparent` a
 * background that the caller did not give keeps its colour and becomes clear,
 * as in Manim CE (#350), unless it is not opaque already.
 */
export declare function resolveRenderSettings(sceneOrConstruct: any, options: Record<string, any>): Promise<RenderSettings>;
/**
 * A Scene subclass may UPGRADE its camera in its constructor (ThreeDScene
 * swaps in a ThreeDCamera), while the renderer is bound to the camera the scene
 * was built with: without this, 3D scenes render with no projection. Points the
 * renderer at the scene's camera and gives that the size and background.
 */
export declare function adoptSceneCamera(scene: any, camera: any, size: {
    pixelWidth: number;
    pixelHeight: number;
    background: string;
}, renderer?: any): void;
//# sourceMappingURL=render_settings.d.ts.map