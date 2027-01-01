/**
 * The picture of a canvas as a stream that gets a frame only when `capture()`
 * is called, after drawing. That is a method of the track, as in the standard;
 * in Firefox it is one of the stream, and without it Firefox writes the canvas
 * once a second (#444). `whole` says that the recorder writes every frame when
 * it is stopped, as in Firefox. There, waiting for the last one makes the file
 * longer: it is only written once the next one comes, after a second.
 */
export declare function streamOf(canvas: any): {
    stream: MediaStream;
    track: MediaStreamTrack;
    capture: () => void;
    whole: boolean;
};
/** Reads a WebM file that arrives in pieces: the frames of its video track, and how far it goes. */
export declare class WebMFrameCounter {
    /** Frames of the video track (of every track when the file does not say which one it is). */
    frames: number;
    /** Time (ms) of the last of them. */
    lastFrame: number;
    /** Time (ms) of the last block of any track. */
    last: number;
    /** Where the file has its duration (a float of `bytes` bytes), and what it says. */
    duration: {
        at: number;
        bytes: number;
        value: number;
    } | null;
    /** Without one: where the element that should have it is, when it may grow (no position after it is written down anywhere). */
    info: {
        from: number;
        at: number;
        end: number;
    } | null;
    private live;
    private video;
    private cluster;
    private rest;
    /** Bytes of the current element still to pass over. */
    private skip;
    /** Bytes of the file before `rest`. */
    private before;
    push(bytes: Uint8Array): this;
    private read;
}
/** Have a running or paused `recorder` hand out what it has written so far, and read that into `file`. */
export declare function readSoFar(recorder: any, file: WebMFrameCounter, timeoutMs?: number): Promise<void>;
export declare const isWebM: (recorder: any) => boolean;
export interface DrainOptions {
    quietMs?: number;
    firstFrameMs?: number;
    /** Wait for a frame at this time (ms in the file), not for a number of frames: on a slow page the browser captures some twice. */
    until?: number;
    /** What {@link readSoFar} has read before. */
    file?: WebMFrameCounter;
}
/**
 * Wait until a `recorder` has written `frames` frames, so that it can be
 * stopped without losing one. Gives up on frames that do not come. What was
 * written so far is handed out as `dataavailable` events, as `requestData()` does.
 */
export declare function drainRecorder(recorder: any, frames: number, { quietMs, firstFrameMs, until, file }?: DrainOptions): Promise<void>;
/**
 * The recorded pieces as one WebM file. Chromium writes the duration when it
 * stops, but not into a file that was read before (`requestData()`): that one
 * says 0.001 s. Some it writes without any. Then it is put in here. `frameMs` is how long the last frame is seen.
 */
export declare function webmFrom(chunks: Blob[], frameMs: number): Promise<Blob>;
//# sourceMappingURL=recorder_drain.d.ts.map