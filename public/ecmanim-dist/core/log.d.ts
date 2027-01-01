/** The levels of Python's logging, as in Manim CE. */
export declare const LOG_LEVELS: readonly ["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"];
export type LogLevel = (typeof LOG_LEVELS)[number];
/** Set by the Node backend. */
export declare const logHooks: {
    /** Also gets each message that `verbosity` lets through. */
    file?: (level: LogLevel, message: string) => void;
    /** Called before something is printed, to take a progress bar away. */
    beforePrint?: () => void;
};
/**
 * Say something. `print: false`, for what is not printed unless it is asked for
 * (the option `verbose`): only the log file gets it, and the console with
 * `verbosity: "DEBUG"`.
 */
export declare function logMessage(level: LogLevel, message: unknown, print?: boolean): void;
//# sourceMappingURL=log.d.ts.map