declare const JOB_STATES: readonly ["queued", "claimed", "running", "uploading", "done", "failed", "canceled"];
export type JobStateFilter = (typeof JOB_STATES)[number];
export declare const JOB_STATE_VALUES: readonly string[];
export declare const JOB_ID_RE: RegExp;
export declare class CoordinatorError extends Error {
    name: string;
}
export interface CoordinatorClient {
    listJobs(state?: string): Promise<unknown[]>;
    getJob(id: string): Promise<unknown>;
}
/** Null when no coordinator is configured. Throws CoordinatorError when the configured URL is unusable. */
export declare function coordinatorFromEnv(env: NodeJS.ProcessEnv): CoordinatorClient | null;
export {};
//# sourceMappingURL=jobs.d.ts.map