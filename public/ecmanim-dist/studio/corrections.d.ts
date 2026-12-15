import type { Mobject } from "../mobject/Mobject.ts";
import { VGroup } from "../mobject/VMobject.ts";
import type { CameraLike, FailureCategory, InspectOptions, InspectProblem, InspectReport, PlacementPlan, PlacementSolver, Rect } from "../measure/index.ts";
export interface CorrectionOptions {
    /** The scene's top-level mobjects, or a function returning them (read at every refresh). */
    mobjects: ReadonlyArray<Mobject> | (() => ReadonlyArray<Mobject>);
    /** The camera the frame is drawn with. Used to measure, and to place the overlay where that camera draws it. */
    camera?: CameraLike | null;
    time?: number | null;
    frameIndex?: number | null;
    /** The optional correction provider: any placement solver (Constrain-style adapters included). Omit it and only inspection runs. */
    provider?: PlacementSolver | null;
    safeArea?: Rect;
    /** Passed to every inspection (thresholds, suppressions, intentional overlaps). */
    inspect?: InspectOptions;
    /** Override object IDs. */
    ids?: (m: Mobject) => string;
}
export type Fail = {
    ok: false;
    reason: string;
    category: FailureCategory;
    detail?: unknown;
    message?: string;
};
export interface DiagnosticView {
    key: string;
    check: InspectProblem["check"];
    severity: InspectProblem["severity"];
    message: string;
    objects: Array<{
        id: string;
        name: string;
        source: string | null;
        pinned: boolean;
        excluded: boolean;
        movable: boolean;
    }>;
    bounds: Rect[];
    time: number | null;
    frame: number | null;
    threshold: number;
    evidence: InspectProblem["evidence"];
    dismissed: boolean;
}
export interface DiagnosticDetail extends DiagnosticView {
    /** Camera-space anchors of each object (center, edges, corners), so a reader sees what a proposal is relative to. */
    anchors: Record<string, Record<string, {
        x: number;
        y: number;
    }>>;
    /** The policies in force: thresholds, safe area, suppressions, whether a provider is installed. */
    policies: {
        threshold: number;
        safeArea: Rect | null;
        suppressions: number;
        provider: boolean;
    };
    /** The proposal that would move these objects, when there is one. */
    proposals: ProposalView[];
}
export interface ProposalView {
    id: string;
    name: string;
    from: Rect;
    to: Rect;
    delta: {
        dx: number;
        dy: number;
    };
}
export type CorrectionState = "idle" | "proposed" | "unavailable";
export type PointSnapshot = Array<{
    mobject: Mobject;
    points: number[][];
}>;
export interface HistoryEntry {
    /** `accept` (also accept-all) or `reset`; every one is a single undoable step. */
    kind: "accept" | "reset";
    ids: string[];
    /** World-space centers before and after, by id. */
    before: Record<string, number[]>;
    after: Record<string, number[]>;
    /** Exact point snapshots (undo and redo restore these bit for bit, not by moving back). */
    beforePoints: PointSnapshot;
    afterPoints: PointSnapshot;
    /** The session's authored centers before and after this step, so undo and redo put them back too. */
    authoredBefore: Record<string, number[]>;
    authoredAfter: Record<string, number[]>;
}
export interface OverlayOptions {
    authored?: boolean;
    proposed?: boolean;
    arrows?: boolean;
}
export type ActionResult = {
    ok: true;
} | Fail;
export interface CorrectionSession {
    /** Re-measure and recompute the diagnostics and proposals. Pins, exclusions, dismissals and history are kept. */
    refresh(): void;
    readonly report: InspectReport;
    readonly diagnostics: ReadonlyArray<DiagnosticView>;
    readonly provider: boolean;
    /** True once the scene, a text's font/content/style, or a shape's geometry/style has changed since the last refresh. Proposals are then not accepted. */
    readonly stale: boolean;
    readonly selected: string | null;
    select(key: string | null): DiagnosticDetail | null;
    /** The selected diagnostic's detail (bounds, anchors, source, policies, proposals), or null. */
    readonly detail: DiagnosticDetail | null;
    /** Move the selection (keyboard navigation). Wraps around. */
    next(): string | null;
    prev(): string | null;
    /** The current proposal: side-effect free; `null` when no provider is installed. */
    readonly plan: PlacementPlan | null;
    readonly proposals: ReadonlyArray<ProposalView>;
    /** The reason the provider's plan was rejected, when it was. */
    readonly planFailure: Fail | null;
    /** Diagnostics that would remain after applying every proposal (the provider's own `after` check). */
    readonly unresolvedAfter: ReadonlyArray<string>;
    /** Pin: the object stays where it is and the others are placed around it. `unknown-target` for an ID that is not in the scene. */
    pin(id: string): ActionResult;
    unpin(id: string): ActionResult;
    /** Exclude: the object is never moved and is not an obstacle the provider is told about. */
    exclude(id: string): ActionResult;
    reinclude(id: string): ActionResult;
    dismiss(key: string): void;
    undismiss(key: string): void;
    isPinned(id: string): boolean;
    isExcluded(id: string): boolean;
    /** Apply the proposals for these object IDs (default: the selected diagnostic's). Re-plans for just those, validated. */
    accept(ids?: ReadonlyArray<string>): {
        ok: true;
        ids: string[];
        remaining: string[];
    } | Fail;
    /**
     * Apply as many proposals as are compatible with each other. Greedy, in report order: if applying every proposal
     * together is rejected, each object is tried in the order the diagnostics list them and kept when the set so far
     * plus that object still yields a valid plan; the rest are returned as `skipped`. It is not a maximum set: a
     * different order can keep a different (even larger) one.
     */
    acceptAllCompatible(): {
        ok: true;
        ids: string[];
        skipped: string[];
        remaining: string[];
    } | Fail;
    /** Return every accepted object to its authored position, keeping hand edits made since. One undoable step. */
    reset(): {
        ok: true;
        ids: string[];
    } | Fail;
    undo(): {
        ok: true;
        ids: string[];
    } | Fail;
    redo(): {
        ok: true;
        ids: string[];
    } | Fail;
    readonly canUndo: boolean;
    readonly canRedo: boolean;
    /** Authored world-space center of every object accepted and not yet reset. Never overwritten until `reset`. */
    readonly authored: Readonly<Record<string, number[]>>;
    /** After `accept`: diagnostics that are still open, for highlighting. */
    readonly unresolved: ReadonlyArray<string>;
    /**
     * A VGroup of authored (grey) versus proposed (green) outlines with arrows. It is separate from the scene: add it
     * yourself, to the scene or (in Studio) via `player.rerenderCurrentFrame([overlay])`. The rectangles are measured
     * in camera space and are converted to world space through the session's camera, so they land on the right pixels
     * under a panned, zoomed or rolled camera. Building it consumes no mobject IDs (its objects carry negative IDs).
     */
    overlay(opts?: OverlayOptions): VGroup;
    /**
     * Author-readable code for the accepted moves. An object with a unique, valid-identifier `name` becomes
     * `name.shift([dx, dy, dz]);`; any other (no name, a duplicate, not an identifier) becomes a comment with its ID
     * and the shift, never a statement that could move the wrong thing.
     */
    exportCode(): string;
    /** A unified-style text patch of authored versus current centers. */
    exportPatch(): string;
    /** Map a key press to an action; returns the action taken or null. Chords with Ctrl/Meta/Alt other than undo and redo are ignored. */
    handleKey(key: string, mods?: {
        shift?: boolean;
        ctrl?: boolean;
        meta?: boolean;
        alt?: boolean;
    }): string | null;
}
export declare function createCorrectionSession(opts: CorrectionOptions): CorrectionSession;
export interface PanelOptions {
    /** Called after every action and render, so the host can redraw the overlay. */
    onChange?: (state: {
        overlay: Required<OverlayOptions>;
    }) => void;
}
export interface CorrectionPanel {
    root: any;
    render(): void;
    /** The overlay toggles as the panel has them set (authored outlines, proposed outlines, arrows). */
    readonly overlayOptions: Required<OverlayOptions>;
}
/**
 * A DOM panel over a session: diagnostics list, a detail view of the selected one (bounds, anchors, source,
 * time, policies), proposed-versus-authored rows, pin and exclude toggles per movable object, overlay toggles,
 * and buttons for every action. Pass any `document`. Keyboard handling is `session.handleKey`. Failed actions
 * show their reason and category in `[data-error]`.
 */
