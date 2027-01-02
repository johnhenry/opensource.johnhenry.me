// Animations that put one mobject in the scene in the place of another when
// they end: the matching transforms, ReplacementTransform, Code.edit(),
// diffDiagrams, and Code.diffTo() when another one goes on from its result.
// In a group such an animation ends when its own time is over, and one that
// comes after it begins only then (see AnimationGroup).
import { counterparts, invisible, isVectorFamily } from "./align_families.js";
import { belongsTo, familyDrawn, findDrawn, madeFrom, partsDrawn, Rest, forgetSaved, savedAs } from "../core/drawn_parts.js";
import { preserveMobjectIds, transplantFamilyState } from "../mobject/Mobject.js";
import { work } from "../core/work.js";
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
const familyOf = (m) => m.getFamily?.() ?? [m];
const rests = new WeakMap();
/** @internal What a scene remembers of the mobjects that were taken out of it, or taken apart in it. The rule is in core/drawn_parts.ts. */
export function restOf(scene) {
    let rest = rests.get(scene);
    if (!rest)
        rests.set(scene, rest = new Rest(scene));
    return rest;
}
/** @internal What the scene draws from now on. */
export function setList(scene, list) {
    scene.mobjects = list;
    belongsTo(list, restOf(scene));
}
/** @internal Before a frame of the scene is drawn or measured: its list can have been replaced from outside. */
export function noteList(scene) { belongsTo(scene.mobjects, restOf(scene)); }
/** What of `m` the scene draws, when it draws `m`. */
export const shownFamily = (scene, m) => familyDrawn(m, restOf(scene));
/** Everything the scene draws. */
export function shown(scene) {
    const all = new Set();
    for (const m of scene.mobjects)
        for (const part of shownFamily(scene, m))
            all.add(part);
    if (work)
        work.mobjectsSearched += all.size;
    return all;
}
/**
 * What the scene draws, kept while many mobjects come in one after the other, so that it is not looked up for each of
 * them. It is made anew when the scene or what it remembers has changed in another way than by {@link Drawn.came}.
 * It does not see it when `submobjects` is changed by hand. So it lives only as long as nobody else can do that, or is
 * checked at the end: see {@link together}.
 */
class Drawn {
    scene;
    set = null;
    list = [];
    length = 0;
    version = 0;
    constructor(scene) { this.scene = scene; }
    get all() {
        if (!this.set || !this.isCurrent) {
            this.set = shown(this.scene);
            this.stamp();
        }
        return this.set;
    }
    /** Whether it has `m`, without looking anything up. */
    claims(m) { return this.isCurrent && !!this.set?.has(m); }
    get isCurrent() {
        return this.list === this.scene.mobjects && this.length === this.list.length && this.version === restOf(this.scene).version;
    }
    /** `family` was not drawn, and is the last in the scene now. */
    came(family) {
        for (const m of family)
            this.set?.add(m);
        this.stamp();
    }
    stamp() {
        this.list = this.scene.mobjects;
        this.length = this.list.length;
        this.version = restOf(this.scene).version;
    }
}
const togethers = new WeakMap();
/**
 * Run `fn`, in which the animations of one `play()` begin or end. What they bring in is looked up in one {@link Drawn}.
 * An animation can change `submobjects` by itself when it begins, so at the end everything that came is looked up once
 * more in what is really drawn.
 */
