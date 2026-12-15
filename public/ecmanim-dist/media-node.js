// Node loader for MediaLayer: reads a still image or video clip from disk,
// hashes it (sha256, recorded in the timeline so the asset can be found and
// reused instead of regenerated), and wraps it in a MediaLayer.
/// <reference types="node" />
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { extname, resolve } from "node:path";
import { MediaLayer } from "./mobject/media_layer.js";
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".webp", ".avif", ".bmp", ".gif", ".svg"]);
const VIDEO_EXT = new Set([".mp4", ".mov", ".m4v", ".webm", ".mkv", ".avi"]);
/** "sha256:<hex>" of a file's bytes. */
export function hashFile(path) {
    return "sha256:" + createHash("sha256").update(readFileSync(path)).digest("hex");
}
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
export async function loadMedia(path, options = {}) {
    const abs = resolve(path);
    const ext = extname(abs).toLowerCase();
    const kind = options.kind ?? (VIDEO_EXT.has(ext) ? "video" : IMAGE_EXT.has(ext) ? "image" : undefined);
    if (!kind)
        throw new Error(`loadMedia: can't tell whether ${path} is an image or a video; pass { kind }`);
    const hash = hashFile(abs);
    const { kind: _k, provenance, uri, fps, scale, cacheDir, verbose, ...layerConfig } = options;
    const source = {
        uri: uri ?? path,
        hash,
        kind,
        ...(provenance ? { provenance } : {}),
        ...(options.source ?? {}),
    };
    if (kind === "image") {
        const { loadImage } = await import("@napi-rs/canvas");
        const img = await loadImage(readFileSync(abs));
        return new MediaLayer(img, { ...layerConfig, source });
    }
    const { loadVideo } = await import("./video-node.js");
    const video = await loadVideo(abs, { fps: fps ?? 30, scale, cacheDir, verbose });
    return new MediaLayer(video.provider, { ...layerConfig, source });
}
//# sourceMappingURL=media-node.js.map