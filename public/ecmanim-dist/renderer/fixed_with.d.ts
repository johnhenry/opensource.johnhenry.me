/** Place `highlight` on the screen as `target` is, also when only a group around `target` is fixed. */
export declare function fixWith(highlight: object, target: object): void;
export declare const isFixedWith: (highlight: object) => boolean;
/** How a mobject is fixed: `label` is the outermost mobject with a fixed orientation around it. */
export interface FixedPlace {
    frame: boolean;
    label: any;
}
/** The place of each highlight in the tree that is drawn about something in the tree. Null when there is none. */
export declare function highlightPlaces(mobjects: any[]): Map<any, FixedPlace> | null;
//# sourceMappingURL=fixed_with.d.ts.map