export function together(scene, fn) {
    if (togethers.has(scene)) {
        fn();
        return;
    }
    const now = { drawn: new Drawn(scene), came: [] };
    togethers.set(scene, now);
    try {
        fn();
    }
    finally {
        togethers.delete(scene);
    }
    if (!now.came.length)
        return;
    const count = (tops) => {
        const times = new Map();
        for (const top of tops)
            for (const m of shownFamily(scene, top))
                times.set(m, (times.get(m) ?? 0) + 1);
        return times;
    };
    const times = count(scene.mobjects);
    if (work)
        work.mobjectsSearched += times.size;
    // It was in a group already, and stays there. Or it is nowhere, where an animation did not take it out again.
    const wrong = now.came.filter(({ m, onTop }) => {
        if (!times.has(m))
            return now.drawn.claims(m);
        return onTop ? [...count([m])].some(([x, n]) => times.get(x) !== n) : times.get(m) !== 1;
    });
    for (const { m, onTop } of wrong) {
        if (onTop)
            offTop(scene, [m]);
        comeWith(scene, [m]);
    }
}
const isShown = (scene, m) => scene.mobjects.includes(m) || !!findDrawn(restOf(scene), (x) => x === m);
/** The scene as text for the cache key: which parts are not drawn. Empty in most scenes. */
export function hiddenText(scene) {
    const rest = restOf(scene);
    if (!rest.any)
        return "";
    const at = [];
    scene.mobjects.forEach((top, i) => familyOf(top).forEach((m, j) => m.submobjects?.forEach((part, k) => { if (rest.out(m)?.has(part))
        at.push(`${i}.${j}.${k}`); })));
    return at.join(",");
}
/** Take mobjects out where they are in the scene themselves. Where they are part of a group they stay, unlike with `scene.remove()`. */
export function offTop(scene, mobjects) {
    if (!mobjects.length)
        return;
    const going = new Set(mobjects);
    setList(scene, scene.mobjects.filter((m) => !going.has(m)));
}
/** Whether the mobject shows something besides its members, or changes how they are drawn. Such a one is not split. */
const isMoreThanItsMembers = (m) => !!(m.points?.length || m.effects?.length || m._isCompositeGroup || m._fixedInFrame || m._fixedOrientation || m._isZoomedDisplay);
/** Whether a part of `m`, or of something in it, is out. */
const hasOut = (rest, m) => rest.any && familyOf(m).some((x) => rest.out(x));
/** `m` comes in, so it is whole: 4 and 5 of the rule. Shapes that are `there`, drawn before anything was moved for it, stay as they are. */
function makeWhole(scene, m, there) {
    const rest = restOf(scene);
    if (rest.any)
        forgetSaved(m);
    if (!hasOut(rest, m))
        return false;
    const drawn = there ?? shown(scene), front = scene._foreground ?? [];
    const visit = (x) => {
        if (drawn.has(x) && isMoreThanItsMembers(x))
            return;
        const out = rest.out(x);
        for (const part of x.submobjects ?? []) {
            // A part that is in the scene on its own goes with its shape, except from the foreground.
            const own = !!out?.has(part) && scene.mobjects.includes(part);
            if (own && front.includes(part))
                continue;
            if (own)
                offTop(scene, [part]);
            rest.show(x, part);
            visit(part);
        }
    };
    visit(m);
    return true;
}
/** Take out `m` and what it shows. A part that is out of it stays where it is. */
function takeOut(scene, m) {
    const own = new Set(shownFamily(scene, m));
    withdraw(scene, [m], new Set([...shown(scene)].filter((x) => !own.has(x))));
}
/** What `m` shows is not drawn anywhere else: 7 of the rule. */
function onlyIn(scene, m) {
    const parts = shownFamily(scene, m).filter((part) => part !== m);
    if (parts.length && isShown(scene, m))
        withdraw(scene, parts, undefined, m);
}
/** Put `m` back into the shape in the scene that it is out of, the one on top when there are more: 3 of the rule. Returns whether there is any. */
function backInShape(scene, m) {
    const rest = restOf(scene);
    if (!rest.wasOut(m))
        return false;
    let shape;
    findDrawn(rest, (x) => { if (rest.out(x)?.has(m) && x.submobjects.includes(m))
        shape = x; return false; });
    // It is drawn already, in another group: that is where it is now.
    if (!shape || isShown(scene, m))
        return !!shape;
    rest.show(shape, m);
    offTop(scene, shownFamily(scene, m).filter((part) => part !== m));
    rest.set("back", m, true);
    return true;
}
/** A group that was split is one again, where the first of its members is. */
function rejoin(scene, m) {
    const rest = restOf(scene);
    if (!rest.get("split", m))
        return;
    rest.set("split", m, undefined);
    const parts = new Set(shownFamily(scene, m));
    const join = (list) => {
        const at = list.findIndex((x) => parts.has(x));
        return at < 0 ? list : list.flatMap((x, i) => (i === at ? [m] : parts.has(x) ? [] : [x]));
    };
    setList(scene, join(scene.mobjects));
    if (scene._foreground)
        scene._foreground = join(scene._foreground);
}
/** Bring `m` in where the scene knows a place for it. Returns whether it is in the scene now. */
function comeBack(scene, m, there) {
    const top = () => scene.mobjects.includes(m);
    const whole = makeWhole(scene, m, there);
    if (top() && !whole)
        return true;
    let is = top() || backInShape(scene, m) || !!(restOf(scene).get("back", m) && isPart(scene, m));
    if (!is) {
        rejoin(scene, m);
        is = top();
    }
    if (is)
        onlyIn(scene, m);
    return is;
}
/**
 * Whether the scene draws something of what `m` shows. It looks through the whole scene for each `add()`. A set that is
 * kept from one call to the next would be faster, but wrong after `group.submobjects.push(m)` by hand: nothing tells of
 * that, and then `scene.add(m)` has to find `m` in the group.
 */
function drawsSome(scene, m) {
    const all = shownFamily(scene, m), family = new Set(all);
    return !!findDrawn(restOf(scene), all.length > 1 ? (x) => family.has(x) : (x) => x === m);
}
const watched = new WeakMap();
/** What is asked to come in while `run` is at work. A group that it takes apart leaves members in the scene that are not among them. */
export async function cameIn(scene, run) {
    const before = watched.get(scene), came = new Set();
    watched.set(scene, came);
    try {
        await run();
    }
    finally {
        if (before) {
            for (const m of came)
                before.add(m);
            watched.set(scene, before);
        }
        else
            watched.delete(scene);
    }
    return came;
}
/**
 * Every way into the scene is this one, {@link bringTo} or {@link putInPlace}. A mobject without a place comes in on top.
 * What of it is drawn somewhere else goes with it: 7 of the rule.
 */
