import { Camera } from "../renderer/CanvasRenderer.ts";
import type { CameraConfig } from "../renderer/CanvasRenderer.ts";
export interface MappingCameraConfig extends CameraConfig {
    mappingFunc?: (p: number[]) => number[];
    allowedTransformClasses?: any[];
    minNumCurves?: number;
}
export declare class MappingCamera extends Camera {
    mappingFunc: (p: number[]) => number[];
    allowedTransformClasses: any[];
    minNumCurves: number;
    constructor(config?: MappingCameraConfig);
    toPixel(p: number[]): [number, number];
    /** `mappingFunc` has no known inverse, so a pixel cannot be mapped back. */
    fromPixel(_pixel: number[]): [number, number, number] | null;
}
//# sourceMappingURL=mapping_camera.d.ts.map