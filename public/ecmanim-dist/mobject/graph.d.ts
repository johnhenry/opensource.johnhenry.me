import { VMobject } from "./VMobject.ts";
import { Mobject } from "./Mobject.ts";
export type VertexId = any;
export type EdgeTuple = [VertexId, VertexId];
export type LayoutName = "spring" | "circular" | "random" | "planar" | "shell" | "spiral" | "partite" | "tree" | "spectral" | "kamada_kawai";
/** A layout of your own. It returns where each vertex goes, by its id, with `scale` applied already. */
export type LayoutFunction = (vertices: VertexId[], edges: EdgeTuple[], scale: number | number[], config: Record<string, any>) => Record<string, number[]> | Map<VertexId, number[]>;
/** What `Graph.from()` reads: the form that d3 and the node-link form of networkx have. */
export interface GraphData {
    nodes: Array<{
        id: VertexId;
    } | string | number>;
    edges?: Array<EdgeTuple | {
        source: VertexId;
        target: VertexId;
    }>;
    /** d3's name for `edges`. */
    links?: Array<EdgeTuple | {
        source: VertexId;
        target: VertexId;
    }>;
}
export interface GraphConfig {
    /**
     * Layout algorithm name, an explicit { id: [x, y, z] } position dict, or a function.
     * `"planar"` is an alias of `"spring"` (no planar embedding is computed) and
     * `"shell"` without `layout_config.nlist` is `"circular"`.
     */
    layout?: LayoutName | Record<string, number[]> | LayoutFunction;
    /** Scale applied to the computed layout, one number or one for each axis. Default 2. */
    layout_scale?: number | number[];
    /**
     * Extra parameters forwarded to the layout function: `seed` (spring, random),
     * `iterations` and `k` (spring), and for `"shell"` `nlist` (an array of
     * arrays of vertex ids, one per ring, innermost first) with an optional
     * `rotate` (radians each ring is turned from the one inside it; default
     * pi / number of rings). Without `nlist`, `"shell"` is the circular layout.
     * `"tree"`: `root_vertex`, `vertex_spacing` ([x, y], in place of the scale) and
     * `orientation` ("down" or "up"). `"partite"`: `partitions` and `align`
     * ("vertical" or "horizontal"). `"spiral"`: `resolution` and `equidistant`.
     * `"kamada_kawai"`: `dist`, the wanted distances, as { u: { v: number } }.
     */
    layout_config?: Record<string, any>;
    /** Constructor used for each vertex mobject. Default Dot. */
    vertex_type?: new (...args: any[]) => Mobject;
    /** Per-vertex or global config passed to the vertex constructor. */
    vertex_config?: Record<string, any>;
    /** Constructor used for each edge mobject. Default Line / Arrow. */
    edge_type?: new (...args: any[]) => any;
    /** Per-edge or global config passed to the edge constructor. */
    edge_config?: Record<string, any>;
    /** `true` for auto integer labels, or a { id: string|Mobject } dict. */
    labels?: boolean | Record<string, string | Mobject>;
}
export declare class GenericGraph extends VMobject {
    /** Map of String(id) -> vertex mobject. */
    vertices: Map<string, Mobject>;
    /** Map of "u,v" (String) -> edge mobject. */
    edges: Map<string, any>;
    _vertexIds: VertexId[];
    _edgeTuples: EdgeTuple[];
    _layout: Record<string, number[]>;
    _layoutScale: number | number[];
    _config: GraphConfig;
    _directed: boolean;
    _labelsById: Map<string, Mobject>;
    constructor(vertices?: VertexId[], edges?: EdgeTuple[], config?: GraphConfig, directed?: boolean);
    static edgeKey(u: VertexId, v: VertexId): string;
    _position(id: VertexId): number[];
    _buildVertex(id: VertexId): Mobject;
    _makeEdge(u: VertexId, v: VertexId): any;
    private _edgeConfig;
    /**
     * Where an edge starts and ends: in the middle of the vertices. In a directed graph where the line between the
     * middles leaves the one vertex and comes to the other, labels included, since an arrow's tip would be below the
     * vertex otherwise. `buff` is cut off there, if there is room for it.
     */
    private _edgeEnds;
    _buildEdge(u: VertexId, v: VertexId): any;
    /**
     * Move the vertices to another layout, and the edges with them: Manim's
     * `change_layout()`. Animated with `graph.animate.changeLayout("circular")`.
     * `layout_scale` is 2 unless it is given, as for a new graph.
     */
    changeLayout(layout?: NonNullable<GraphConfig["layout"]>, config?: Pick<GraphConfig, "layout_scale" | "layout_config">): this;
    /** Lay every edge again between its vertices: from middle to middle, and an arrow from outline to outline. */
    updateEdges(): this;
    _centerOfKey(key: string): number[];
    /** Add one or more vertices (with optional positions in layout_config.positions). */
    addVertices(...ids: VertexId[]): Mobject[];
    /** Remove vertices and any incident edges. */
    removeVertices(...ids: VertexId[]): this;
    /** Add one or more edges given as [u, v] pairs. */
    addEdges(...edges: EdgeTuple[]): any[];
    /** Remove one or more edges given as [u, v] pairs. */
    removeEdges(...edges: EdgeTuple[]): this;
    /** All vertex mobjects, in insertion order. */
    getVertexMobjects(): Mobject[];
    /** All edge mobjects, in insertion order. */
    getEdgeMobjects(): any[];
    /** The vertex mobject for a given id (manim's Graph.__getitem__). */
    getVertex(id: VertexId): Mobject | undefined;
    /** Convenience alias mirroring Python's `graph[id]`. */
    __getitem__(id: VertexId): Mobject | undefined;
    /** The edge mobject for a given [u, v] pair. */
    getEdge(u: VertexId, v: VertexId): any;
    /** Attach updateEdges as a per-frame updater so edges track moving vertices. */
    addEdgeUpdater(): this;
}
/** Undirected graph (edges are Lines by default). */
export declare class Graph extends GenericGraph {
    constructor(vertices?: VertexId[], edges?: EdgeTuple[], config?: GraphConfig);
    /** A graph from data: `{ nodes: [{ id }], links: [{ source, target }] }`, as d3 has it and as networkx writes it. */
    static from(data: GraphData, config?: GraphConfig): Graph;
}
/** Directed graph (edges are Arrows by default). */
export declare class DiGraph extends GenericGraph {
    constructor(vertices?: VertexId[], edges?: EdgeTuple[], config?: GraphConfig);
    /** A graph from data: `{ nodes: [{ id }], links: [{ source, target }] }`, as d3 has it and as networkx writes it. */
    static from(data: GraphData, config?: GraphConfig): DiGraph;
}
export default Graph;
//# sourceMappingURL=graph.d.ts.map