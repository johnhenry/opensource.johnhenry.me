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
/**
 * Read a file the server itself just wrote into `dir` (a real, already-verified directory), refusing anything that is
 * not a regular, singly-linked file directly inside it. Only the PARENT of `file` is resolved; the final name is opened
 * as given with O_NOFOLLOW, so a symlink swapped in after the write is refused rather than followed. The type, link
 * count and size are taken from the open descriptor, so the checks and the read are on the same inode. Never reads
 * more than `maxBytes`. Non-blocking open, so a FIFO swapped in cannot hang the server.
 */
export declare function readRegularFileCapped(dir: string, file: string, maxBytes: number): Buffer;
/** True when `b` is structurally a PNG: signature, an IHDR first chunk with 1..maxW x 1..maxH dimensions, and a closing IEND. */
export declare function looksLikePng(b: Buffer, maxW: number, maxH: number): boolean;
//# sourceMappingURL=confine.d.ts.map