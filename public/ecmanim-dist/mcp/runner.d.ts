export declare function childEnv(parent: NodeJS.ProcessEnv): Record<string, string>;
/** The CLI entry next to this module: bin/ecmanim.ts in a checkout, dist/bin/ecmanim.js when published. */
export declare function cliEntry(): string;
/** The render child next to this module (src/mcp/render-child.ts in a checkout, dist/mcp/render-child.js when published). */
export declare function renderChildEntry(): string;
export interface RunOptions {
    cwd: string;
    timeoutMs: number;
    env: NodeJS.ProcessEnv;
    maxStdoutBytes?: number;
    maxStderrBytes?: number;
}
export interface RunResult {
    code: number | null;
    signal: NodeJS.Signals | null;
    timedOut: boolean;
    stdout: string;
    stdoutTruncated: boolean;
    /** The last part of stderr (capped). */
    stderr: string;
}
/** Run the CLI entry (or another fixed script, `opts.script`) as `node <script> ...argv`. */
export declare function runCli(argv: string[], opts: RunOptions & {
    script?: string;
}): Promise<RunResult>;
//# sourceMappingURL=runner.d.ts.map