/** A named point in time, in seconds of scene clock. */
export interface Marker {
    id: string;
    t: number;
    /** Optional human label (e.g. the word text for `word:N`). */
    label?: string;
}
/** The namespaces the pipeline uses by convention; any lowercase namespace is accepted. */
export declare const MARKER_NAMESPACES: readonly ["beat", "bar", "section", "word", "cue"];
/** `namespace:name`: lowercase namespace, then any non-space name. */
export declare const MARKER_ID_PATTERN: RegExp;
/**
 * A time reference: seconds, a marker id, or a marker id plus an offset in
 * seconds. Used by play()'s `at` / `until` and by timeline.json time ranges.
 */
export type TimeRef = number | string | {
    marker: string;
    offset?: number;
};
export declare function isMarkerId(id: unknown): id is string;
/**
 * A marker sidecar, as written by an audio-analysis step. Every field is
 * optional; the shorthand lists are numbered from 1 in time order.
 *
 * ```json
 * { "beats": [0.48, 0.98, 1.47], "bars": [0.48, 2.45],
 *   "sections": [{ "name": "verse", "t": 0.48 }],
 *   "words": [{ "t": 1.02, "text": "hello" }],
 *   "cues": [{ "name": "door-slam", "t": 3.2 }],
 *   "markers": [{ "id": "cue:flash", "t": 4.0 }] }
 * ```
 */
export interface MarkerSidecar {
    markers?: Marker[];
    beats?: number[];
    bars?: number[];
    sections?: Array<{
        name: string;
        t: number;
    }>;
    words?: Array<{
        t: number;
        text?: string;
    }>;
    cues?: Array<{
        name: string;
        t: number;
    }>;
}
/** Expand a sidecar (or a plain marker list) into markers. */
export declare function markersFromSidecar(input: MarkerSidecar | Marker[]): Marker[];
/** An ordered, id-unique set of markers with time resolution. */
export declare class MarkerTable {
    private _byId;
    constructor(markers?: Marker[]);
    /** Add (or move) a marker. Returns the table. */
    add(id: string, t: number, label?: string): this;
    /** Add many markers from a list or a sidecar object. */
    addAll(input: MarkerSidecar | Marker[]): this;
    has(id: string): boolean;
    get(id: string): Marker | undefined;
    get size(): number;
    /** All markers, sorted by time (then id). */
    list(): Marker[];
    /** Time of marker `id` in seconds; throws a clear error for an unknown id. */
    time(id: string): number;
    /** Resolve a time reference (seconds, marker id, or {marker, offset}) to seconds. */
    resolve(ref: TimeRef): number;
}
//# sourceMappingURL=markers.d.ts.map