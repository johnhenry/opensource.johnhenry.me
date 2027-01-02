import { Rest } from "../core/drawn_parts.ts";
import type { Mobject } from "../mobject/Mobject.ts";
export interface Swap {
    source: Mobject;
    target: Mobject;
    /** The animation does it by itself in finish(), and undoes it in _rewind(). */
    own?: boolean;
    /** The source looks as it did before once the target has taken its place. */
    restore?: boolean;
    /** Only when another swap in the same play goes on with the target, or this one with the target of another. */
    onlyInChain?: boolean;
}
/** Say that `anim`, a group, replaces one mobject by another. */
export declare function setSwap(anim: object, swap: Swap): void;
/** The swap `anim` itself makes at its end, if any. */
export declare function activeSwap(anim: any): Swap | undefined;
/** Find the swaps in the animation about to be played that go on from one another. */
export declare function noteChains(anim: any): void;
/** What the animation, or one inside it, puts in the scene in the place of something else. */
export declare function targetsOf(anim: any): Mobject[];
/** What the animation, or one inside it, takes the place of. Not for the matching transforms, which put their source back by themselves. */
export declare function sourcesOf(anim: any): Mobject[];
/** Whether the animation moves one of these mobjects. */
export declare function touches(anim: any, mobjects: Set<Mobject>): boolean;
export interface Look {
    copy: Mobject;
    children: Map<Mobject, Mobject[]>;
}
export declare function lookOf(m: Mobject): Look;
export declare function putBack(looks: Iterable<[Mobject, Look]>): void;
/** @internal What a scene remembers of the mobjects that were taken out of it, or taken apart in it. The rule is in core/drawn_parts.ts. */
export declare function restOf(scene: any): Rest;
/** @internal What the scene draws from now on. */
export declare function setList(scene: any, list: Mobject[]): void;
/** @internal Before a frame of the scene is drawn or measured: its list can have been replaced from outside. */
export declare function noteList(scene: any): void;
/** What of `m` the scene draws, when it draws `m`. */
export declare const shownFamily: (scene: any, m: Mobject) => Mobject[];
/** Everything the scene draws. */
export declare function shown(scene: any): Set<Mobject>;
/**
 * What the scene draws, kept while many mobjects come in one after the other, so that it is not looked up for each of
 * them. It is made anew when the scene or what it remembers has changed in another way than by {@link Drawn.came}.
 * It does not see it when `submobjects` is changed by hand. So it lives only as long as nobody else can do that, or is
 * checked at the end: see {@link together}.
 */
declare class Drawn {
    private readonly scene;
    private set;
    private list;
    private length;
    private version;
    constructor(scene: any);
    get all(): Set<Mobject>;
    /** Whether it has `m`, without looking anything up. */
    claims(m: Mobject): boolean;
    private get isCurrent();
    /** `family` was not drawn, and is the last in the scene now. */
    came(family: Mobject[]): void;
    private stamp;
}
/**
 * Run `fn`, in which the animations of one `play()` begin or end. What they bring in is looked up in one {@link Drawn}.
 * An animation can change `submobjects` by itself when it begins, so at the end everything that came is looked up once
 * more in what is really drawn.
 */
export declare function together(scene: any, fn: () => void): void;
/** The scene as text for the cache key: which parts are not drawn. Empty in most scenes. */
export declare function hiddenText(scene: any): string;
/** Take mobjects out where they are in the scene themselves. Where they are part of a group they stay, unlike with `scene.remove()`. */
export declare function offTop(scene: any, mobjects: Mobject[]): void;
/** What is asked to come in while `run` is at work. A group that it takes apart leaves members in the scene that are not among them. */
export declare function cameIn(scene: any, run: () => unknown): Promise<Set<Mobject>>;
/**
 * Every way into the scene is this one, {@link bringTo} or {@link putInPlace}. A mobject without a place comes in on top.
 * What of it is drawn somewhere else goes with it: 7 of the rule.
 */
