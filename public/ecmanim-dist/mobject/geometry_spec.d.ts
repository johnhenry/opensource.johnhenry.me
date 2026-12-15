export type Vec2 = [number, number];
export type ShapeCategory = "triangle" | "quadrilateral" | "polygon" | "solid";
export declare const TRIANGLE_TYPES: readonly ["right-triangle", "isosceles-triangle", "equilateral-triangle", "scalene-triangle", "obtuse-triangle", "acute-triangle", "triangle"];
export declare const QUAD_TYPES: readonly ["square", "rectangle", "rhombus", "parallelogram", "kite", "trapezoid", "isosceles-trapezoid", "right-trapezoid", "quadrilateral"];
export declare const POLYGON_TYPES: readonly ["regular-polygon", "polygon"];
export declare const SOLID_TYPES: readonly ["tetrahedron", "cube", "octahedron", "dodecahedron", "icosahedron", "prism", "pyramid", "cuboid"];
export declare const SHAPE_TYPES: readonly ["right-triangle", "isosceles-triangle", "equilateral-triangle", "scalene-triangle", "obtuse-triangle", "acute-triangle", "triangle", "square", "rectangle", "rhombus", "parallelogram", "kite", "trapezoid", "isosceles-trapezoid", "right-trapezoid", "quadrilateral", "regular-polygon", "polygon", "tetrahedron", "cube", "octahedron", "dodecahedron", "icosahedron", "prism", "pyramid", "cuboid"];
export type ShapeType = (typeof SHAPE_TYPES)[number];
/** Synonyms models and people use -> canonical type (lower-case keys). */
export declare const SHAPE_ALIASES: Record<string, string>;
/** Resolve a free-form type name to a canonical type (and implied params), or undefined. */
export declare function canonicalShapeType(name: unknown): {
    type: ShapeType;
    n?: number;
} | undefined;
export declare function shapeCategory(type: string): ShapeCategory;
export declare const isSolid: (type: string) => boolean;
export interface MarkOverrides {
    ticks?: boolean;
    arcs?: boolean;
    parallels?: boolean;
    rightAngles?: boolean;
}
export interface LabelSpec {
    /** true -> A, B, C...; or explicit strings. */
    vertices?: boolean | string[];
    /** true -> a,b,c (triangles) / none otherwise; array in side order; or {a,b,c} for triangles. LaTeX. */
    sides?: boolean | string[] | {
        a?: string;
        b?: string;
        c?: string;
    };
    /** true -> degrees; or explicit LaTeX strings per vertex. */
    angles?: boolean | string[];
}
/** The declarative figure spec. Which params apply depends on `type`. */
export interface ShapeSpec {
    type: ShapeType;
    a?: number;
    b?: number;
    c?: number;
    base?: number;
    height?: number;
    side?: number;
    angles?: number[];
    w?: number;
    h?: number;
    angle?: number;
    width?: number;
    top?: number;
    bottom?: number;
    base1?: number;
    base2?: number;
    offset?: number;
    n?: number;
    vertices?: Vec2[];
    d?: number;
    /** Textbook marks; `false` disables all, an object overrides individually (default per subtype). */
    marks?: boolean | MarkOverrides;
    labels?: LabelSpec;
    diagonals?: boolean;
    /** Dashed altitude (triangles, parallelograms, trapezoids). */
    altitude?: boolean;
    /** Squares on the sides of a triangle (Pythagoras). */
    squares?: boolean;
    /** Circle(s) for regular shapes. */
    circle?: "inscribed" | "circumscribed" | "both";
    /** Solids: spin in degrees per second (default 0) and view tilt in degrees. */
    spin?: number;
    tilt?: [number, number];
}
export interface NormalizedShape {
    spec: ShapeSpec;
    notes: string[];
}
/** Default params per type (also the fallback when a param is missing/invalid). */
export declare const SHAPE_DEFAULTS: Record<string, Partial<ShapeSpec>>;
/**
 * Normalise a raw spec (a string type name, or an object using common model
 * spellings) into a canonical ShapeSpec. Never throws; invalid params fall back
 * to the type's defaults with a note. `fallbackType` is used when `type` is absent.
 */
export declare function normalizeShapeSpec(raw: unknown, fallbackType?: ShapeType): NormalizedShape;
export declare const hasCircles: (type: string) => boolean;
export interface PlanarLayout {
    /** Vertex coordinates in A, B, C... order, counter-clockwise. */
    vertices: Vec2[];
    /** Vertex letters. */
    names: string[];
}
/** Planar vertices for a (planar) spec; null for solids. */
export declare function planarLayout(spec: ShapeSpec): PlanarLayout | null;
export interface MarksPlan {
    /** Congruent-side ticks: side i (vertex i -> i+1) gets `count` ticks. */
    ticks: Array<{
        side: number;
        count: number;
    }>;
    /** Congruent-angle arcs at vertex i. */
    arcs: Array<{
        vertex: number;
        count: number;
    }>;
    /** Parallel chevrons on side i; `ref` is the side whose direction all chevrons of the class point along. */
    parallels: Array<{
        side: number;
        count: number;
        ref: number;
    }>;
    rightAngles: number[];
}
/** The textbook marks of a subtype, after applying spec.marks overrides. */
export declare function marksPlan(spec: ShapeSpec): MarksPlan;
/** Vertex / edge / face counts of a solid spec (null for planar shapes). */
export declare function solidCounts(spec: ShapeSpec): {
    v: number;
    e: number;
    f: number;
} | null;
/** Canonical name of side i for this spec (triangles: a/b/c; others: the vertex pair). */
export declare function sideName(spec: ShapeSpec, i: number, n: number): string;
/** Which vertex does the altitude start from (and which side does it hit)? */
export declare function altitudeSpec(spec: ShapeSpec): {
    from: number;
    side: number;
} | null;
/** Every addressable part name of a spec, canonical form. */
export declare function shapePartNames(spec: ShapeSpec): string[];
/**
 * Resolve a user/model part name (case-insensitive except single letters,
 * `ab` = `BA` for sides, `squarec`, `right`...) to its canonical name, or
 * undefined if the spec has no such part.
 */
export declare function resolvePartName(spec: ShapeSpec, name: string): string | undefined;
//# sourceMappingURL=geometry_spec.d.ts.map