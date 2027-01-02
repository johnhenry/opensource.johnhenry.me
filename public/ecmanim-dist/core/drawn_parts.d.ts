type Facts = {
    /** By shape: the parts that are out of it. A set that is kept somewhere else is never changed, only replaced. */
    hidden: ReadonlySet<any>;
    /** The groups that were split. */
    split: true;
    /** The parts that came back into their shape: adding one of them again changes nothing. */
    back: true;
};
type Kind = keyof Facts;
/** What was remembered at some moment, of what has changed since. */
export type Note = {
    [K in Kind]: Map<object, Facts[K] | undefined>;
};
export interface Change<K extends Kind = Kind> {
    kind: K;
    key: object;
    before: Facts[K] | undefined;
    after: Facts[K] | undefined;
}
/** What one scene remembers. It does not keep a mobject alive. */
export declare class Rest {
    /** Whether a part was ever out. When not, there is nothing to look for. */
    any: boolean;
    /** Another number whenever something that is remembered changes. */
    version: number;
    private readonly facts;
    private readonly parts;
    /** The sets that only this holds. To copy a set for each of its many parts takes long. */
    private readonly ours;
    private notes;
    private readonly scene;
    constructor(scene: {
        mobjects: readonly any[];
    });
    /** What the scene draws. Nothing once the scene is gone. */
    get list(): readonly any[];
    /** Whether the scene is gone. */
    get gone(): boolean;
    get<K extends Kind>(kind: K, key: object): Facts[K] | undefined;
    set<K extends Kind>(kind: K, key: object, value: Facts[K] | undefined): void;
    private noteBefore;
    /** The parts that are out of `shape`, for now: a set that can change. */
    out(shape: object): ReadonlySet<any> | undefined;
    /** Whether `part` was ever out of a shape. */
    wasOut(part: object): boolean;
    hide(shape: object, part: any): void;
    show(shape: object, part: any): void;
    private change;
    /** From now on note what changes, as long as the note is kept. */
    note(): Note;
    /** End a note. Returns what has changed. */
    close(note: Note): Change[];
    /** Everything as it was when the note began. The note goes on. */
    recall(note: Note): void;
}
/** Say that `list` is what a scene draws, with what it hides. */
export declare function belongsTo(list: readonly any[], rest: Rest): void;
/** Called when `part` was added to `shape` and was not in it: it is not out of it any more. */
export declare function joined(shape: object, part: object): void;
/** A copy of `m` to change and to turn `m` into. A part that is out of `m` is no part of its own there. */
export declare function targetFrom<T extends {
    copy(): any;
    getFamily(): any[];
}>(m: T): T;
/** `m` has new parts that are its own, whatever they are copies of. Not when `m` is itself something to turn into. */
export declare function ownParts(m: any): void;
export declare const madeFrom: (part: object) => object | undefined;
/** `copy` is a copy of `m`: it stands for the same as `m`, and its parts for those that are out of `m` now. */
export declare function copied(m: any, copy: any): void;
/** Whether `part` belongs to a saved state, and if so, whether the scene showed it then. */
export declare function savedAs(part: object, rest: Rest): "shown" | "out" | undefined;
/** `m` comes into a scene, where it is whole: 4 of the rule. */
export declare function forgetSaved(m: any): void;
/** The first of what a scene draws, in the order in which it is drawn, that `test` is true for. Much faster than to make a list of it all. */
export declare function findDrawn(rest: Rest, test: (m: any) => boolean): any;
/** A copy of `m` that knows what is shown of `m` now: see 4 of the rule. A part that is drawn somewhere else is seen, so it is not out. */
export declare function savedFrom<T extends {
    copy(): any;
    getFamily(): any[];
}>(m: T): T;
/** Run `fn`, which gives `m` the parts of a saved state. A scene that draws `m` shows of them what it showed when they were saved. */
export declare function showAsSaved(m: any, fn: () => void): void;
/** Run `fn`, which draws or measures `list` and returns when it is done. A list no scene knows is taken as it is, or as the one around it. */
export declare function drawing<T>(list: object, fn: () => T): T;
/** The members of `m` that are drawn. */
export declare function partsDrawn(m: any, rest?: Rest | null): any[];
/** `m` and everything in it that is drawn. */
export declare function familyDrawn(m: any, rest?: Rest | null): any[];
/** Take what is not drawn of the mobjects in `list` out of their copies: nobody would hide it there. Returns the copies. */
export declare function dropHidden<T>(list: readonly T[], copies: T[]): T[];
export {};
//# sourceMappingURL=drawn_parts.d.ts.map