export function comeIn(scene, m, there, drawn) {
    watched.get(scene)?.add(m);
    if (comeBack(scene, m, there))
        return;
    const family = drawn && shownFamily(scene, m), all = drawn?.all;
    const some = family ? family.some((part) => all.has(part)) : drawsSome(scene, m);
    if (some)
        takeOut(scene, m);
    scene.mobjects.push(m);
    if (family && !some)
        drawn.came(family);
}
/** Several mobjects come in. The parts of a group all leave it, also when it falls apart with the first of them. */
export function comeInAll(scene, mobjects) {
    if (mobjects.length < 2) {
        for (const m of mobjects)
            comeIn(scene, m);
        return;
    }
    const tops = new Set(scene.mobjects), rest = restOf(scene), coming = mobjects.filter((m) => !tops.has(m));
    // When the scene remembers nothing of them, and they have nothing in common, they come in all at once.
    const families = mobjects.flatMap(familyOf);
    if (work)
        work.mobjectsSearched += families.length;
    if (new Set(families).size === families.length && mobjects.every((m) => !rest.get("split", m) && !rest.get("back", m)) &&
        !(rest.any && families.some((m) => rest.wasOut(m) || rest.out(m)))) {
        if (rest.any)
            mobjects.forEach(forgetSaved);
        for (const m of mobjects)
            watched.get(scene)?.add(m);
        if (coming.length)
            bringTo(scene, "front", coming);
        return;
    }
    const parts = new Set(coming), drawn = new Drawn(scene);
    for (const m of mobjects) {
        if (parts.has(m) && scene.mobjects.includes(m))
            bringTo(scene, "front", [m]);
        else
            comeIn(scene, m, undefined, drawn);
    }
}
/** An animation brings these in. What is drawn already stays in its place, except for the `together` ones: 7 of the rule. */
function comeWith(scene, coming, together = []) {
    if (!coming.length)
        return;
    comeInAll(scene, coming.filter((m) => together.includes(m)));
    const now = togethers.get(scene), drawn = now?.drawn ?? (coming.length > 1 ? new Drawn(scene) : undefined);
    for (const m of coming) {
        const is = drawn ? drawn.all.has(m) : isShown(scene, m);
        if (is) {
            if (makeWhole(scene, m))
                onlyIn(scene, m);
        }
        else
            comeIn(scene, m, undefined, drawn);
        now?.came.push({ m, onTop: !is });
    }
    scene._restackForeground();
}
/** The mobjects that come in together with others, in one `FadeIn` of several. */
function cameTogether(anim) {
    const a = inner(anim);
    if (a?.animations)
        return firstParts(a).flatMap(cameTogether);
    return a?.introducer && a.fadeMobjects?.length > 1 ? a.fadeMobjects : [];
}
/** Bring mobjects in at the front or at the back, or without anything else. What is there already moves. */
export function bringTo(scene, place, mobjects) {
    const list = [...new Set(mobjects.filter(Boolean))], rest = restOf(scene), came = watched.get(scene);
    if (came)
        for (const m of list)
            came.add(m);
    const some = list.some((m) => hasOut(rest, m)), there = some ? shown(scene) : undefined;
    for (const m of list) {
        makeWhole(scene, m, there);
        rest.set("split", m, undefined);
    }
    const tops = scene.mobjects, front = scene._foreground ?? [];
    // A part that is in the scene on its own goes with its shape.
    const visit = (x) => {
        for (const part of x.submobjects ?? []) {
            if (rest.out(x)?.has(part)) {
                if (!tops.includes(part) || list.includes(part) || front.includes(part))
                    continue;
                rest.show(x, part);
            }
            visit(part);
        }
    };
    if (some)
        list.forEach(visit);
    // When two of them show the same part, or one is a part of the other, the later one takes it: 7 of the rule.
    const named = list.length > 1 ? list.map((m) => new Set(shownFamily(scene, m))) : [];
    const both = new Set(named.flatMap((family) => [...family])).size < named.reduce((n, family) => n + family.size, 0);
    const outBefore = new Map(both ? list.flatMap(familyOf).map((x) => [x, new Set(rest.out(x))]) : []);
    /** What an earlier one took from `x` is in it again. */
    const again = (x) => {
        for (const part of x.submobjects ?? []) {
            if (outBefore.get(x)?.has(part))
                continue;
            rest.show(x, part);
            again(part);
        }
    };
    const pile = (m) => {
        if (both) {
            again(m);
            takeOut(scene, m);
        }
        setList(scene, [...scene.mobjects, m]);
    };
    if (place === "alone") {
        setList(scene, []);
        for (const m of list)
            if (!backInShape(scene, m))
                pile(m);
        return;
    }
    const taken = some ? new Set(list.flatMap((m) => shownFamily(scene, m))) : null;
    withdraw(scene, list, taken ? new Set(tops.flatMap((m) => shownFamily(scene, m)).filter((m) => !taken.has(m))) : undefined);
    const others = scene.mobjects;
    if (both)
        setList(scene, []);
    const moved = both ? (list.forEach(pile), scene.mobjects) : list;
    setList(scene, place === "front" ? [...others, ...moved] : [...moved, ...others]);
}
/** Put `next` where the scene draws `old` first. Returns whether it draws it. */
export function putInPlace(scene, old, next) {
    if (!shown(scene).has(old))
        return false;
    makeWhole(scene, next);
    const rest = restOf(scene);
    let place;
    const swap = (from, to, list, shape) => {
        const i = shape && rest.out(shape)?.has(from) ? -1 : list.indexOf(from);
        if (i >= 0) {
            list[i] = to;
            if (shape) {
                rest.show(shape, to);
                if (to !== place)
                    insteadOf.set(to, new WeakRef(old));
            }
            return list;
        }
        for (const m of list) {
            const at = shape && rest.out(shape)?.has(m) ? undefined : swap(from, to, m.submobjects, m);
            if (at)
                return at;
        }
    };
    if (!drawsSome(scene, next) || familyOf(next).includes(old))
        return !!swap(old, next, scene.mobjects);
    // It is drawn somewhere else, and goes from there: 7 of the rule. Something keeps the place for it, as its group can be taken apart.
    place = { submobjects: [], getFamily: () => [place] };
    const list = swap(old, place, scene.mobjects);
    takeOut(scene, next);
    const i = list?.indexOf(place) ?? -1;
    swap(place, next, scene.mobjects);
    if (i >= 0) {
        list[i] = next;
        // It was a member of the same group: it has one place there.
        for (let k = list.length - 1; k >= 0; k--)
            if (k !== i && list[k] === next)
                list.splice(k, 1);
    }
    return true;
}
/**
 * Take mobjects out of the scene, wherever they are in it (#527). With a group its
 * members go too, also when they are in the scene on their own. When only a part
 * of a group goes, the others take the place of the group in the scene, and the
 * group itself keeps all its members: CE's `restructure_mobjects()`. A shape with
 * members of its own stays and keeps the part, which is not drawn any more: 1 and 2 of
 * the rule in core/drawn_parts.ts. CE takes the shape out as well. What is in `keep` stays, unless it was asked for by name,
 * and so does what is in `except`.
 */