export declare function comeIn(scene: any, m: Mobject, there?: Set<Mobject>, drawn?: Drawn): void;
/** Several mobjects come in. The parts of a group all leave it, also when it falls apart with the first of them. */
export declare function comeInAll(scene: any, mobjects: Mobject[]): void;
/** Bring mobjects in at the front or at the back, or without anything else. What is there already moves. */
export declare function bringTo(scene: any, place: "front" | "back" | "alone", mobjects: Mobject[]): void;
/** Put `next` where the scene draws `old` first. Returns whether it draws it. */
export declare function putInPlace(scene: any, old: Mobject, next: Mobject): boolean;
/**
 * Take mobjects out of the scene, wherever they are in it (#527). With a group its
 * members go too, also when they are in the scene on their own. When only a part
 * of a group goes, the others take the place of the group in the scene, and the
 * group itself keeps all its members: CE's `restructure_mobjects()`. A shape with
 * members of its own stays and keeps the part, which is not drawn any more: 1 and 2 of
 * the rule in core/drawn_parts.ts. CE takes the shape out as well. What is in `keep` stays, unless it was asked for by name,
 * and so does what is in `except`.
 */
export declare function withdraw(scene: any, mobjects: Mobject[], keep?: Set<Mobject>, except?: Mobject): void;
/** Do something to what is in the scene. Returns what takes exactly that back, also when the scene has changed since; a second time it does nothing. */
export declare function noted(scene: any, fn: () => void): () => void;
/** What an animation leaves in the scene that does not belong there when it has been played back to its start: the pieces of a matching transform. */
export declare function looseAtStart(anim: any): Mobject[];
/**
 * Put `next` wherever `old` is: in the scene, and in every group there. In the scene when `old` is nowhere.
 * When `old` is part of a group, `next` leaves the places that it had on screen, else it would be drawn twice (#497).
 * Returns what takes it back.
 */
export declare function exchange(scene: any, old: Mobject, next: Mobject): () => void;
/** A copy of `m` that an animation brings in on its own. It has the parts of `m` that are drawn when the animation begins. */
export declare function copyToShow<T extends Mobject>(m: T): T;
/** Say that `m`, made from a copy of {@link copyToShow}, stands for the same original. */
export declare function likeCopy<T extends Mobject>(m: T, copy: Mobject): T;
/**
 * What a scene does before the animations that it plays begin: as CE's
 * `add_mobjects_from_animations()`, it adds the mobjects that they move and that
 * are not there yet (#508). Of a group of which some members are there, only the
 * others come in, so nothing is drawn twice and nothing changes its place.
 * In a `Succession` it happens at the turn of each animation, so that it draws
 * what separate plays draw; CE adds everything when the `Succession` begins.
 */
export declare function addAnimated(scene: any, anims: any[]): void;
/** What a scene does after `begin()` of an animation that it plays. */
export declare function enterScene(scene: any, anim: any): void;
/** What a scene does after `finish()` of an animation that it plays. The target takes the place of the source, also in a group. */
export declare function leaveScene(scene: any, anim: any): void;
/** An animation in a group that ends when its time is over, and what it did to the scene. */
export declare class Turn {
    readonly anim: any;
    private readonly scene;
    private looks;
    private out;
    /** Take back what its beginning and its end did to the scene. */
    private unbegin;
    private unend;
    constructor(anim: any, scene: any);
    /** Begin it. Before, what it moves comes in, as in a play() of its own; after, what it brings in at the start. */
    begin(): void;
    /** What Scene.play() does after an animation. */
    end(): void;
    private leave;
    private take;
    /** Everything as before it began. */
    undo(): void;
    /** What it took out, as far as nothing has put it, or a part of it, in again. */
    removed(): Mobject[];
}
export {};
//# sourceMappingURL=hand_over.d.ts.map