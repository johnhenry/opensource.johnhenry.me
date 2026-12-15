import { VGroup } from "../mobject/VMobject.ts";
export interface DiagramNode {
    id: string;
    label: string;
}
export interface DiagramEdge {
    from: string;
    to: string;
    label?: string;
}
export interface DiagramGraph {
    nodes: DiagramNode[];
    edges: DiagramEdge[];
}
/**
 * Parse a small diagram DSL. Supported per line:
 *   A                      a bare node
 *   A[Label text]          a node with a label
 *   A --> B                an edge
 *   A -- label --> B       a labeled edge
 * Node ids are auto-created on first use. Blank lines / `//` comments ignored.
 */
export declare function parseDiagram(dsl: string): DiagramGraph;
/** Default node box size (world units); boxes never shrink below this. */
export declare const DIAGRAM_NODE_WIDTH = 1.8;
export declare const DIAGRAM_NODE_HEIGHT = 0.9;
/** Box size of a node: the default size, grown to fit its label plus padding. */
export interface DiagramNodeSize {
    width: number;
    height: number;
}
/**
 * Size each node's box so its label fits. Uses `estimateTextSize` (character
 * count x fontSize x 0.55 per line), the same backend-independent estimate
 * RasterText uses for its own bounds, so Node, Canvas-2D and WebGL agree. A
 * label that already fits within the default 1.8 x 0.9 box (with padding)
 * leaves the box at exactly the default size.
 */
export declare function measureDiagramNodes(graph: DiagramGraph, fontSize?: number): Map<string, DiagramNodeSize>;
export interface LayoutOptions {
    /** Horizontal spacing between layers (default 3). */
    layerGap?: number;
    /** Vertical spacing between nodes in a layer (default 1.6). */
    nodeGap?: number;
    /** "layered" (default, left→right by depth) or "circular". */
    algorithm?: "layered" | "circular";
    /**
     * Per-node box sizes (see `measureDiagramNodes`). When given, spacing grows
     * so wider/taller boxes don't collide; gaps that already suffice, and any
     * layout where every node is the default size, are left exactly as-is.
     * Omitted (default): sizes are ignored, i.e. the historical layout.
     */
    nodeSizes?: Map<string, DiagramNodeSize>;
}
/** Deterministic layout → node id → [x, y, 0]. */
export declare function layoutDiagram(graph: DiagramGraph, opts?: LayoutOptions): Map<string, number[]>;
export interface BoardOptions extends LayoutOptions {
    nodeColor?: string;
    edgeColor?: string;
    textColor?: string;
    fontSize?: number;
}
/** Build a board: a VGroup of node + edge mobjects, each tagged with a `matchId`. */
export declare function buildBoard(graph: DiagramGraph, opts?: BoardOptions): VGroup;
/** Convenience: parse DSL and build a board in one call. */
export declare function diagram(dsl: string, opts?: BoardOptions): VGroup;
//# sourceMappingURL=diagram.d.ts.map