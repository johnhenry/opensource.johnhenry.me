export interface TimelineValidationError {
    /** JSON Pointer to the offending value ("" is the document root). */
    path: string;
    message: string;
}
export interface TimelineValidationResult {
    valid: boolean;
    errors: TimelineValidationError[];
}
/**
 * Validate a parsed timeline document (schema plus checks a schema can't
 * express: unique ids, marker references that exist, keys in time order).
 *
 * @example
 * const { valid, errors } = validateTimeline(JSON.parse(text));
 */
export declare const validateTimeline: (doc: unknown) => TimelineValidationResult;
/**
 * Whether this build reads documents written at `version` (same major and,
 * while 0.x, same minor).
 *
 * @example
 * timelineVersionSatisfies("0.1.4"); // true
 */
export declare const timelineVersionSatisfies: (version: string) => boolean;
/**
 * Validate and throw an Error listing every problem.
 *
 * @example
 * assertValidTimeline(doc);
 */
export declare const assertValidTimeline: (doc: unknown) => void;
//# sourceMappingURL=validate.d.ts.map