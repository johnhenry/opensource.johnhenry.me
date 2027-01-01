/** A refused path or root. The message is safe to show to an agent: it never contains an absolute path. */
export declare class ConfinementError extends Error {
    name: string;
}
/** Resolve the project root once, at start-up. Throws ConfinementError when it is unset or not a directory. */
export declare function openRoot(dir: string | undefined): string;
/**
 * Resolve an agent-supplied relative path to its real absolute path inside `root`.
 * Refuses: non-strings, empty, NUL, over-long, absolute (POSIX, UNC, drive letter, URL), any `..` segment,
 * and anything whose real path (after following symlinks, including the last component) is outside the root.
 */
export declare function resolveInRoot(root: string, rel: unknown, opts?: {
    kind?: "file" | "dir";
}): string;
/** Root-relative, forward-slash form of an absolute path inside the root. */
export declare function toRel(root: string, abs: string): string;
/** Create (or reuse) the dedicated output directory directly under the root. Refuses a symlink or a file in its place. */
export declare function ensureOutputDir(root: string, name: string): string;
/** @internal For the tests: how the file is opened. */
export interface OpenOptions {
    /** The flag that refuses a link in open(). Windows has none; there it is 0. */
    noFollow?: number;
    open?: (path: string, flags: number) => number;
}
/**
 * Read a file the server itself just wrote into `dir` (a real, already-verified directory), refusing anything that is
 * not a regular, singly-linked file directly inside it. Only the PARENT of `file` is resolved; the final name is opened
 * as given, and a link in its place is refused rather than followed. Never reads more than `maxBytes`. Non-blocking
 * open, so a FIFO swapped in cannot hang the server.
 */
export declare function readRegularFileCapped(dir: string, file: string, maxBytes: number, open?: OpenOptions): Buffer;
/** Read a file of the project that an agent named. A link inside the project is fine; one that is swapped in after the check is not. */
export declare function readInRoot(root: string, rel: unknown, maxBytes: number, open?: OpenOptions): Buffer;
/** True while `dir`, a real directory, is still in its place, and not a link or junction to another one. */
export declare function isStillDir(dir: string): boolean;
/** Delete files, and folders with what is in them. A file that is still in use, as Windows has it, is tried again for `ms`; what stays is left. `may` is asked before each file. Never throws. */
export declare function removeQuietly(paths: string[], ms?: number, may?: () => boolean): Promise<void>;
/** `text` with a name in place of each folder, also where it is written as a file URL, as in a stack trace, or in JSON. */
export declare function hideFolders(text: string, folders: Array<[dir: string, name: string]>, windows?: boolean): string;
/** True when `b` is structurally a PNG: signature, an IHDR first chunk with 1..maxW x 1..maxH dimensions, and a closing IEND. */
export declare function looksLikePng(b: Buffer, maxW: number, maxH: number): boolean;
//# sourceMappingURL=confine.d.ts.map