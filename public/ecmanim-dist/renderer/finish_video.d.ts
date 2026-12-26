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
//# sourceMappingURL=finish_video.d.ts.map