import { Polygon } from "../mobject/geometry.ts";
import type { Rect } from "./geometry.ts";
import type { CameraLike } from "./spaces.ts";
export interface OutlineStyle {
    color: string;
    strokeWidth: number;
    opacity?: number;
}
/** The world-space (z = 0) corners of a camera-space rectangle, or null when it cannot be mapped (a degenerate camera). */
export declare function cameraRectToWorld(rect: Rect, camera: CameraLike | null | undefined): number[][] | null;
/** The world-space position of a camera-space point (z = 0), or null. */
export declare function cameraPointToWorld(p: {
    x: number;
    y: number;
}, camera: CameraLike | null | undefined): number[] | null;
/** An outline of a camera-space rectangle, placed where the camera will draw it. Null when it cannot be mapped. */
export declare function outlineRect(rect: Rect, camera: CameraLike | null | undefined, style: OutlineStyle): Polygon | null;
//# sourceMappingURL=overlay_util.d.ts.map