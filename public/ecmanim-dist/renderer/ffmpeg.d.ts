export declare const gifFilter: (fps: number) => string;
export declare function tempPathFor(outPath: string): string;
/** Remove the unfinished files in `dir` of a thread of this process that has ended: its ffmpeg may have made one while it was being stopped. */
export declare function removeTempFilesOf(thread: number, dir: string): void;
export declare function ffmpegEncodeArgs({ fps, pixelWidth, pixelHeight, outPath, format, inputFormat, encoderSettings }: any): string[];
/**
 * ffmpeg arguments to encode a finished video again with its alpha: `input` goes
 * before its `-i` (ffmpeg's own VP9 decoder drops alpha), `output` before the
 * output file, `filter` at the end of its video filter. Empty for a file type
 * that has no alpha.
 */
export declare function keepAlphaArgs(file: string): {
    input: string[];
    output: string[];
    filter?: string;
};
export declare function startFfmpeg(opts: any): import("node:child_process").ChildProcessByStdio<import("node:stream").Writable, null, null>;
export declare function writeToStream(stream: any, buf: any): Promise<void>;
export declare function createFfmpegEncoder(opts: any): {
    write(frame: Uint8Array): Promise<void>;
    finish(): Promise<void>;
    abort(): Promise<void>;
};
export declare function encodeFrames(frames: any[], opts: any): Promise<void>;
export declare function runFfmpeg(args: string[], verbose: boolean, throwOnFail?: boolean): Promise<boolean>;
export declare function concatPartials(partials: string[], outPath: string, verbose: boolean, filter?: string): Promise<void>;
/** The finished video from the cached segments of a render, in play order. */
export declare function joinPartials(partials: string[], outPath: string, options: {
    partialFormat: string;
    fps: number;
    verbose: boolean;
}): Promise<void>;
export declare function remuxCopy(src: string, outPath: string, verbose: boolean): Promise<void>;
export declare function parseFfmpegVersion(versionText: string): [number, number] | null;
export declare function versionHasFpsMode(version: [number, number] | null): boolean;
export declare function passthroughSyncArgs(hasFpsMode: boolean): string[];
export declare function ffmpegHasFpsMode(): Promise<boolean>;
export interface ProbeResult {
    duration: number;
    width: number;
    height: number;
    fps: number;
    hasAudio: boolean;
}
export declare function probeVideo(path: string): Promise<ProbeResult>;
export declare function extractFrames(path: string, opts: {
    fps: number;
    scale?: [number, number] | number;
    dir: string;
    start?: number;
    end?: number;
    verbose?: boolean;
}): Promise<string[]>;
//# sourceMappingURL=ffmpeg.d.ts.map