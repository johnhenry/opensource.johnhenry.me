import type { Quality } from "./constants.ts";
/** The preset called `name`, or undefined (with a warning, once per name) when there is none. */
export declare function findQuality(name: string | undefined): Quality | undefined;
/** The preset called `name`, or `medium`. */
export declare function qualityOrMedium(name?: string): Quality;
//# sourceMappingURL=quality.d.ts.map