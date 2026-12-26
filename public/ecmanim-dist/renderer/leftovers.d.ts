/**
 * What the names of this process's temporary files have in common. The number alone
 * is not enough: two containers that share a folder can both be process 2. The tag
 * is in process.env, of which a worker thread gets a copy; the number with it tells
 * a child process, which gets one too, to make its own.
 */
export declare const processMark: string;
/**
 * Start to look after the files of this process. For the command line only: a program
 * that calls render() gets no extra process. Await what it returns when all is done:
 * the shell process ends, and is collected here. In a container nobody else may do that.
 */
export declare function removeLeftoversAtEnd(): () => Promise<void>;
/** This process, or a worker of it, writes .tmp- files into `dir`. */
export declare function hasTempFilesIn(dir: string): void;
/** `path` is a file or folder of this process that nobody needs after it. */
export declare function isTemporary(path: string): void;
//# sourceMappingURL=leftovers.d.ts.map