import type { MotionProblem, MotionReport, NumberedProblem, StoryboardFrame } from "./motion.ts";
/** What {@link storyboardPairs} reads from a report. */
type FramesOf = Pick<MotionReport, "samples" | "sampling" | "segments" | "sceneDuration">;
/** What {@link compareProblems} reads from a report. */
export type ComparableReport = FramesOf & Pick<MotionReport, "problems"> & Partial<Pick<MotionReport, "suppressed" | "skippedItems">>;
/** Two frames that show the same moment. A side is null when its scene has no such moment. */
export interface StoryboardFramePair {
    before: StoryboardFrame | null;
    after: StoryboardFrame | null;
}
/**
 * The frames to show side by side for two reports of a scene, one before and
 * one after a change. With `times` sampling (`-t`) a pair is the frames at the
 * same requested time (`explicit: true`). Otherwise it is the ends of the
 * play()/wait() calls with the same index, so a call added or removed shifts
 * the ones after it. A moment only one scene has keeps its place with null on
 * the other side. `window` keeps the pairs with a frame inside it on either
 * side.
 */
export declare function storyboardPairs(before: FramesOf, after: FramesOf, window?: {
    from?: number;
    to?: number;
} | null): {
    explicit: boolean;
    pairs: StoryboardFramePair[];
};
/**
 * What became of a problem: `unresolved` (both reports have it), `resolved`
 * (only the first has it, and the second looked at every moment it was seen
 * at), `new` (the reverse), or `unknown` (only one has it, and the other did
 * not look: see `reason`).
 */
export type ProblemChange = "unresolved" | "resolved" | "new" | "unknown";
export interface ComparedProblem {
    /**
     * One number for the problem on both sides. A problem of the second report
     * keeps its number there (its place in `report.problems`, from 1); those that
     * only the first report has follow, in its order.
     */
    number: number;
    change: ProblemChange;
    check: MotionProblem["check"];
    /** The problem in the first report, or null. Its `key` is the id in that report. */
    before: MotionProblem | null;
    /** The problem in the second report, or null. */
    after: MotionProblem | null;
    /** Why it is `unknown`. */
    reason?: string;
    /**
     * More than one problem of this check and these object names was there to
     * match, so which is which was judged by time and place. Give the objects a
     * `name` to tell them apart.
     */
    ambiguous?: true;
}
/**
 * Match the problems of a report from before a change with those of one from
 * after it. Object ids are numbered per process (`Text#12`), so they seldom
 * agree between two runs: a problem is matched by its `key` when both reports
 * have it for objects of the same names, else by its check and the names of its
 * objects. An object without a `name` goes by its class.
 *
 * `resolved` says the problem was not seen at the moments it was seen before,
 * no more: a report that samples cannot prove clearance in between.
 */
export declare function compareProblems(before: ComparableReport, after: ComparableReport): ComparedProblem[];
/** The problems one side of a comparison saw at a frame, with the numbers of the comparison. */
export declare function comparedProblemsAtFrame(problems: ReadonlyArray<ComparedProblem>, side: "before" | "after", frame: number): NumberedProblem[];
export {};
//# sourceMappingURL=before_after.d.ts.map