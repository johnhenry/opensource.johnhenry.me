/**
 * Emit a one-time `console.warn` for a deprecated API. Repeated calls with the
 * same `id` are silent, so it is safe to call from hot paths. Isomorphic: no
 * Node-only APIs.
 *
 * @param id Stable identifier for the deprecated thing (the dedupe key).
 * @param message What to do instead, e.g. "Use newName() instead."
 */
export declare function deprecate(id: string, message: string): void;
/** @internal Test-only: forget which ids have warned. Not part of the public API. */
export declare function _resetDeprecations(): void;
//# sourceMappingURL=deprecate.d.ts.map