import { ImageMobject } from "./image_mobject.ts";
import type { ImageMobjectConfig } from "./image_mobject.ts";
import type { VideoFrameProvider } from "./video_mobject.ts";
import type { TimeRef } from "../timeline/markers.ts";
/** Where an outside asset came from, so it can be found, credited and reused. */
export interface MediaProvenance {
    /** Service or tool that made it, e.g. a video-generation API. */
    generator?: string;
    model?: string;
    modelVersion?: string;
    prompt?: string;
    negativePrompt?: string;
    seed?: number | string;
    /** Licence or terms the output is under. */
    licence?: string;
    /** ISO 8601 date-time. */
    createdAt?: string;
    /** Hashes of assets this one was made from. */
    parents?: string[];
    extra?: Record<string, unknown>;
}
/** Description of the file a MediaLayer shows, written into the timeline. */
export interface MediaSourceInfo {
    uri?: string;
    /** "sha256:<64 hex>" content hash. */
    hash?: string;
    kind?: "image" | "video";
    width?: number;
    height?: number;
    /** Source length in seconds (video). */
    duration?: number;
    provenance?: MediaProvenance;
}
export interface MediaLayerConfig extends ImageMobjectConfig {
    /** Composition time at which the source's in-point plays: seconds, a marker
     *  id ("beat:9", "section:chorus") or { marker, offset }. Default 0. */
    at?: TimeRef;
    /** Seconds added to `at`. */
    offset?: number;
    /** Composition time after which the layer is no longer shown (inclusive). */
    until?: TimeRef;
    /** Source in-point in seconds (default 0). */
    in?: number;
    /** Source out-point in seconds (default: the clip's duration). */
    out?: number;
    /** Playback rate (default 1). */
    rate?: number;
    /** Loop [in, out) instead of stopping at out (default false). */
    loop?: boolean;
    /** Past `out` (not looping): keep showing the last frame ("hold", default)
     *  or disappear ("hide"). */
    afterEnd?: "hold" | "hide";
    /** File description and provenance, written to the timeline. */
    source?: MediaSourceInfo;
}
/**
 * A still image or video clip shown on the scene clock.
 *
 * @example
 * // Node: load a generated clip and start it on beat 9.
 * const clip = await loadMedia("assets/sky.mp4", {
 *   at: "beat:9", height: 8,
 *   provenance: { generator: "video-api", model: "m-2", prompt: "storm clouds", seed: 7 },
 * });
 * this.add(clip);
 */
export declare class MediaLayer extends ImageMobject {
    _isMediaLayer: boolean;
    /** Frame source for a video; null for a still image. */
    provider: VideoFrameProvider | null;
    /** The still image (or the in-point frame) used when nothing else applies. */
    still: any;
    at: TimeRef;
    offset: number;
    until: TimeRef | null;
    in: number;
    out: number;
    rate: number;
    loop: boolean;
    afterEnd: "hold" | "hide";
    source: MediaSourceInfo;
    /** Scene time of the last tick (also keys the partial-movie cache). */
    _sceneTime: number;
    /** Composition time the in-point plays at, resolved on the last tick. */
    _startTime: number | null;
    _showing: boolean;
    _sourceTime: number;
    constructor(media: VideoFrameProvider | any, config?: MediaLayerConfig);
    /** Composition time at which the in-point plays, given a scene (for markers). */
    startTime(scene?: {
        resolveTime(ref: TimeRef, offset?: number): number;
    }): number;
    /** Length of the source span at the current rate, in composition seconds. */
    get playDuration(): number;
    /** Source time (seconds) shown at composition time `t`, or null when the
     *  layer isn't on screen then. */
    sourceTimeAtSceneTime(t: number, start: number, untilT: number | null): number | null;
    /** Show the frame for composition time `t`. Called by the Scene each tick. */
    setSceneTime(t: number, scene?: {
        resolveTime(ref: TimeRef, offset?: number): number;
    }): this;
    /** Whether the layer was on screen at the last tick. */
    isShowing(): boolean;
    /** Source time shown at the last tick (recorded as the `sourceTime` track). */
    sourceTimeAt(): number | undefined;
    /** The `source` block of this layer in the timeline JSON. */
    timelineSource(): Record<string, unknown>;
    update(dt: number): this;
    dispose(): void;
}
//# sourceMappingURL=media_layer.d.ts.map