export function withdraw(scene, mobjects, keep, except) {
    const going = new Set(mobjects.filter(Boolean));
    if (!except)
        for (const m of [...going])
            for (const part of familyOf(m))
                if (!keep?.has(part))
                    going.add(part);
    if (!going.size)
        return;
    const rest = restOf(scene);
    const loses = (m) => familyOf(m).some((part) => going.has(part));
    const hideIn = (shape) => {
        for (const part of shape.submobjects) {
            if (part === except)
                continue;
            if (going.has(part))
                rest.hide(shape, part);
            else if (loses(part))
                hideIn(part);
        }
    };
    const without = (m) => {
        if (m === except)
            return [m];
        if (going.has(m))
            return [];
        if (!m.submobjects?.length || !loses(m))
            return [m];
        if (isMoreThanItsMembers(m)) {
            hideIn(m);
            return [m];
        }
        const left = m.submobjects.flatMap((part) => (rest.out(m)?.has(part) ? [] : without(part)));
        if (left.length === m.submobjects.length && left.every((x, i) => x === m.submobjects[i]))
            return [m]; // only a shape in it lost a part
        rest.set("split", m, true);
        return left;
    };
    const list = scene.mobjects, next = [];
    if (work)
        work.mobjectsSearched += list.length;
    let changed = false, tops;
    for (const m of list) {
        if (!going.has(m) && !m.submobjects?.length) {
            next.push(m);
            continue;
        }
        const left = without(m);
        if (left.length === 1 && left[0] === m) {
            next.push(m);
            continue;
        }
        changed = true;
        tops ??= new Set(list);
        const there = new Set(next), moved = left.filter((part) => !tops.has(part) && !there.has(part));
        next.push(...moved);
        const front = scene._foreground ?? [], place = front.indexOf(m);
        if (moved.length && place >= 0)
            scene._foreground = [...new Set([...front.slice(0, place), ...moved, ...front.slice(place + 1)])];
    }
    if (changed)
        setList(scene, next);
    else
        noteList(scene);
}
const pictureOf = (scene) => ({ list: [...scene.mobjects], ...(scene._foreground ? { front: [...scene._foreground] } : {}) });
const noting = [];
/** What else is to be done when a noted change is taken back. */
const undoing = [];
function setMembers(group, list) {
    for (const members of noting)
        if (!members.has(group))
            members.set(group, { before: group.submobjects, after: list });
    group.submobjects = list;
}
const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
/** `now` without the change from `before` to `after`. */
function without(now, before, after) {
    if (sameList(now, after))
        return [...before];
    if (sameList(before, after))
        return now;
    // Something else changed it as well: only what this change put in goes, and what it took out comes back behind what it was behind.
    const out = now.filter((m) => before.includes(m) || !after.includes(m));
    before.forEach((m, i) => {
        if (after.includes(m) || out.includes(m))
            return;
        let at = 0;
        for (let k = i - 1; k >= 0 && !at; k--)
            at = out.indexOf(before[k]) + 1;
        out.splice(at, 0, m);
    });
    return out;
}
/** Do something to what is in the scene. Returns what takes exactly that back, also when the scene has changed since; a second time it does nothing. */
export function noted(scene, fn) {
    const before = pictureOf(scene), members = new Map(), rest = restOf(scene), note = rest.note();
    let changes = [];
    const undo = [];
    noting.push(members);
    undoing.push(undo);
    try {
        fn();
    }
    finally {
        noting.splice(noting.indexOf(members), 1);
        undoing.splice(undoing.indexOf(undo), 1);
        changes = rest.close(note);
    }
    for (const [group, change] of members)
        change.after = group.submobjects;
    const after = pictureOf(scene);
    return () => {
        for (const [group, change] of members)
            setMembers(group, without(group.submobjects, change.before, change.after));
        for (const back of undo.splice(0).reverse())
            back();
        setList(scene, without(scene.mobjects, before.list, after.list));
        if (before.front)
            scene._foreground = without(scene._foreground, before.front, after.front);
        for (const { kind, key, before: was, after: is } of changes) {
            if (kind !== "hidden") {
                if (was !== is)
                    rest.set(kind, key, was);
                continue;
            }
            const [old, now] = [new Set(was), new Set(is)];
            for (const part of now)
                if (!old.has(part))
                    rest.show(key, part);
            for (const part of old)
                if (!now.has(part))
                    rest.hide(key, part);
        }
    };
}
/**
 * What an animation with a swap takes out besides its source: tokens and glyphs that are parts of the source,
 * which stays whole. And the parts that a DiagramReveal brings in one by one, of a diagram that is there at its end.
 */
