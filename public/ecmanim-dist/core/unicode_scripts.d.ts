/** True if `src` contains any Unicode super/subscript character handled here. */
export declare function hasUnicodeScripts(src: string): boolean;
/**
 * Convert Unicode superscripts/subscripts to TeX `^{…}` / `_{…}`, merging
 * consecutive runs (`x²³` -> `x^{23}`, `x₁₂` -> `x_{12}`). Input without such
 * characters is returned as the identical string. Pure.
 */
export declare function normalizeUnicodeScripts(src: string): string;
//# sourceMappingURL=unicode_scripts.d.ts.map