import type { CharacterExplainerPlan } from "./character_explainer.ts";
import type { Mobject } from "../mobject/Mobject.ts";
/** Wrap a plan title for display (at most ~2 lines at the title font size). */
export declare const wrapTitle: (title: string) => string;
/**
 * Keep the title inside the frame: scale it down (never up) to fit a max width and
 * height, then pin it a margin below the top edge. LLM-written titles can be long.
 */
export declare function fitTitle<T extends Mobject>(title: T, frame?: {
    width: number;
    height: number;
}): T;
export declare function runPresenterScene(scene: any, plan: CharacterExplainerPlan): Promise<void>;
//# sourceMappingURL=character_explainer_scene.d.ts.map