function looseIn(anim) {
    const a = inner(anim), swap = swapOf(a);
    if (!swap && !a?.introduced)
        return partsOf(a).flatMap(looseIn);
    return (a.getMobjectsToRemove?.() ?? []).filter((m) => m !== swap?.source);
}
/** What an animation leaves in the scene that does not belong there when it has been played back to its start: the pieces of a matching transform. */
export function looseAtStart(anim) {
    const a = inner(anim), swap = swapOf(a);
    if (swap)
        return swap.own ? a.getMobjectsToRemove() : [];
    return a?.animations ? firstParts(a).flatMap(looseAtStart) : [];
}
/** Take out what an animation removes at its end, but not what it brings in. */
function removeAfter(scene, anim, going, coming) {
    if (!going.length)
        return;
    const loose = new Set(looseIn(anim));
    offTop(scene, going.filter((m) => loose.has(m)));
    withdraw(scene, going.filter((m) => !loose.has(m)), new Set(coming.flatMap(familyOf)));
}
/** By what came to a place in a group: what was there before. */
const insteadOf = new WeakMap();
/** Whether `m` came to the place of `old` in a group, also by way of others. */
function tookPlaceOf(m, old) {
    const seen = new Set();
    for (let x = insteadOf.get(m)?.deref(); x && !seen.has(x); x = insteadOf.get(x)?.deref()) {
        if (x === old)
            return true;
        seen.add(x);
    }
    return false;
}
/**
 * Put `next` wherever `old` is: in the scene, and in every group there. In the scene when `old` is nowhere.
 * When `old` is part of a group, `next` leaves the places that it had on screen, else it would be drawn twice (#497).
 * Returns what takes it back.
 */