export declare function renderCorrectionPanel(session: CorrectionSession, doc: any, popts?: PanelOptions): CorrectionPanel;
/** What `mountCorrectionPanel` needs from a Player (`<manim-player>.player`). */
export interface CorrectionPlayerLike {
    readonly camera: CameraLike | null;
    /** The live mobjects of the displayed (final) frame. */
    readonly liveMobjects: Mobject[] | null;
    /** Re-draw the live frame, with extra mobjects (the overlay) drawn on top. */
    rerenderCurrentFrame(extra?: Mobject[]): void;
}
export interface MountOptions {
    player: CorrectionPlayerLike;
    /** Element to append the panel to. */
    container: any;
    doc?: any;
    provider?: PlacementSolver | null;
    safeArea?: Rect;
    inspect?: InspectOptions;
}
export interface MountedCorrections {
    session: CorrectionSession;
    panel: CorrectionPanel;
    /** Redraw the live frame and the overlay (the panel calls it after every action). */
    redraw(): void;
    dispose(): void;
}
/**
 * Mount the correction panel on a Studio player: a session over the player's live mobjects and camera, the DOM
 * panel appended to `container`, and the overlay drawn on top of the frame through the player's own camera (so it
 * is right under a panned or zoomed one). Corrections edit the live frame the player is showing; the recorded
 * frames are not rewritten, so use `exportCode()` to carry an accepted move back into the scene source.
 */
export declare function mountCorrectionPanel(o: MountOptions): MountedCorrections;
//# sourceMappingURL=corrections.d.ts.map