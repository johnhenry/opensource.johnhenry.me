export declare function resolveFontPath(pattern?: string): string | null;
export declare function loadVectorFontSync(pattern?: string): any;
export declare function loadVectorFont(pattern?: string): Promise<any>;
/** One queued canvas registration. Plain data, so it can cross into a worker. */
export interface RegisteredFontEntry {
    family: string;
    path?: string;
    bytes?: Uint8Array; /** Hash of the font bytes, for the partial-cache key. */
    digest?: string;
}
/**
 * Register a font under a family name for vector text and for the canvas.
 * `source` is a font file path, font bytes (`ArrayBuffer` / typed array) or an
 * already parsed opentype.js font. A parsed font that does not carry its bytes
 * cannot be given to the canvas: it is registered for vector text only.
 * Synchronous (a path is read with `readFileSync`). Node-only.
 */
export declare function registerFontSync(source: any, family: string): any;
/**
 * Async form of {@link registerFontSync}; additionally accepts an `http(s):`
 * URL, which is fetched. Resolves to the parsed font.
 */
export declare function registerFont(source: any, family: string): Promise<any>;
/** The queued canvas registrations (copies), e.g. to hand to a worker thread. */
export declare function registeredFontEntries(): RegisteredFontEntry[];
/**
 * Partial-cache salt for the registered families: raster text is cached by
 * family NAME, so the same name with another font file must not reuse a cached
 * segment. Empty when nothing is registered, so existing caches still hit.
 */
export declare function registeredFontsCacheSalt(): string;
/** The font files registered for the families in `font`, for the cache key of a text; "" when there are none. */
export declare function registeredFontDigests(font: string): string;
/** The files of the `fonts` option of a render, for the partial-cache key; "" without any. */
export declare function fontOptionCacheSalt(fonts?: Array<{
    path: string;
    name: string;
}>): string;
/** Re-create registrations made in another thread (see {@link registeredFontEntries}). */
export declare function restoreRegisteredFonts(entries: RegisteredFontEntry[] | undefined): void;
/**
 * Register every queued family with a canvas `GlobalFonts` (each entry once per
 * `GlobalFonts` object). Returns how many were registered by this call.
 */
export declare function applyRegisteredFonts(GlobalFonts: any): number;
export declare function autoRegisterFonts(GlobalFonts: any, opts?: {
    alias?: string;
    force?: boolean;
}): boolean;
//# sourceMappingURL=fonts-node.d.ts.map