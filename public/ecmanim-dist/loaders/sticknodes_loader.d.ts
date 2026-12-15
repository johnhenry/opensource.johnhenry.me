import { Skeleton } from "../mobject/skeleton.ts";
import type { SkeletonConfig } from "../mobject/skeleton.ts";
import type { Pose } from "../mobject/skeleton_model.ts";
import { PoseLibrary } from "../animation/pose.ts";
import type { KeyframeTrack } from "../animation/keyframe_track.ts";
export declare class StickNodesParseError extends Error {
    constructor(message: string);
}
export interface StickNodesColor {
    r: number;
    g: number;
    b: number;
    a: number;
}
export type StickNodeType = "root" | "roundedSegment" | "segment" | "circle" | "triangle" | "filledCircle" | "ellipse" | "trapezoid" | "polygon" | "unknown";
export interface StickNodeConnector {
    localX: number;
    localY: number;
    percent: number;
    percentDefault: number;
    value: number;
    method: "byPercent" | "byValue";
    reversed: boolean;
    smartStretchAncestralValue: number;
    /** Draw index of the node this connector ends on (when the file links one). */
    endDrawIndex: number | null;
}
/** One node of the figure. Angles are DEGREES, lengths/thickness file pixels. */
export interface StickNode {
    drawIndex: number;
    /** Draw index of the parent node; null for the root. */
    parent: number | null;
    type: StickNodeType;
    isStatic: boolean;
    isStretchy: boolean;
    isFloaty: boolean;
    isSmartStretch: boolean;
    doNotApplySmartStretch: boolean;
    smartStretchResetImpulse: boolean;
    useSegmentColor: boolean;
    useCircleOutline: boolean;
    circleIsHollow: boolean;
    useGradient: boolean;
    reverseGradient: boolean;
    gradientMode: "sideways" | "normal";
    useSegmentScale: boolean;
    localX: number;
    localY: number;
    scale: number;
    defaultLength: number;
    length: number;
    defaultThickness: number;
    thickness: number;
    curveRadius: number;
    curveCirculization: boolean;
    curvePolyfillPrecision: number;
    halfArc: boolean;
    rightTriangleDirection: number;
    triangleUpsideDown: boolean;
    trapezoidThicknessStart: number;
    trapezoidThicknessEnd: number;
    trapezoidTopThicknessRatio: number;
    trapezoidRoundedStart: boolean;
    trapezoidRoundedEnd: boolean;
    polygonVertices: number;
    defaultLocalAngle: number;
    localAngle: number;
    defaultAngle: number;
    color: StickNodesColor;
    gradientColor: StickNodesColor;
    outlineColor: StickNodesColor;
    angleLock: "none" | "absolute" | "relative";
    dragLocked: boolean;
    dragLockAngle: number;
    smartStretchMultiplier: number;
    connector: StickNodeConnector | null;
}
export interface StickNodesPolyfill {
    anchorDrawIndex: number;
    color: StickNodesColor;
    usePolyfillColor: boolean;
    attachedDrawIndices: number[];
}
/** Plain-data result of `parseStickNodes`. `nodes` is in file (pre-)order; `nodes[0]` is the root. */
export interface StickNodesFigure {
    version: number;
    build: number;
    /** True when the file was a zlib-wrapped little-endian stream. */
    compressed: boolean;
    /** Figure-level scale from the header (informational; not applied). */
    scale: number;
    /** Figure colour (used by nodes without their own segment colour). */
    color: StickNodesColor;
    nodes: StickNode[];
    polyfills: StickNodesPolyfill[];
    warnings: string[];
}
/**
 * Parse a Stick Nodes `.nodes` figure. Pure and synchronous: bytes in, plain
 * data out. Throws `StickNodesParseError` for malformed input. Files newer
 * than the layout this was written against, and trailing unread bytes, are
 * reported in `warnings` rather than rejected.
 */
export declare function parseStickNodes(bytes: Uint8Array): StickNodesFigure;
export interface StickNodesConfig {
    /** World units per file pixel. Default 0.01 (100 px = 1 unit). */
    unitsPerPixel?: number;
    /** Negate angles (mirror vertically). Stick Nodes' axis orientation is not
     *  specified by the format reference; the default imports angles as-is
     *  (counter-clockwise, y-up). Default false. */
    flipY?: boolean;
    /** Passed through to `Skeleton` (colour, joints, heads, ...). `color`
     *  overrides the figure colour. */
    skeleton?: Omit<SkeletonConfig, "root" | "rotation" | "scale">;
    /** Place the skeleton here (world units). Default [0, 0]. */
    root?: [number, number];
}
export interface StickNodesMeta {
    version: number;
    build: number;
    compressed: boolean;
    nodeCount: number;
    /** Bone id for each imported (non-root) node's draw index. */
    boneIdByDrawIndex: Record<number, string>;
    /** The parsed figure, for anything the Skeleton cannot carry. */
    figure: StickNodesFigure;
    /** Everything that was read but not represented (see docs/skeletal.md). */
    warnings: string[];
}
export interface StickNodesResult {
    skeleton: Skeleton;
    /** One-key `KeyframeTrack<Pose>` holding the file's pose at t = 0 (`.nodes` is a single pose). */
    track: KeyframeTrack<Pose>;
    /** `"pose"` (the saved pose) and `"default"` (the file's default angles/lengths). */
    poses: PoseLibrary;
    meta: StickNodesMeta;
}
/**
 * Import a `.nodes` figure (raw or zlib-wrapped) as a `Skeleton`. Pure of I/O:
 * read the file yourself and pass the bytes. Unrepresented features (smart
 * stretch, floaty, angle locks, connectors, polyfills, non-segment node
 * shapes, per-segment scale) are listed in `meta.warnings`, never dropped
 * silently.
 */
export declare function loadStickNodes(bytes: Uint8Array, config?: StickNodesConfig): StickNodesResult;
//# sourceMappingURL=sticknodes_loader.d.ts.map