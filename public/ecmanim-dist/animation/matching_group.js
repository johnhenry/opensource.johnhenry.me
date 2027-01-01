// What the matching transforms have in common once they are over.
import { AnimationGroup, sceneOf } from "./composition.js";
import { exchange, lookOf, noted, offTop, putBack, shown } from "./hand_over.js";
// Kept beside the animations, as their fields are part of the cache key.
const looks = new WeakMap();
/** Takes back what its end did to the scene. */
const ends = new WeakMap();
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
export class MatchingGroup extends AnimationGroup {
    _source;
    _target;
    constructor(source, target, animations, config = {}) {
        super(animations, config);
        this._source = source;
        this._target = target;
    }
    /** @internal */
    get _swap() {
        return { source: this._source, target: this._target, own: true };
    }
    /** @internal */
    _enterScene(scene, again = false) {
        super._enterScene(scene, again);
        // Now, as another animation that begins at the same time may hide parts.
        this._noteLooks();
    }
    begin() {
        if (!looks.has(this))
            this._noteLooks();
        return super.begin();
    }
    finish() {
        super.finish();
        this._restoreLooks();
        const scene = sceneOf(this);
        if (scene && this._source !== this._target) {
            ends.set(this, noted(scene, () => {
                offTop(scene, this._loose().filter((m) => m !== this._source));
                exchange(scene, this._source, this._target);
            }));
        }
        return this;
    }
    /** The source, and the parts of the target that come in on their own. */
    _noteLooks() {
        looks.set(this, [this._source, ...super.getMobjectsToIntroduce()].map((m) => [m, lookOf(m)]));
    }
    _restoreLooks() {
        if (this._source !== this._target) {
            putBack(looks.get(this) ?? []);
        }
        looks.delete(this);
    }
    /** @internal */
    _rewind() {
        const scene = sceneOf(this), wasOver = this.finished;
        if (!wasOver) {
            super.finish(); // parts of the target that faded in are whole again
            this._restoreLooks();
            if (scene)
                offTop(scene, this._loose().filter((m) => m !== this._source));
        }
        else {
            ends.get(this)?.();
            ends.delete(this);
            if (scene)
                offTop(scene, this._loose().filter((m) => m !== this._source));
        }
        this.finished = false;
    }
    /** What the animations of the parts put in the scene or take out. */
    _loose() {
        return this.animations.flatMap((a) => [...a.getMobjectsToIntroduce(), ...a.getMobjectsToRemove()]);
    }
    getMobjectsToIntroduce() {
        if (!this.finished)
            return super.getMobjectsToIntroduce();
        return sceneOf(this) ? [] : [this._target];
    }
    getMobjectsToRemove() {
        // Not finished: played backwards at the end (Repeat with yoyo).
        if (!this.finished)
            return this._loose().filter((m) => m !== this._source);
        const scene = sceneOf(this), there = scene ? shown(scene) : new Set([this._target]);
        return [this._source, ...this._loose()].filter((m) => !there.has(m));
    }
}
//# sourceMappingURL=matching_group.js.map