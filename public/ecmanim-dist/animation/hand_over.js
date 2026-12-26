// Animations that put one mobject in the scene in the place of another when
// they end: the matching transforms, ReplacementTransform, Code.edit(),
// diffDiagrams, and Code.diffTo() when another one goes on from its result.
// In a group such an animation ends when its own time is over, and one that
// comes after it begins only then (see AnimationGroup).
import { preserveMobjectIds, transplantFamilyState } from "../mobject/Mobject.js";
// Kept beside the animations, as their fields are part of the cache key.
const swaps = new WeakMap();
const chained = new WeakSet();
/** Say that `anim`, a group, replaces one mobject by another. */
export function setSwap(anim, swap) { swaps.set(anim, swap); }
const inner = (anim) => { while (anim?._inner)
    anim = anim._inner; return anim; };
const swapOf = (anim) => { const a = inner(anim); return a && (swaps.get(a) ?? a._swap); };
const partsOf = (anim) => inner(anim)?.animations ?? [];
/** The swap `anim` itself makes at its end, if any. */
export function activeSwap(anim) {
    const swap = swapOf(anim);
    return swap && (!swap.onlyInChain || chained.has(inner(anim))) ? swap : undefined;
}
function swapsIn(anim) {
    const swap = swapOf(anim);
    return swap ? [{ anim: inner(anim), swap }] : partsOf(anim).flatMap(swapsIn);
}
/** Find the swaps in the animation about to be played that go on from one another. */
export function noteChains(anim) {
    const all = swapsIn(anim);
    all.forEach((one, i) => {
        if (!one.swap.onlyInChain)
            return;
        const linked = all.some(({ swap }, j) => (j > i ? swap.source === one.swap.target : j < i && swap.target === one.swap.source));
        if (linked)
            chained.add(one.anim);
        else
            chained.delete(one.anim);
    });
}
/** What the animation, or one inside it, puts in the scene in the place of something else. */
export function targetsOf(anim) {
    const swap = activeSwap(anim);
    return swap ? [swap.target] : partsOf(anim).flatMap(targetsOf);
}
/** What the animation, or one inside it, takes the place of. Not for the matching transforms, which put their source back by themselves. */
export function sourcesOf(anim) {
    const swap = activeSwap(anim);
    return swap ? (swap.own ? [] : [swap.source]) : partsOf(anim).flatMap(sourcesOf);
}
/** Whether the animation moves one of these mobjects. */
export function touches(anim, mobjects) {
    if (!mobjects.size)
        return false;
    const a = inner(anim), swap = activeSwap(a);
    if (swap && mobjects.has(swap.source))
        return true;
    return a?.animations ? a.animations.some((p) => touches(p, mobjects)) : !!a?.mobject?.getFamily?.().some((m) => mobjects.has(m));
}
export function lookOf(m) {
    return {
        copy: preserveMobjectIds(() => m.copy()),
        children: new Map(m.getFamily().map((part) => [part, part.submobjects.slice()])),
    };
}
export function putBack(looks) {
    for (const [m, look] of looks)
        transplantFamilyState(m, look.copy, look.children);
}
// --- the scene -------------------------------------------------------------
/** By scene: what these animations took out and none has put in since. */
const gone = new WeakMap();
function goneFrom(scene) {
    let out = gone.get(scene);
    if (!out)
        gone.set(scene, out = new WeakSet());
    return out;
}
export const isGone = (scene, m) => goneFrom(scene).has(m);
export function takeOut(scene, mobjects) {
    scene.remove(...mobjects);
    for (const m of mobjects)
        goneFrom(scene).add(m);
}
export function putIn(scene, mobjects) {
    scene.add(...mobjects);
    for (const m of mobjects)
        goneFrom(scene).delete(m);
}
/** Put `next` wherever `old` is: in the scene, and in every group there. In the scene when `old` is nowhere. */
export function exchange(scene, old, next) {
    let found = false;
    const own = new Set([...old.getFamily(), ...next.getFamily()]);
    for (const group of new Set(scene.mobjects.flatMap((m) => m.getFamily()))) {
        if (own.has(group) || !group.submobjects.includes(old))
            continue;
        const parts = group.submobjects.filter((m) => m !== old || !group.submobjects.includes(next));
        group.submobjects = parts.map((m) => (m === old ? next : m));
        found = true;
    }
    goneFrom(scene).add(old);
    goneFrom(scene).delete(next);
    const top = scene.mobjects.includes(old);
    if (top)
        scene.remove(old);
    if (top || !found)
        scene.add(next);
}
/** An animation in a group that ends when its time is over, and what it did to the scene. */
export class Turn {
    anim;
    scene;
    looks;
    added = [];
    out = [];
    /** Of those, the ones that were in the scene itself and not put there by this. */
    taken = [];
    swapped = false;
    constructor(anim, scene) {
        this.anim = anim;
        this.scene = scene;
        const a = inner(anim), swap = activeSwap(anim);
        // The matching transforms and the animations in a group look after themselves.
        const own = swap ? !!swap.own : !!a.animations;
        this.looks = new Map(own ? [] : [...new Set([swap?.source ?? a.mobject, ...anim.getMobjectsToIntroduce()].filter(Boolean))].map((m) => [m, lookOf(m)]));
    }
    /** Put in what comes in at the start. */
    enter() {
        const coming = this.anim.getMobjectsToIntroduce();
        this.added = coming.filter((m) => !this.scene.mobjects.includes(m));
        putIn(this.scene, coming);
    }
    /** What Scene.play() does after an animation. */
    end() {
        const { anim, scene } = this, swap = activeSwap(anim);
        anim.finish();
        if (swap?.own)
            return;
        const coming = anim.getMobjectsToIntroduce(), going = anim.getMobjectsToRemove();
        if (swap && swap.source !== swap.target) {
            const loose = [...coming, ...going].filter((m) => m !== swap.source && m !== swap.target);
            this.take(loose, coming);
            // It came in by itself; in a group it is there already, and the target takes that place alone.
            if (coming.includes(swap.source))
                scene.remove(swap.source);
            exchange(scene, swap.source, swap.target);
            if (swap.restore)
                putBack(this.looks);
            this.swapped = true;
            this.out = [swap.source, ...loose];
            return;
        }
        putIn(scene, coming);
        this.out = going;
        this.take(going, []);
    }
    take(going, coming) {
        this.taken = going.filter((m) => this.scene.mobjects.includes(m) && !coming.includes(m));
        takeOut(this.scene, going);
    }
    /** Everything as before it began. */
    undo(over) {
        const { anim, scene } = this, swap = activeSwap(anim);
        if (over && this.swapped)
            exchange(scene, swap.target, swap.source);
        if (over)
            putIn(scene, this.taken);
        if (anim._rewind)
            anim._rewind();
        else {
            anim.interpolate(0);
            anim.finished = false;
        }
        takeOut(scene, this.added);
        putBack(this.looks);
    }
    /** What it took out, as far as nothing has put it in again. */
    removed() {
        return activeSwap(this.anim)?.own ? this.anim.getMobjectsToRemove() : this.out.filter((m) => isGone(this.scene, m));
    }
}
//# sourceMappingURL=hand_over.js.map