export function exchange(scene, old, next) {
    return noted(scene, () => {
        let found = false;
        const there = shown(scene);
        if (next !== old)
            makeWhole(scene, next, there);
        const took = new Set(); // the groups where `next` has the place of `old` now
        const places = [], wasTop = scene.mobjects.includes(next);
        const own = new Set([...old.getFamily(), ...next.getFamily()]), holdsOld = next.getFamily().includes(old);
        for (const group of there) {
            if (own.has(group))
                continue;
            const parts = shownParts(scene, group), here = parts.includes(old);
            // Not when `next` holds `old` (then its place is the only one), and not for the same mobject.
            const leaves = parts.includes(next) && old !== next && !holdsOld;
            if (leaves)
                places.push(group);
            if (!here)
                continue;
            // Both in one group: `next` moves to the place of `old`, or stays when it holds it.
            const at = group.submobjects.includes(next), rest = group.submobjects.filter((m) => m !== next);
            setMembers(group, !at || old === next ? group.submobjects.map((m) => (m === old ? next : m))
                : leaves || !parts.includes(next) ? rest.map((m) => (m === old ? next : m))
                    : group.submobjects.filter((m) => m !== old));
            found = true;
            took.add(group);
            if (old !== next)
                insteadOf.set(next, new WeakRef(old));
        }
        const top = scene.mobjects.includes(old);
        // A group that is not in the scene itself, while members of it are: they go with it.
        if (top)
            offTop(scene, [old]);
        else if (!found)
            withdraw(scene, [old], new Set(next.getFamily()));
        if (top || !found) {
            comeIn(scene, next, there);
            scene._restackForeground();
        }
        else if (wasTop && old !== next && !holdsOld)
            offTop(scene, [next]); // it is in the group now
        if (found)
            for (const group of places)
                if (!took.has(group))
                    setMembers(group, group.submobjects.filter((m) => m !== next));
        for (const group of took)
            restOf(scene).show(group, next);
        if (found && old !== next && !holdsOld)
            onlyIn(scene, next);
    });
}
const shownParts = (scene, m) => partsDrawn(m, restOf(scene));
/** Whether `m` is in the scene only as part of a group. */
const isPart = (scene, m) => !scene.mobjects.includes(m) && scene.mobjects.some((top) => shownFamily(scene, top).includes(m));
/** What comes into the scene when `anim` begins. Not what it replaces when that is there as part of a group: it would be drawn twice (#369). */
function comingIn(scene, anim) {
    const coming = anim.getMobjectsToIntroduce?.() ?? [];
    if (!coming.length)
        return [];
    const sources = replacedLater.get(inner(anim)) ?? sourcesOf(anim);
    noteFirst(anim, sources);
    return coming.filter((m) => !(sources.includes(m) && isPart(scene, m)));
}
/** By animation that begins with the group it is in: what is replaced anywhere in that group. When time goes back and it begins again, it brings in the same. */
const replacedLater = new WeakMap();
function noteFirst(anim, sources) {
    const a = inner(anim);
    if (a?.animations)
        for (const part of firstParts(a)) {
            replacedLater.set(inner(part), sources);
            noteFirst(part, sources);
        }
}
/** The animations in a group that are looked at when it begins: in a `Succession` the first one, as each of the others has its turn. */
const firstParts = (a) => (a._oneByOne ? a.timings.filter((t) => t.start <= 0).map((t) => t.anim) : a.animations ?? []);
/** The mobjects that the animation moves and does not bring in: those of its parts, without what a swap looks after by itself. */
function movedBy(anim) {
    const a = inner(anim), swap = swapOf(a);
    if (!a || swap)
        return !swap || swap.own ? [] : [swap.source];
    if (a.animations)
        return firstParts(a).flatMap(movedBy);
    return a.introducer || typeof a.mobject?.getFamily !== "function" ? [] : [a.mobject];
}
/** What the animation puts in the scene, at its start or at its end. */
function broughtBy(anim) {
    const a = inner(anim);
    if (!a)
        return [];
    const own = a.animations ? firstParts(a).flatMap(broughtBy) : a.getMobjectsToIntroduce?.() ?? [];
    return [...own, a.introduced, swapOf(a)?.target].filter(Boolean);
}
/** By member of a copy that an animation shows: what it is a copy of. */
const originals = new WeakMap();
/** A copy of `m` that an animation brings in on its own. It has the parts of `m` that are drawn when the animation begins. */
export function copyToShow(m) {
    const copy = m.copy(), from = familyOf(m), to = familyOf(copy);
    if (from.length === to.length)
        to.forEach((x, i) => originals.set(x, from[i]));
    return copy;
}
/** Say that `m`, made from a copy of {@link copyToShow}, stands for the same original. */
export function likeCopy(m, copy) {
    const from = familyOf(copy), to = familyOf(m);
    if (from.length === to.length)
        to.forEach((x, i) => { const o = originals.get(from[i]); if (o)
            originals.set(x, o); });
    return m;
}
function likeOriginals(scene, anims) {
    const rest = restOf(scene);
    if (!rest.any)
        return;
    let there;
    const clean = (m) => {
        const shape = originals.get(m), out = shape && rest.out(shape);
        if (out && (there ??= shown(scene)).has(shape)) {
            const left = m.submobjects.filter((part) => !out.has(originals.get(part)));
            if (left.length < m.submobjects.length)
                setMembers(m, left);
        }
        m.submobjects?.forEach(clean);
    };
    const visit = (anim) => {
        const a = inner(anim);
        if (a?.animations)
            firstParts(a).forEach(visit);
        else
            for (const m of [a?.mobject, a?.target])
                if (m?.submobjects)
                    clean(m);
    };
    anims.forEach(visit);
}
/** A shape turns into what its target draws: a part that is out can come in, and one that the target does not draw goes. See 4 of the rule. */
function comeWithTarget(scene, anims) {
    const rest = restOf(scene);
    if (!rest.any)
        return;
    const visit = (anim) => {
        const a = inner(anim);
        if (a?.animations) {
            firstParts(a).forEach(visit);
            return;
        }
        if (!a?._becomes || !a.mobject?.getFamily)
            return;
        const { target, aligned, change } = a._becomes();
        if (!target?.getFamily)
            return;
        const there = shown(scene), swap = !!activeSwap(a), grow = !!aligned && isVectorFamily(a.mobject) && isVectorFamily(target);
        let outNow; // what is out when it begins
        const isOutNow = (m) => (outNow ??= new Set([...there].flatMap((shape) => [...rest.out(shape) ?? []]))).has(m);
        /** Shapes that are not there, and the groups in them: they come in whole, so nothing is out of them. */
        const fresh = new Set();
        const findFresh = (x, inFresh) => {
            const is = x.points.length ? !there.has(x) : inFresh;
            if (is)
                fresh.add(x);
            for (const part of x.submobjects)
                findFresh(part, is);
        };
        findFresh(a.mobject, false);
        /** Whether the target draws `to`, a part of `y`. `gone`: it does not draw `y`. */
        const draws = (y, to, gone) => {
            if (gone || (there.has(y) && rest.out(y)?.has(to)))
                return false;
            if (swap || there.has(to))
                return true;
            const saved = savedAs(to, rest), from = madeFrom(to);
            if (saved)
                return saved === "shown";
            if (!from)
                return true;
            // Out of the shape that `y` was made from. The part can be in another shape as well. After `become()` in `.animate` it is a part of something else.
            const shape = madeFrom(y);
            return !(shape?.submobjects.includes(from) ? there.has(shape) && !fresh.has(shape) && rest.out(shape)?.has(from) : isOutNow(from));
        };
        /** The parts that the target has and does not draw. */
        const away = new Set();
        const collect = (y, gone) => y.submobjects.forEach((to) => {
            const isGone = !draws(y, to, gone);
            if (isGone)
                away.add(to);
            collect(to, isGone);
        });
        if (target !== a.mobject)
            collect(target, false);
        if (!away.size && !hasOut(rest, a.mobject))
            return;
        let some = false;
        /** `whole`: `x` itself comes in, so its parts do. */
        const pair = (x, y, whole, gone) => {
            if (x === y)
                return;
            const out = whole || (there.has(x) && !fresh.has(x)) ? rest.out(x) : undefined, came = new Set();
            for (const [part, to] of counterparts(x, y, grow)) {
                // Made from the shape itself, which has lost a member since: their places do not fit any more.
                const from = to && !swap && !there.has(to) && madeFrom(y) === x && !savedAs(to, rest) ? madeFrom(to) : undefined;
                const comes = !!to && draws(y, to, gone) && (!from || from === part);
                if (!whole && !out?.has(part)) {
                    // It has the place of the one that the target was made with. The target knows nothing of it, so its parts stay as they are.
                    if (to && from && from !== part && tookPlaceOf(part, from))
                        for (const m of familyOf(to))
                            away.delete(m);
                    else if (to)
                        pair(part, to, false, !comes);
                    continue;
                }
                if (came.has(part))
                    continue; // the same mobject twice in one shape
                if (!comes) {
                    // Out of both: it is not seen, and takes the look of its counterpart.
                    rest.hide(x, part);
                    if (to)
                        for (const m of familyOf(to))
                            away.delete(m);
                    continue;
                }
                came.add(part);
                if (there.has(part)) {
                    // It is drawn on its own. In the scene itself it goes back into the shape, in a group or in front it stays.
                    if (scene.mobjects.includes(part) && !scene._foreground?.includes(part)) {
                        offTop(scene, [part]);
                        rest.show(x, part);
                    }
                    else
                        rest.hide(x, part);
                    pair(part, to, false, false);
                    continue;
                }
                if (!whole) {
                    const look = lookOf(part);
                    for (const undo of undoing)
                        undo.push(() => putBack([[part, look]]));
                    for (const m of familyOf(part))
                        if (!there.has(m))
                            invisible(m);
                    some = true;
                }
                rest.show(x, part);
                pair(part, to, true, false);
            }
        };
        pair(a.mobject, target, false, false);
        if (some || away.size)
            change?.(away);
    };
    anims.forEach(visit);
}
/**
 * What a scene does before the animations that it plays begin: as CE's
 * `add_mobjects_from_animations()`, it adds the mobjects that they move and that
 * are not there yet (#508). Of a group of which some members are there, only the
 * others come in, so nothing is drawn twice and nothing changes its place.
 * In a `Succession` it happens at the turn of each animation, so that it draws
 * what separate plays draw; CE adds everything when the `Succession` begins.
 */
