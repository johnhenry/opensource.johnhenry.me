import type { Scene } from "../scene/Scene.ts";
/** Where the bar goes. */
export interface BarStream {
    isTTY?: boolean;
    columns?: number;
    write(text: string): unknown;
}
/** A bar, or null when `progress_bar` is "none" or the output is no terminal. */
export declare function openBar(stream?: BarStream): {
    show(label: string, done: number, total: number): void;
    end(): void;
} | null;
/** Show a bar for each play() and wait() of a scene. Returns the function that takes it away. */
export declare function showProgress(scene: Scene, stream?: BarStream): () => void;
//# sourceMappingURL=progress_bar.d.ts.map