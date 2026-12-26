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
export declare const isGone: (scene: object, m: Mobject) => boolean;
export declare function takeOut(scene: any, mobjects: Mobject[]): void;
export declare function putIn(scene: any, mobjects: Mobject[]): void;
/** Put `next` wherever `old` is: in the scene, and in every group there. In the scene when `old` is nowhere. */
export declare function exchange(scene: any, old: Mobject, next: Mobject): void;
/** An animation in a group that ends when its time is over, and what it did to the scene. */
export declare class Turn {
    readonly anim: any;
    private readonly scene;
    private looks;
    private added;
    private out;
    /** Of those, the ones that were in the scene itself and not put there by this. */
    private taken;
    private swapped;
    constructor(anim: any, scene: any);
    /** Put in what comes in at the start. */
    enter(): void;
    /** What Scene.play() does after an animation. */
    end(): void;
    private take;
    /** Everything as before it began. */
    undo(over: boolean): void;
    /** What it took out, as far as nothing has put it in again. */
    removed(): Mobject[];
}
//# sourceMappingURL=hand_over.d.ts.map