import { AnimationGroup } from "./composition.ts";
import type { AnimationConfig } from "./Animation.ts";
import type { Swap } from "./hand_over.ts";
import type { Mobject } from "../mobject/Mobject.ts";
/**
 * A group of animations that turns the parts of `source` into those of
 * `target`. When it is over, `target` is in the scene in place of `source` and
 * of the parts that came in on their own, and `source` looks as it did before,
 * so that it can be used again (Manim CE's TransformMatchingAbstractBase).
 *
 * When `source` is part of bigger mobjects in the scene, `target` takes its
 * place in there, as with `scene.replace()`. (CE takes those mobjects apart.)
 * Their fields that name `source`, such as `group.title`, are not changed.
 */
export declare class MatchingGroup extends AnimationGroup {
    protected _source: Mobject;
    protected _target: Mobject;
    constructor(source: Mobject, target: Mobject, animations: any[], config?: AnimationConfig);
    /** @internal */
    get _swap(): Swap;
    /** @internal */
    _enterScene(scene: any, again?: boolean): void;
    begin(): this;
    finish(): this;
    /** The source, and the parts of the target that come in on their own. */
    private _noteLooks;
    private _restoreLooks;
    /** @internal */
    _rewind(): void;
    /** What the animations of the parts put in the scene or take out. */
    private _loose;
    getMobjectsToIntroduce(): Mobject[];
    getMobjectsToRemove(): Mobject[];
}
//# sourceMappingURL=matching_group.d.ts.map