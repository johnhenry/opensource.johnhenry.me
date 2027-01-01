import { Color } from "../core/color.ts";
import type { Effect } from "../core/effects.ts";
import type { Vec3, ColorLike } from "../core/types.ts";
import type { Fingerprinter } from "../scene/fingerprint.ts";
/**
 * Run `fn` and give back the mobject IDs it consumed, so scratch geometry (a diagnostic overlay, a preview) does not
 * shift the IDs of the objects the author creates next. Anything `fn` builds must not be added to a scene: its IDs
 * will be handed out again. Internal: not exported from the package entry points.
 */
export declare function preserveMobjectIds<T>(fn: () => T): T;
/**
 * Write the state of `source` into `target` member by member, keeping the
 * identity (and updaters) of every member of `target`'s family. This is what
 * `Scene.restoreState()` uses: `become()` copies the top mobject's data but
 * replaces its children with copies, which would detach every child the scene
 * code still holds.
 *
 * `source` must be a throwaway copy with the tree shape `target` had when
 * `children` was recorded (`children` maps a member to its submobject list at
 * that time). Data and extra fields are taken from `source` (not copied
 * again), each member gets its recorded children back, and properties that
 * name a family member (`axes.xAxis`) are pointed at `target`'s own members.
 * Where the shapes no longer line up, that subtree takes `source`'s children,
 * as `become()` does. Internal: not exported from the package entry points.
 */
export declare function transplantFamilyState(target: Mobject, source: Mobject, children: Map<Mobject, Mobject[]>): void;
/** Base configuration accepted by every Mobject constructor. */
export interface MobjectConfig {
    name?: string;
    color?: ColorLike;
    opacity?: number;
    zIndex?: number;
    [key: string]: any;
}
/** An updater callback invoked each frame with the mobject and a time delta. */
export type Updater = (mob: Mobject, dt: number) => void;
/** Options of `Mobject.copy()`. */
export interface CopyOptions {
    /** Keep the updaters on the copy (and on its family). Default false: a copy has no updaters. */
    keepUpdaters?: boolean;
}
/**
 * Updaters registered with `{ stage: "after-placement" }` (see
 * `Mobject.addUpdater`); the scene only walks the family for them while this
 * count is non-zero, so scenes that never use the stage pay nothing.
 */