export function addAnimated(scene, anims) {
    likeOriginals(scene, anims);
    comeWithTarget(scene, anims);
    const moved = [...new Set(anims.flatMap(movedBy))].filter((m) => !scene.mobjects.includes(m));
    if (!moved.length)
        return;
    const brought = new Set(anims.flatMap(broughtBy).flatMap(familyOf));
    let there = new Set([...shown(scene), ...brought]);
    const frame = scene.camera?.frame;
    // What is drawn now, also when it leaves its place for something that holds it.
    const rest = restOf(scene), before = new Set();
    /** `whole`: the group that it is a member of had a part that was out, and has been made whole. */
    const add = (m, whole = false) => {
        // A group that is there can have a part that is out.
        if ((there.has(m) && isMoreThanItsMembers(m)) || m === frame || m._holdsOnlyAValue)
            return;
        if (there.has(m)) {
            // Another group can lose a part to it, and is not there any more.
            if (makeWhole(scene, m) || whole) {
                onlyIn(scene, m);
                there = new Set([...shown(scene), ...brought]);
            }
            return;
        }
        const any = hasOut(rest, m);
        if (any)
            for (const part of shown(scene))
                before.add(part);
        if (comeBack(scene, m, before)) {
            there = new Set([...shown(scene), ...brought]);
            return;
        }
        // One of its members can have left its place to go with it.
        const now = any ? shown(scene) : there;
        for (const part of familyOf(m))
            if (!now.has(part) && !brought.has(part))
                there.delete(part);
        if (familyOf(m).some((part) => there.has(part)) && !m.points.length) {
            for (const part of m.submobjects)
                add(part, whole || any);
            return;
        }
        // A shape with members of its own cannot come in without them: they leave their places in the scene, as in CE.
        offTop(scene, shownFamily(scene, m).filter((part) => part !== m));
        comeIn(scene, m, before);
        scene._restackForeground();
        for (const part of shownFamily(scene, m))
            there.add(part);
    };
    for (const m of moved)
        add(m);
}
/** What a scene does after `begin()` of an animation that it plays. */
export function enterScene(scene, anim) {
    comeWith(scene, comingIn(scene, anim), cameTogether(anim));
}
/** A part that has faded out, as the target of its shape does not draw it, is out then: it looks as in the target, and can come in again (#554). */
function takeFaded(scene, anim) {
    const a = inner(anim);
    if (a?.animations) {
        a.animations.forEach((part) => takeFaded(scene, part));
        return;
    }
    const faded = activeSwap(a) ? [] : a?._takeFaded?.() ?? [];
    if (!faded.length)
        return;
    const parts = new Set(faded.map((one) => one.part));
    // What is in it and has not faded is drawn somewhere else, and stays there.
    withdraw(scene, [...parts], new Set([...parts].flatMap(familyOf).filter((m) => !parts.has(m) && !isTransparent(m))));
    for (const { part, look } of faded)
        Object.assign(part, look);
}
const isTransparent = (m) => (typeof m.alignPointsWith === "function" ? [m.fillOpacity, m.strokeOpacity] : [m.opacity]).every((x) => Math.abs(x) < 1e-9);
/** What a scene does after `finish()` of an animation that it plays. The target takes the place of the source, also in a group. */
export function leaveScene(scene, anim) {
    takeFaded(scene, anim);
    const swap = activeSwap(anim);
    const coming = anim.getMobjectsToIntroduce?.() ?? [], going = anim.getMobjectsToRemove?.() ?? [];
    if (swap && !swap.own && swap.source !== swap.target && isPart(scene, swap.source)) {
        offTop(scene, [...coming, ...going].filter((m) => m !== swap.source && m !== swap.target));
        exchange(scene, swap.source, swap.target);
        return;
    }
    comeWith(scene, coming);
    removeAfter(scene, anim, going, [...coming.filter((m) => !going.includes(m)), anim.introduced, ...targetsOf(anim)].filter(Boolean));
    // ReplacementTransform introduces its target explicitly.
    if (anim.introduced && !swap?.own)
        scene.add(anim.introduced);
}
/** An animation in a group that ends when its time is over, and what it did to the scene. */
export class Turn {
    anim;
    scene;
    looks;
    out = [];
    /** Take back what its beginning and its end did to the scene. */
    unbegin = null;
    unend = null;
    constructor(anim, scene) {
        this.anim = anim;
        this.scene = scene;
        const a = inner(anim), swap = activeSwap(anim);
        // The matching transforms and the animations in a group look after themselves.
        const own = swap ? !!swap.own : !!a.animations;
        this.looks = new Map(own ? [] : [...new Set([swap?.source ?? a.mobject, ...anim.getMobjectsToIntroduce()].filter(Boolean))].map((m) => [m, lookOf(m)]));
    }
    /** Begin it. Before, what it moves comes in, as in a play() of its own; after, what it brings in at the start. */
    begin() {
        const { anim, scene } = this;
        this.unbegin = noted(scene, () => {
            addAnimated(scene, [anim]);
            anim.begin();
            enterScene(scene, anim);
        });
    }
    /** What Scene.play() does after an animation. */
    end() { this.unend = noted(this.scene, () => this.leave()); }
    leave() {
        const { anim, scene } = this, swap = activeSwap(anim);
        anim.finish();
        if (swap?.own)
            return;
        takeFaded(scene, anim);
        const coming = anim.getMobjectsToIntroduce(), going = anim.getMobjectsToRemove();
        if (swap && swap.source !== swap.target) {
            const loose = [...coming, ...going].filter((m) => m !== swap.source && m !== swap.target);
            this.take(loose, coming);
            // It came in by itself; in a group it is there already, and the target takes that place alone.
            if (coming.includes(swap.source))
                offTop(scene, [swap.source]);
            exchange(scene, swap.source, swap.target);
            if (swap.restore)
                putBack(this.looks);
            this.out = [swap.source, ...loose];
            return;
        }
        comeWith(scene, coming);
        this.out = going;
        this.take(going, []);
        if (anim.introduced)
            scene.add(anim.introduced);
    }
    take(going, coming) {
        offTop(this.scene, going.filter((m) => coming.includes(m)));
        removeAfter(this.scene, this.anim, going.filter((m) => !coming.includes(m)), coming.filter((m) => !going.includes(m)));
    }
    /** Everything as before it began. */
    undo() {
        const { anim } = this;
        this.unend?.();
        if (anim._rewind)
            anim._rewind();
        else {
            anim.interpolate(0);
            anim.finished = false;
        }
        this.unbegin?.();
        putBack(this.looks);
    }
    /** What it took out, as far as nothing has put it, or a part of it, in again. */
    removed() {
        if (activeSwap(this.anim)?.own)
            return this.anim.getMobjectsToRemove();
        const there = shown(this.scene);
        return this.out.filter((m) => !familyOf(m).some((part) => there.has(part)));
    }
}
//# sourceMappingURL=hand_over.js.map