import type { NumberLineConfig, AxesConfig } from "./coordinate_systems.ts";
import type { ColorLike } from "../core/types.ts";
/** `T` without its index signature: only the keys it declares by name. */
export type ClosedOptions<T> = {
    [K in keyof T as string extends K ? never : number extends K ? never : symbol extends K ? never : K]: T[K];
};
/** Every option `NumberLine` reads, and nothing else. */
export type StrictNumberLineConfig = ClosedOptions<NumberLineConfig>;
/** Every option `Axes` reads, and nothing else. The per-axis configs are strict too. */
export type StrictAxesConfig = Omit<ClosedOptions<AxesConfig>, "axisConfig" | "xAxisConfig" | "yAxisConfig"> & {
    /** Arrow tips on both axes (default true; `axisConfig.includeTip` wins when set). */
    tips?: boolean;
    axisConfig?: StrictNumberLineConfig;
    xAxisConfig?: StrictNumberLineConfig;
    yAxisConfig?: StrictNumberLineConfig;
};
/** Every option `NumberPlane` reads, and nothing else. */
export type StrictNumberPlaneConfig = StrictAxesConfig & {
    backgroundLineStyle?: {
        color?: ColorLike;
        /** manim spelling (stroke_color); same as `color`. */
        strokeColor?: ColorLike;
        strokeWidth?: number;
        strokeOpacity?: number;
    };
    fadedLineRatio?: number;
    fadedLineStyle?: {
        color?: ColorLike;
        strokeColor?: ColorLike;
        strokeWidth?: number;
        strokeOpacity?: number;
    };
};
//# sourceMappingURL=strict_options.d.ts.map