import type { AnimationConfig } from "./Animation.ts";
import { MatchingGroup } from "./matching_group.ts";
import type { Mobject } from "../mobject/Mobject.ts";
interface MatchingConfig extends AnimationConfig {
    transformMismatches?: boolean;
    fadeTransformMismatches?: boolean;
    keyMap?: Record<string, string>;
}
export declare function piecesOf(mobject: any): any[];
export declare function matchingParts(mobject: any): Map<string, any>;
export declare function buildMatchingFromKeyed(sourceKeyed: Array<[string, any]>, targetKeyed: Array<[string, any]>, config: MatchingConfig): any[];
export declare class TransformMatchingShapes extends MatchingGroup {
    constructor(mobject: Mobject, target: Mobject, config?: MatchingConfig);
}
export declare class TransformMatchingTex extends MatchingGroup {
    constructor(mobject: Mobject, target: Mobject, config?: MatchingConfig);
}
/** Options of {@link TransformMatchingStrings}. */
export interface TransformMatchingStringsConfig extends AnimationConfig {
    /**
     * Substrings to pair before anything else, in the order given. In a `Text`
     * any substring; in a `MathTex` the TeX of a part, so isolate it first. The
     * first occurrence goes to the first, the second to the second. A key that
     * is missing on either side is ignored.
     */
    matchedKeys?: string[];
    /** Like `matchedKeys`, for a substring of the source that becomes another one: `{ "a": "b" }`. */
    keyMap?: Record<string, string>;
    /** Pairs of parts to turn into each other, before `keyMap` and `matchedKeys`: `[[source.parts[0], target.parts[2]]]`. */
    matchedPairs?: Array<[Mobject, Mobject]>;
}
/**
 * ManimGL's `TransformMatchingStrings`: turn one text or formula into another
 * by moving the runs of symbols they have in common. The longest common run is
 * paired first, then the longest of what is left, and so on. Symbols only in
 * the source shrink into the target's centre; symbols only in the target grow
 * out of the source's centre. Afterwards the target is in the scene in the
 * place of the source, and the source looks as it did before.
 *
 * For a `Text`, symbols are its characters. For a `MathTex` they are glyphs
 * compared by outline at any size, so parts need no isolating, unlike in
 * {@link TransformMatchingTex}.
 *
 * ```ts
 * await scene.play(new TransformMatchingStrings(new Text("the morse code"), new Text("here come dots")));
 * await scene.play(new TransformMatchingStrings(eq1, eq2, { keyMap: { a: "c" }, pathArc: Math.PI / 2 }));
 * ```
 */
export declare class TransformMatchingStrings extends MatchingGroup {
    private _pairing;
    constructor(source: Mobject, target: Mobject, config?: TransformMatchingStringsConfig);
    _hashExtra(): string;
}
export {};
//# sourceMappingURL=transform_matching.d.ts.map