export declare const afterPlacementClock: {
    count: number;
};
/** An axis-aligned bounding box in world space. */
export interface BoundingBox {
    min: number[];
    max: number[];
}
/** Keyword options for `Mobject.nextTo` / `Mobject.arrange` (Manim CE `next_to` kwargs). */
export interface NextToOptions {
    buff?: number;
    alignedEdge?: number[];
    submobjectToAlign?: Mobject | null;
    indexOfSubmobjectToAlign?: number | null;
    coorMask?: number[];
}
export declare class Mobject {
    id: number;
    points: number[][];
    /** The parts of it. Change them with `add()`, `insert()`, `addToBack()` and `remove()`. After a change of the list by hand, `scene.add(part)` draws a part that was taken out of the scene. */
    submobjects: Mobject[];
    name: string;
    /**
     * Backing field for `.color`. Subclasses (e.g. VMobject.setColor) write
     * here directly to avoid re-entering the `color` setter below.
     */
    protected _color: Color;
    opacity: number;
    zIndex: number;
    updaters: Updater[];
    updatingSuspended: boolean;
    savedState?: Mobject;
    target?: Mobject;
    /** Opt-in marker read by CanvasRenderer's static-subtree render cache
     *  (set via cacheStatic()). Mainly helps static-camera scenes with many
     *  unchanging elements (dense axis labels, background grids). */
    _cacheStatic?: boolean;
    /** Visual effects (blur/glow/shadow/colorAdjust/noise) applied by the
     *  renderer at draw time -- see the fluent helpers in the style section
     *  below and src/core/effects.ts for renderer support notes. */
    effects?: Effect[];
    /** Canvas blend mode for this mobject's own draw (Motion Canvas
     *  `compositeOperation`), e.g. "multiply", "screen", "destination-out".
     *  Applies against whatever is already on the canvas beneath it; scope it
     *  with a CompositeGroup to blend only against siblings. Canvas backends
     *  only. */
    compositeOperation?: GlobalCompositeOperation;
    constructor(config?: MobjectConfig);
    /**
     * Raw assignment (`mob.color = "#E8833A"`) forwards to `setColor()` so it
     * actually recolors the render (subclasses like VMobject read
     * strokeColor/fillColor, not this field, for drawing) instead of silently
     * updating a field nothing downstream looks at.
     */
    get color(): Color;
    set color(value: ColorLike);
    add(...mobs: (Mobject | Mobject[])[]): this;
    remove(...mobs: (Mobject | Mobject[])[]): this;
    [Symbol.iterator](): Iterator<Mobject>;
    getFamily(): Mobject[];
    allPoints(): Generator<number[]>;
    applyToPoints(fn: (p: number[]) => number[]): this;
    shift(...vectors: number[][]): this;
    moveTo(pointOrMobject: Mobject | number[], aboutEdge?: number[]): this;
    /**
     * @internal Refuses a value that would turn the points into NaN. NaN for a
     * mobject without points, as in `scale(width / emptyGroup.getWidth())`, is let through:
     * there is nothing to lose.
     */
    protected _checkNumber(v: unknown, what: string): void;
    /**
     * Scale about the centre, or about `aboutPoint`. The factor can be given by
     * name, as `scale(scale_factor=2)` in CE: `scale({ scaleFactor: 2 })`. The
     * radii of a `DotCloud` in the group are scaled too, unless `scaleRadii` is
     * false. One factor per axis leaves them.
     */
    scale(factor: number | number[] | {
        scaleFactor: number | number[];
        aboutPoint?: number[];
        scaleRadii?: boolean;
    }, opts?: {
        aboutPoint?: number[];
        scaleRadii?: boolean;
    }): this;
    stretch(factor: number, dim: number, { aboutPoint }?: {
        aboutPoint?: number[];
    }): this;
    /** Motion-Canvas parity (findAll): every descendant (including self)
     *  matching the predicate — e.g. `findAll(view, (m) => m instanceof Text)`. */
    findAll<T extends Mobject = Mobject>(predicate: (m: Mobject) => boolean): T[];
    /** manim parity (replace): move onto `other` and match its size along
     *  `dimToMatch` (0=width, 1=height); `stretch` matches BOTH dimensions. */
    replace(other: Mobject, { dimToMatch, stretch }?: {
        dimToMatch?: number;
        stretch?: boolean;
    }): this;
    /** manim parity: rotate about the world origin (not the mobject center). */
    rotateAboutOrigin(angle: number | {
        angle: number;
        axis?: number[];
    }, axis?: number[]): this;
    /** Rotate by `angle` radians about the centre, or about `aboutPoint`. The angle can be given by name, as `rotate(angle=PI)` in CE: `rotate({ angle: PI, axis: RIGHT })`. */
    rotate(angle: number | {
        angle: number;
        axis?: number[];
        aboutPoint?: number[];
    }, opts?: {
        axis?: number[];
        aboutPoint?: number[];
    }): this;
    flip(axis?: number[], opts?: {
        aboutPoint?: number[];
    }): this;
    getBoundingBox(): BoundingBox;
    getCenter(): Vec3;
    getBoundaryPoint(direction: number[]): Vec3;
    getWidth(): number;
    getHeight(): number;
    getDepth(): number;
    getTop(): Vec3;
    getBottom(): Vec3;
    getLeft(): Vec3;
    getRight(): Vec3;
    getCorner(dir: number[]): Vec3;
    /** CE `get_critical_point(direction)`: the bounding-box point picked per axis by the sign of `direction` (min, centre or max). */
    getCriticalPoint(direction: number[]): Vec3;
    /** CE `get_edge_center(direction)`: the centre of the bounding-box edge (or face) in `direction`. */
    getEdgeCenter(direction: number[]): Vec3;
    /** CE `get_zenith()`: the centre of the bounding box's +z face. */
    getZenith(): Vec3;
    /** CE `get_nadir()`: the centre of the bounding box's -z face. */
    getNadir(): Vec3;
    /** CE `get_num_points()`: how many points this mobject itself has. */
    getNumPoints(): number;
    /** CE `has_points()`. */
    hasPoints(): boolean;
    /** CE `has_no_points()`. */
    hasNoPoints(): boolean;
    /** CE `family_members_with_points()`: the family members that have points of their own. */
    familyMembersWithPoints(): Mobject[];
    /** CE `nonempty_submobjects()`: direct submobjects that have points or submobjects. */
    nonemptySubmobjects(): Mobject[];
    setWidth(w: number | {
        width: number;
        stretch?: boolean;
    }, stretch?: boolean): this;
    setHeight(h: number | {
        height: number;
        stretch?: boolean;
    }, stretch?: boolean): this;
    toEdge(edge: number[], buff?: number | {
        buff?: number;
    }, frame?: {
        width: number;
        height: number;
    }): this;
    /** @internal The gap of toEdge() and its kind: a number, or `{ buff }` as `to_edge(UP, buff=0.3)` in CE. */
    private _borderBuff;
    toCorner(corner: number[], buff?: number | {
        buff?: number;
    }, frame?: {
        width: number;
        height: number;
    }): this;
    center(): this;
    nextTo(mobjectOrPoint: Mobject | number[], direction?: number[], buff?: number | NextToOptions, alignedEdge?: number[] | NextToOptions | null, submobjectToAlign?: Mobject | null, indexOfSubmobjectToAlign?: number | null, coorMask?: number[]): this;
    setColor(color: ColorLike): this;
    /** setColor() on this mobject only, leaving its submobjects' colours alone. */
    private _setOwnColor;
    /** CE `VMobject.get_color()`: the fill colour when there is a fill, else the stroke colour. */
    private _drawnColor;
    /** Family members that draw something themselves: those with points, and raster text. */
    private _colorableFamily;
    /**
     * CE `set_submobject_colors_by_gradient(*colors)`: colour the family members
     * that draw something in sequence, evenly spaced along the gradient through
     * `colors`. Each member gets one flat colour. One colour is the same as
     * `setColor`.
     */
    setSubmobjectColorsByGradient(...colors: ColorLike[]): this;
    /**
     * CE `set_submobject_colors_by_radial_gradient(center, radius, inner_color,
     * outer_color)`: colour each family member by how far its centre is from
     * `center` (default this mobject's centre), from `innerColor` there to
     * `outerColor` at `radius` and beyond.
     */
    setSubmobjectColorsByRadialGradient(center?: number[] | null, radius?: number, innerColor?: ColorLike, outerColor?: ColorLike): this;
    /** CE `set_colors_by_radial_gradient`: same as {@link setSubmobjectColorsByRadialGradient}. */
    setColorsByRadialGradient(center?: number[] | null, radius?: number, innerColor?: ColorLike, outerColor?: ColorLike): this;
    /**
     * CE `fade_to(color, alpha, family=True)`: move each family member's own
     * colour the fraction `alpha` of the way to `color`. As in CE a shape's
     * colour is its fill colour when it has a fill, otherwise its stroke colour,
     * and the result is set on both.
     */
    fadeTo(color: ColorLike, alpha: number, family?: boolean): this;
    /** CE `to_original_color()`: give the whole family this mobject's own colour (its fill colour when it has a fill, else its stroke colour). */
    toOriginalColor(): this;
    setOpacity(o: number): this;
    fade(darkness?: number): this;
    addEffect(...effects: Effect[]): this;
    clearEffects(): this;
    blur(radius: number): this;
    glow(radius: number, color?: ColorLike, strength?: number): this;
    dropShadow(opts?: {
        blur?: number;
        color?: ColorLike;
        offsetX?: number;
        offsetY?: number;
    }): this;
    colorAdjust(opts: {
        brightness?: number;
        contrast?: number;
        saturate?: number;
        hueRotate?: number;
        grayscale?: number;
    }): this;
    noise(amount: number, opts?: {
        monochrome?: boolean;
        seed?: number;
    }): this;
    get animate(): any;
    /**
     * GL `mob.always.method(...)`: call the method on every frame.
     * `label.always.nextTo(dot, UP)` is `always(label, "nextTo", dot, UP)`. Each
     * call gives the builder back, so calls can be chained. Untyped, like
     * `animate`; the function form checks the name and the arguments.
     */
    get always(): any;
    set always(value: any);
    /**
     * GL `mob.f_always.method(...)`: as {@link always}, with a function for each
     * argument that is called on every frame: `dot.fAlways.setX(() => x.getValue())`.
     */
    get fAlways(): any;
    set fAlways(value: any);
    /**
     * What an updater does is hidden in its function, so while one runs, the
     * segments are drawn on every render and not taken from the partial-movie
     * cache. `config.hashExtra` returns, as text, everything the updater reads
     * besides the mobjects on screen; with it the segments are cached, and a
     * change of that text draws them again:
     *
     * ```ts
     * flock.addUpdater((_m, dt) => flock.step(dt), {
     *   hashExtra: () => `${flock.perceptionRadius}:${flock.maxForce}`,
     * });
     * ```
     *
     * It is called once per segment, before the segment's first frame, with an
     * object whose `mobject(m)` and `value(v)` turn a mobject or an option into
     * text. Leaving something out of the text can replay old frames.
     */
    addUpdater(fn: Updater, config?: {
        hashExtra?: (print: Pick<Fingerprinter, "mobject" | "animation" | "value" | "cannotRead">) => string;
        stage?: "update" | "after-placement";
        /** CE `add_updater(index=...)`: insert at this position in the updater list instead of appending (negative counts from the end, as `Array.prototype.splice`). */
        index?: number;
        /** CE `add_updater(call_updater=True)`: also run the updater once now, with `dt = 0`. */
        callUpdater?: boolean;
    }): this;
    clearUpdaters(): this;
    update(dt: number): this;
    /** Run only the `stage: "after-placement"` updaters (family-deep), as the scene does after the placement hook. */
    updateAfterPlacement(dt: number): this;
    /** Opt into CanvasRenderer's static-subtree render cache: on an
     *  unchanged frame (same geometry/style AND camera state), the renderer
     *  blits a cached bitmap instead of re-walking this mobject's bezier
     *  path. Best for elements that rarely change (dense axis labels,
     *  background grids) in a mostly-static-camera scene. */
    cacheStatic(enabled?: boolean): this;
    hasUpdaters(): boolean;
    become(mobject: Mobject, { matchHeight, matchWidth, matchDepth, matchCenter, stretch, }?: {
        matchHeight?: boolean;
        matchWidth?: boolean;
        matchDepth?: boolean;
        matchCenter?: boolean;
        stretch?: boolean;
    }): this;
    /**
     * Draw this mobject (and its family) in screen space, ignoring the 3D
     * camera, like a HUD or title (ManimGL's `fix_in_frame`). Sets the same
     * flag as `ThreeDScene.addFixedInFrameMobjects()`, on every family member,
     * but does not add the mobject to a scene. It only has an effect where
     * that flag is read: under a 3D camera, in the Canvas renderer's z-buffer
     * path and in the Three/WebGL renderer.
     */
    fixInFrame(): this;
    /** Undo `fixInFrame()` for this mobject and its family (ManimGL's `unfix_from_frame`). */
    unfixFromFrame(): this;
    /** Whether `fixInFrame()` (or `addFixedInFrameMobjects`) flagged this mobject itself. */
    isFixedInFrame(): boolean;
    /**
     * Keep this mobject (and its family) turned to the viewer: its centre moves
     * with the 3D camera, but it is not turned or drawn in perspective, like a
     * label at a point. Sets the same flag as
     * `ThreeDScene.addFixedOrientationMobjects()`, on every family member, and
     * is read in the same places as that of {@link Mobject.fixInFrame}. It does
     * not add the mobject to a scene.
     */
    fixOrientation(): this;
    /** Undo `fixOrientation()` for this mobject and its family. */
    unfixOrientation(): this;
    /** Whether `fixOrientation()` (or `addFixedOrientationMobjects`) flagged this mobject itself. */
    isFixedOrientation(): boolean;
    saveState(): this;
    restore(): this;
    generateTarget(useDeepcopy?: boolean): Mobject;
    /** CE / GL `length_over_dim(dim)`: the bounding-box extent along axis `dim` (0 = x, 1 = y, 2 = z). */
    lengthOverDim(dim: number): number;
    alignTo(mobjectOrPoint: Mobject | number[], direction?: number[]): this;
    private getCoordFromRef;
    matchColor(mobject: Mobject): this;
    matchDimSize(mobject: Mobject, dim: number): this;
    matchWidth(mobject: Mobject): this;
    matchHeight(mobject: Mobject): this;
    matchDepth(mobject: Mobject): this;
    matchCoord(mobject: Mobject, dim: number, direction?: number[]): this;
    matchX(mobject: Mobject, direction?: number[]): this;
    matchY(mobject: Mobject, direction?: number[]): this;
    matchZ(mobject: Mobject, direction?: number[]): this;
    matchPoints(mobject: Mobject): this;
    getCoord(dim: number, direction?: number[]): number;
    setCoord(value: number, dim: number, direction?: number[]): this;
    getX(direction?: number[]): number;
    getY(direction?: number[]): number;
    getZ(direction?: number[]): number;
    setX(x: number | {
        x: number;
        direction?: number[];
    }, direction?: number[]): this;
    setY(y: number | {
        y: number;
        direction?: number[];
    }, direction?: number[]): this;
    setZ(z: number | {
        z: number;
        direction?: number[];
    }, direction?: number[]): this;
    rescaleToFit(length: number, dim: number, stretch: boolean): this;
    scaleToFitWidth(w: number | {
        width: number;
    }): this;
    scaleToFitHeight(h: number | {
        height: number;
    }): this;
    scaleToFitDepth(d: number | {
        depth: number;
    }): this;
    stretchToFitWidth(w: number | {
        width: number;
    }): this;
    stretchToFitHeight(h: number | {
        height: number;
    }): this;
    stretchToFitDepth(d: number | {
        depth: number;
    }): this;
    applyPointsFunctionAboutPoint(fn: (points: number[][]) => number[][], aboutPoint?: number[]): this;
    applyFunction(fn: (p: number[]) => number[]): this;
    applyMatrix(matrix: number[][], { aboutPoint }?: {
        aboutPoint?: number[];
    }): this;
    applyComplexFunction(fn: (z: {
        re: number;
        im: number;
    }) => {
        re: number;
        im: number;
    } | number[], { aboutPoint }?: {
        aboutPoint?: number[];
    }): this;
    addToBack(...mobs: (Mobject | Mobject[])[]): this;
    insert(index: number, mob: Mobject): this;
    sort(fn?: (mob: Mobject) => number): this;
    /** Put the submobjects in a random order. It follows the seed of the scene, see `random()`. */
    shuffle(): this;
    invert(): this;
    arrange(direction?: number[], buff?: number | (NextToOptions & {
        center?: boolean;
    }), options?: NextToOptions & {
        center?: boolean;
    }): this;
    arrangeInGrid({ rows, cols, buff, rowHeights, colWidths, flowOrder, cellAlignment, rowAlignments, colAlignments, uniformCells, }?: {
        rows?: number;
        cols?: number;
        buff?: number | [number, number];
        rowHeights?: number[];
        colWidths?: number[];
        /** Fill order (CE `flow_order`): "rd", "dr", "ld", "dl", "ru", "ur",
         *  "lu" or "ul". "rd" fills rightwards, then downwards. */
        flowOrder?: string;
        /** Which side or corner of its cell each member sits at, e.g. `UL` (CE
         *  `cell_alignment`). Default centred. */
        cellAlignment?: number[];
        /** One letter per row, top to bottom: "u", "c" or "d" (CE
         *  `row_alignments`). Wins over `cellAlignment`; also sets the number of
         *  rows when `rows` is not given. */
        rowAlignments?: string;
        /** One letter per column, left to right: "l", "c" or "r" (CE
         *  `col_alignments`). Wins over `cellAlignment`; also sets the number of
         *  columns when `cols` is not given. */
        colAlignments?: string;
        /** Give every cell the width of the widest and the height of the tallest
         *  member. Default false: each column is as wide as its own widest member
         *  and each row as tall as its own tallest one, as in CE. */
        uniformCells?: boolean;
    }): this;
    getAllPoints(): number[][];
    getStartAndEnd(): [Vec3, Vec3];
    getMidpoint(): Vec3;
    pointFromProportion(alpha: number): number[];
    getCenterOfMass(): Vec3;
    removeUpdater(fn: Updater): this;
    getUpdaters(): Updater[];
    /**
     * CE `match_updaters(mobject)`: clear this mobject's updaters (family-deep,
     * as `clearUpdaters()`), then add `mobject`'s own updaters in order. The
     * functions are shared, not copied: an updater that works through its `mob`
     * argument now acts on this mobject, one that closes over the other mobject
     * still acts on that one.
     */
    matchUpdaters(mobject: Mobject): this;
    /** CE `get_family_updaters()`: the updaters of this mobject and every family member, in family order. */
    getFamilyUpdaters(): Updater[];
    /**
     * CE `has_time_based_updater()`: true if one of this mobject's own updaters
     * takes `dt`. CE reads the parameter name; JavaScript has only
     * `Function.length`, so this is `fn.length >= 2`. That is wrong for an
     * updater that declares `dt` with a default value or as a rest parameter
     * (`(m, dt = 0) => ...` and `(m, ...rest) => ...` both have length 1), and
     * for a two-parameter function that never reads `dt`.
     */
    hasTimeBasedUpdater(): boolean;
    suspendUpdating(): this;
    resumeUpdating(): this;
    setZIndex(value: number): this;
    /** CE `get_start()`: a copy of this mobject's own first point. Throws when it has no points of its own (a group). */
    getStart(): number[];
    /** CE `get_end()`: a copy of this mobject's own last point. Throws when it has no points of its own (a group). */
    getEnd(): number[];
    /**
     * CE `put_start_and_end_on(start, end)`: scale, turn and move this mobject,
     * submobjects included, so that its own first point is on `start` and its last
     * on `end`. A closed shape has no direction to turn, so it is only moved to
     * `start`, as in CE. Throws when it has no points of its own (a group).
     */
    putStartAndEndOn(start: number[], end: number[]): this;
    /** GL `get_bounding_box_point(direction)`: same as {@link getCriticalPoint}. */
    getBoundingBoxPoint(direction: number[]): Vec3;
    /**
     * GL `get_all_corners()`: the eight corners of the bounding box, in
     * ManimGL's order: y varies slowest, then x, then z (so the first four are
     * the bottom face: min-x min-z, min-x max-z, max-x min-z, max-x max-z).
     */
    getAllCorners(): Vec3[];
    /** GL `pfp(alpha)`: short for {@link pointFromProportion}. */
    pfp(alpha: number): number[];
    /** CE `apply_to_family(func)`: call `func` on every family member that has points. */
    applyToFamily(func: (mob: Mobject) => void): this;
    /** CE `apply_function_to_position(function)`: move the centre to `function(centre)`, without changing the shape. */
    applyFunctionToPosition(fn: (p: number[]) => number[]): this;
    /** CE `apply_function_to_submobject_positions(function)`: {@link applyFunctionToPosition} on each direct submobject. */
    applyFunctionToSubmobjectPositions(fn: (p: number[]) => number[]): this;
    /** CE `stretch_about_point(factor, dim, point)`: {@link stretch} about `point`. */
    stretchAboutPoint(factor: number, dim: number, point: number[]): this;
    /** GL `stretch_in_place(factor, dim)`: {@link stretch} about the centre. */
    stretchInPlace(factor: number, dim: number): this;
    /**
     * CE `space_out_submobjects(factor=1.5)`: scale the whole mobject by
     * `factor`, then scale each direct submobject back by `1 / factor`, so the
     * submobjects keep their size and move apart.
     */
    spaceOutSubmobjects(factor?: number | {
        factor?: number;
        aboutPoint?: number[];
    }, opts?: {
        aboutPoint?: number[];
    }): this;
    /**
     * CE `align_on_border(direction, buff=0.5)`: move so that the edge (or
     * corner) in `direction` is `buff` inside that edge of the frame. Only the
     * axes `direction` is non-zero on move. `frame` defaults to the standard
     * 14.222 x 8 frame, as for {@link toEdge}.
     */
    alignOnBorder(direction: number[], buff?: number | {
        buff?: number;
    }, frame?: {
        width: number;
        height: number;
    }): this;
    /**
     * CE `shift_onto_screen(buff=0.5)`: for each frame edge this mobject sticks
     * out past (less `buff`), move it back inside with {@link alignOnBorder}.
     */
    shiftOntoScreen(opts?: {
        buff?: number;
        frame?: {
            width: number;
            height: number;
        };
    }): this;
    /** CE `is_off_screen()`: true when the bounding box lies wholly outside the frame. */
    isOffScreen(frame?: {
        width: number;
        height: number;
    }): boolean;
    /**
     * CE `repeat(count)`: repeat each family member's points `count` times, so
     * its path is traced that many times over (it looks the same). Used to give
     * a mobject more points before a transform.
     */
    repeat(count: number): this;
    /** @internal Repeat this mobject's own points (VMobject also repeats its subpaths). */
    _repeatOwnPoints(count: number): void;
    /**
     * CE `surround(mobject, dim_to_match=0, stretch=False, buff=0.25)`: move and
     * resize this mobject to sit over `mobject` ({@link replace}), then scale it
     * so it is `buff` larger along `dimToMatch`.
     */
    surround(mobject: Mobject, { dimToMatch, stretch, buff }?: {
        dimToMatch?: number;
        stretch?: boolean;
        buff?: number;
    }): this;
    /** The rectangle {@link addBackgroundRectangle} added, if any. */
    backgroundRectangle?: Mobject;
    /**
     * CE `add_background_rectangle(color=None, opacity=0.75)`: put a
     * `BackgroundRectangle` sized to this mobject behind its submobjects
     * (`addToBack`) and keep it in `backgroundRectangle`. Extra `config` keys go
     * to `BackgroundRectangle` (`buff`, ...). As in CE, a mobject that has
     * points of its own is drawn under the rectangle, since submobjects draw
     * after their parent.
     */
    addBackgroundRectangle(config?: {
        color?: ColorLike;
        opacity?: number;
        [key: string]: any;
    }): this;
    /** CE `add_background_rectangle_to_submobjects()`: {@link addBackgroundRectangle} on each direct submobject. */
    addBackgroundRectangleToSubmobjects(config?: {
        color?: ColorLike;
        opacity?: number;
        [key: string]: any;
    }): this;
    /** CE `add_background_rectangle_to_family_members_with_points()`: {@link addBackgroundRectangle} on every family member that has points. */
    addBackgroundRectangleToFamilyMembersWithPoints(config?: {
        color?: ColorLike;
        opacity?: number;
        [key: string]: any;
    }): this;
    /** CE / GL `set_depth(depth, stretch=False)`: as {@link setWidth}, along z. */
    setDepth(d: number | {
        depth: number;
        stretch?: boolean;
    }, stretch?: boolean): this;
    /** GL `set_max_width(max_width)`: shrink to `maxWidth` if wider; otherwise unchanged. */
    setMaxWidth(maxWidth: number, stretch?: boolean): this;
    /** GL `set_max_height(max_height)`. */
    setMaxHeight(maxHeight: number, stretch?: boolean): this;
    /** GL `set_max_depth(max_depth)`. */
    setMaxDepth(maxDepth: number, stretch?: boolean): this;
    /** GL `set_min_width(min_width)`: grow to `minWidth` if narrower; otherwise unchanged. */
    setMinWidth(minWidth: number, stretch?: boolean): this;
    /** GL `set_min_height(min_height)`. */
    setMinHeight(minHeight: number, stretch?: boolean): this;
    /** GL `set_min_depth(min_depth)`. */
    setMinDepth(minDepth: number, stretch?: boolean): this;
    /** GL `set_shape(width, height, depth)`: stretch to each size given; `null` / omitted leaves that axis alone. */
    setShape(width?: number | null, height?: number | null, depth?: number | null): this;
    /**
     * GL `arrange_to_fit_dim(length, dim, about_edge=ORIGIN)`: lay the direct
     * submobjects out along axis `dim`, in order, with equal gaps chosen so the
     * whole spans `length`; the point at `aboutEdge` stays where it was. With
     * fewer than two submobjects nothing moves.
     */
    arrangeToFitDim(length: number, dim: number, aboutEdge?: number[]): this;
    /** GL `arrange_to_fit_width(width, about_edge=ORIGIN)`. */
    arrangeToFitWidth(width: number, aboutEdge?: number[]): this;
    /** GL `arrange_to_fit_height(height, about_edge=ORIGIN)`. */
    arrangeToFitHeight(height: number, aboutEdge?: number[]): this;
    /** GL `arrange_to_fit_depth(depth, about_edge=ORIGIN)`. */
    arrangeToFitDepth(depth: number, aboutEdge?: number[]): this;
    /** @internal The container `replicate` / `getGrid` build: Group here, VGroup for a VMobject. */
    _makeGroup(mobs: Mobject[]): Mobject;
    /** GL `replicate(n)`: a group of `n` copies of this mobject (a `VGroup` for a VMobject, else a `Group`). */
    replicate(n: number): Mobject;
    /**
     * GL `get_grid(n_rows, n_cols)`: `nRows * nCols` copies of this mobject laid
     * out with {@link arrangeInGrid} (row by row; `buff` and the other
     * `arrangeInGrid` options pass through). `height` / `width` then size the
     * whole grid. `groupByRows` / `groupByCols` return a group of row (or
     * column) groups instead of a flat one; `groupByCols` also fills column by
     * column.
     */
    getGrid(nRows: number, nCols: number, opts?: {
        height?: number;
        width?: number;
        groupByRows?: boolean;
        groupByCols?: boolean;
        buff?: number | [number, number];
        rowHeights?: number[];
        colWidths?: number[];
        flowOrder?: string;
        cellAlignment?: number[];
        rowAlignments?: string;
        colAlignments?: string;
        uniformCells?: boolean;
    }): Mobject;
    /**
     * A deep copy. Updaters are dropped unless `options.keepUpdaters` is true
     * (CE copies them); with it, every family member's copy gets the same
     * updater functions in the same order. The functions are shared, so one that
     * works through its `mob` argument drives the copy, and one that closes over
     * the original still drives the original.
     */
    copy(options?: CopyOptions): this;
    interpolate(start: Mobject, target: Mobject, alpha: number): this;
}
export declare class Group extends Mobject {
    constructor(...mobs: (Mobject | Mobject[])[]);
}
/** @internal Called once by shape_matchers.ts. */
export declare function _registerBackgroundRectangle(fn: (mobject: Mobject, config: Record<string, any>) => Mobject): void;
/**
 * A Group whose children render into their own offscreen layer, so their
 * `compositeOperation`s blend against SIBLINGS only (Motion Canvas's
 * layer-scoped compositing: a "destination-out" child cuts a hole in the
 * group, not in the whole scene). The finished layer is then drawn onto the
 * scene normally (honoring the group's own opacity/compositeOperation).
 * Canvas backends only; where no offscreen canvas exists the children draw
 * unscoped (documented degradation, same convention as effects).
 */
export declare class CompositeGroup extends Group {
    readonly _isCompositeGroup = true;
}
//# sourceMappingURL=Mobject.d.ts.map