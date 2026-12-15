import type { InspectSeverity } from "./inspect.ts";
import type { MotionReport } from "./motion.ts";
/** Sample selection for the CLI: `-t 1.5,8,end` (times, `end` for the final frame), `segments` or `every-frame`. */
export type SampleSpec = {
    mode: "segments";
} | {
    mode: "exact";
} | {
    mode: "times";
    times: number[];
    end: boolean;
};
/** Parse a `-t` list such as `1.5,8,end`. Returns an error string for anything that is not a number or `end`. */
export declare function parseTimes(spec: string): {
    ok: true;
    value: SampleSpec;
} | {
    ok: false;
    reason: string;
};
/**
 * Exit status for a report: 0 clean (or only problems below `failOn`), 1 when
 * a problem at or above `failOn` (default `error`) remains. 2 is reserved for
 * "could not run" and is chosen by the CLI, never by a report.
 */
export declare function inspectExitCode(report: Pick<MotionReport, "problems">, failOn?: InspectSeverity): 0 | 1;
/** Plain-text report: one block per problem, repeated findings folded into first/last/worst. */
export declare function formatInspectReport(report: MotionReport, opts?: {
    title?: string;
}): string;
//# sourceMappingURL=report_text.d.ts.map