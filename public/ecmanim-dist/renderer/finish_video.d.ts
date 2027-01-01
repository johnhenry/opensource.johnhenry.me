import type { Scene } from "../scene/Scene.ts";
import type { WatermarkConfig } from "../core/watermark.ts";
/**
 * In this order; the watermark is not in the section files. `flattened`: the
 * frames were blended over the background (frameEncoding().flatten).
 */
export declare function addSoundAndSections(scene: Scene, outPath: string, options: {
    format: string;
    saveSections: boolean;
    watermark?: WatermarkConfig;
    flattened: boolean;
    verbose: boolean;
}): Promise<void>;
/**
 * @internal The ffmpeg filters that delay, scale and mix the sounds. Input 0 is
 * the video, and the sounds follow it.
 *
 * `all=1` delays every channel. A list of delays leaves the channels after it
 * where they are, so a 5.1 sound was heard from the start as well (#480).
 *
 * `adelay` may send its silence before it has read any sound. That silence then
 * has no time, or one far below zero, and all of the sound track but its last
 * bit was lost, now and then, with exit code 0 (#461). `asetpts` gives such
 * silence its time: the number of samples before it.
 */
export declare function soundFilters(sounds: any[]): {
    filter: string;
    label: string;
};
//# sourceMappingURL=finish_video.d.ts.map