import { MediaLayer } from "./mobject/media_layer.ts";
import type { MediaLayerConfig, MediaProvenance } from "./mobject/media_layer.ts";
export interface LoadMediaOptions extends MediaLayerConfig {
    /** Force the kind instead of guessing from the extension. */
    kind?: "image" | "video";
    /** Provenance of a generated asset (prompt, seed, model, licence, ...). */
    provenance?: MediaProvenance;
    /** URI written to the timeline (default: the path as given). */
    uri?: string;
    /** Video decode fps (default: the scene's usual 30; match your render fps). */
    fps?: number;
    /** Downscale video frames to [w,h] or a width, to bound memory. */
    scale?: [number, number] | number;
    /** Frame cache directory for video decoding. */
    cacheDir?: string;
    verbose?: boolean;
}
/** "sha256:<hex>" of a file's bytes. */
export declare function hashFile(path: string): string;
/**
 * Load an image or video file as a MediaLayer, with its sha256 hash and any
 * provenance recorded for the timeline.
 *
 * Video frames are decoded up front (see loadVideo()): bound memory with
 * `fps` and `scale`.
 *
 * @example
 * const clip = await loadMedia("assets/storm.mp4", {
 *   at: "section:chorus", height: 8, fps: 30,
 *   provenance: { generator: "video-api", model: "m-2", prompt: "storm over a city", seed: 42 },
 * });
 * scene.add(clip);
 */
export declare function loadMedia(path: string, options?: LoadMediaOptions): Promise<MediaLayer>;
//# sourceMappingURL=media-node.d.ts.map