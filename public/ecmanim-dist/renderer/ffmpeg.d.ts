export declare function tempPathFor(outPath: string): string;
export declare function startFfmpeg({ fps, pixelWidth, pixelHeight, outPath, format, verbose, inputFormat }: any): import("node:child_process").ChildProcessByStdio<import("node:stream").Writable, null, null>;
export declare function writeToStream(stream: any, buf: any): Promise<void>;
export declare function createFfmpegEncoder(opts: any): {
    write(frame: Uint8Array): Promise<void>;
    finish(): Promise<void>;
    abort(): Promise<void>;
};
export declare function encodeFrames(frames: any[], opts: any): Promise<void>;
export declare function runFfmpeg(args: string[], verbose: boolean, throwOnFail?: boolean): Promise<boolean>;
export declare function concatPartials(partials: string[], outPath: string, verbose: boolean): Promise<void>;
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