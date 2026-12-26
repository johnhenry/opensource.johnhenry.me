import { Scene } from "./Scene.ts";
import type { SceneConfig } from "./Scene.ts";
import { NumberPlane, Axes } from "../mobject/coordinate_systems.ts";
import { Vector } from "../mobject/vectors.ts";
import { Arrow, Rectangle } from "../mobject/geometry.ts";
import { Matrix } from "../mobject/matrix.ts";
import { VGroup } from "../mobject/VMobject.ts";
import { Mobject } from "../mobject/Mobject.ts";
import { AnimationGroup } from "../animation/composition.ts";
import { MathTex } from "../mobject/mathtex.ts";
/** A vector as [x, y] or [x, y, z] world point. */
type VecArg = number[];
/** Options for {@link VectorScene.getBasisVectors}; the rest goes to both `Vector`s. */
export interface BasisVectorsConfig {
    iHatColor?: any;
    jHatColor?: any;
    [key: string]: any;
}
/** Options for a naming label, as {@link VectorScene.getVectorLabel} takes them. */
export interface VectorLabelConfig {
    /** Put the label past the tip instead of beside the middle. Default false. */
    atTip?: boolean;
    /** The side of the vector, seen along it. Default "left". */
    direction?: "left" | "right" | (string & {});
    /** Turn the label with the vector. Default false: it stays upright. */
    rotate?: boolean;
    /** Colour of a label given as a string. Default the vector's. */
    color?: any;
    /** Default 0.8. */
    labelScaleFactor?: number;
}
export declare class VectorScene extends Scene {
    plane?: NumberPlane;
    axes?: Axes;
    constructor(config?: SceneConfig);
    /** Add and return a faint NumberPlane covering the frame. */
    addPlane(config?: {
        [key: string]: any;
    }): NumberPlane;
    /** Add and return a pair of Axes. */
    addAxes(config?: {
        [key: string]: any;
    }): Axes;
    /**
     * Add an Arrow (Vector) from the origin to `vector`. Accepts a coordinate
     * array or an existing Arrow (returned as-is after being added).
     */
    addVector(vector: VecArg | Arrow, config?: {
        color?: any;
        [key: string]: any;
    }): Arrow;
    /** Construct (without adding) a Vector arrow from the origin. */
    getVector(coords: VecArg, config?: {
        [key: string]: any;
    }): Vector;
    /** The [x, y] end coordinates of a vector arrow. */
    vectorToCoords(vector: Arrow): number[];
    /** A MathTex column-vector label for the given components. */
    getVectorLabel(coords: VecArg, config?: {
        [key: string]: any;
    }): MathTex;
    /**
     * CE `get_vector_label(vector, label, ...)`: a name for a vector, beside its
     * middle or past its tip, on a background rectangle. A string is TeX; one
     * letter is set as a vector name. It is not added to the scene.
     */
    getVectorLabel(vector: Arrow, label: string | Mobject, config?: VectorLabelConfig): Mobject;
    /** CE `label_vector`: {@link getVectorLabel} for a vector and its name, added to the scene at once. */
    labelVector(vector: Arrow, label: string | Mobject, config?: VectorLabelConfig): Mobject;
    /** CE `get_basis_vectors`: a group of the vectors (1, 0) and (0, 1), green and red. It is not added to the scene. */
    getBasisVectors(config?: BasisVectorsConfig): VGroup;
    /** {@link getBasisVectors}, added to the scene. */
    addBasisVectors(config?: BasisVectorsConfig): VGroup;
    /** CE `get_basis_vector_labels`: a group of the names of the two basis vectors, in their colours. It is not added to the scene. */
    getBasisVectorLabels(config?: VectorLabelConfig & {
        iHatColor?: any;
        jHatColor?: any;
    }): VGroup;
    /** CE `position_x_coordinate`: put a number beside the x part of `vector`, on the side away from it, in green. Returns it. */
    positionXCoordinate<T extends Mobject>(xCoord: T, xLine: Mobject, vector: VecArg): T;
    /** CE `position_y_coordinate`: put a number beside the y part of `vector`, on the side away from the origin, in red. Returns it. */
    positionYCoordinate<T extends Mobject>(yCoord: T, yLine: Mobject, vector: VecArg): T;
    /**
     * CE `write_vector_coordinates`: write the column of the coordinates of
     * `vector` beside its tip. `integerLabels` (default true) rounds them;
     * without it they have two decimals at most.
     */
    writeVectorCoordinates(vector: Arrow, { integerLabels, color, scale }?: {
        integerLabels?: boolean;
        color?: any;
        scale?: number;
    }): Promise<Matrix>;
    /**
     * CE `coords_to_vector`: write `vector` as a column at `coordsStart`, take
     * its numbers to the x and y parts, and draw the vector from them. With
     * `cleanUp` (default true) the scene is as before when it is over.
     */
    coordsToVector(vector: VecArg, { coordsStart, cleanUp }?: {
        coordsStart?: number[];
        cleanUp?: boolean;
    }): Promise<void>;
    /**
     * CE `show_ghost_movement`: a grid of dots appears, moves by `vector` and is
     * gone again, as if the whole plane moved.
     */
    showGhostMovement(vector: Arrow | VecArg): Promise<void>;
    /**
     * After CE `lock_in_faded_grid`: put a faded plane, with white faded axes, at
     * the very back, for a brighter one to move over it. CE draws it into the
     * background of the camera; here it is a mobject, which is returned.
     */
    lockInFadedGrid({ dimness, axesDimness }?: {
        dimness?: number;
        axesDimness?: number;
    }): NumberPlane;
    /** Add a vector plus a component label next to its tip. */
    writeVector(coords: VecArg, config?: {
        color?: any;
        [key: string]: any;
    }): Arrow;
}
export interface LinearTransformationSceneConfig extends SceneConfig {
    /**
     * Show the still plane behind everything. Default true. With false,
     * `backgroundPlane` is still built, so its coordinate methods work, but it is
     * not in the scene.
     */
    includeBackgroundPlane?: boolean;
    /**
     * Show the plane the matrices transform. Default true. With false, `plane` is
     * still built, so its coordinate methods work, but it is neither in the scene
     * nor transformed.
     */
    includeForegroundPlane?: boolean;
    showBasisVectors?: boolean;
    /** Leave a faded copy of the vectors, labels and moving mobjects where they were at every transformation. Default false. */
    leaveGhostVectors?: boolean;
    iHatColor?: any;
    jHatColor?: any;
    backgroundPlaneConfig?: {
        [key: string]: any;
    };
    foregroundPlaneConfig?: {
        [key: string]: any;
    };
    [key: string]: any;
}
/** Options for {@link LinearTransformationScene.getUnitSquare}. */
export interface UnitSquareConfig {
    /** Default yellow. */
    color?: any;
    /** Opacity of the fill. Default 0.3. */
    opacity?: number;
    /** Default 3. */
    strokeWidth?: number;
}
/** Options for {@link LinearTransformationScene.addTransformableLabel}. */
export interface TransformableLabelConfig extends VectorLabelConfig {
    /** Default "L": the label "v" becomes "L(v)". */
    transformationName?: string;
    /** What the label becomes instead, as TeX. */
    newLabel?: string;
}
export declare class LinearTransformationScene extends VectorScene {
    showBasisVectors: boolean;
    iHatColor: any;
    jHatColor: any;
    backgroundPlane: NumberPlane;
    basisVectors: VGroup;
    iHat: Vector;
    jHat: Vector;
    transformableMobjects: Mobject[];
    /** What {@link addUnitSquare} added last. */
    square?: Rectangle;
    /** What {@link addTitle} added last. */
    title?: Mobject;
    leaveGhostVectors: boolean;
    /** One group per transformation; empty without `leaveGhostVectors`. */
    ghostVectors: VGroup;
    backgroundMobjects: Mobject[];
    /** Mobjects whose center follows the transformations, with what each one becomes. */
    private _moving;
    private _labels;
    constructor(config?: LinearTransformationSceneConfig);
    setupScene(config: LinearTransformationSceneConfig): void;
    /** As on `VectorScene`, in the colours of this scene. */
    getBasisVectors(config?: BasisVectorsConfig): VGroup;
    /**
     * Add the basis vectors as `iHat` and `jHat`, to move with the matrices. For
     * a scene with `showBasisVectors: false`; where they are there already,
     * nothing changes. Returns `basisVectors`.
     */
    addBasisVectors(config?: BasisVectorsConfig): VGroup;
    /** CE `get_unit_square`: the square on the two basis vectors, in the units of `plane`. It is not added to the scene. */
    getUnitSquare({ color, opacity, strokeWidth }?: UnitSquareConfig): Rectangle;
    /** CE `add_unit_square`: {@link getUnitSquare}, added under the vectors, to move with the matrices. Also in `square`. */
    addUnitSquare(config?: UnitSquareConfig): Rectangle;
    /** Add `mob` right below the lowest mobject for which `test` is true; what lies above that stays there. */
    private _addBelow;
    /** CE `add_background_mobject`: add mobjects that stay where they are, below everything that is transformed. */
    addBackgroundMobject(...mobs: Mobject[]): this;
    /**
     * CE `add_moving_mobject`: add a mobject whose center is transformed while
     * its shape stays. With `target` it also becomes `target` on the way.
     */
    addMovingMobject(mobject: Mobject, target?: Mobject | null): this;
    /**
     * CE `add_transformable_label`: {@link labelVector}, and at the next
     * transformation the label goes with the vector and becomes `L(label)`, or
     * `newLabel`. `transformationName` is the "L".
     */
    addTransformableLabel(vector: Arrow, label: string, { transformationName, newLabel, ...config }?: TransformableLabelConfig): Mobject;
    /** CE `get_ghost_vectors`: the copies that `leaveGhostVectors` left, one group per transformation. */
    getGhostVectors(): VGroup;
    /**
     * CE `get_piece_movement`: an animation that takes each mobject to its
     * `target` (see `generateTarget()`), leaving ghosts if `leaveGhostVectors` is
     * on. Mobjects without a target are left out.
     */
    getPieceMovement(pieces: Iterable<Mobject>): AnimationGroup;
    private _leaveGhosts;
    /** Labels and moving mobjects for a transformation by `fn`. Leaves the ghosts too. */
    private _followers;
    /**
     * CE `add_title`: a title at the top edge, on a background rectangle, above
     * everything else. A string is set with `Tex` and scaled by `scaleFactor`
     * (default 1.5). Also in `title`.
     */
    addTitle(title: string | Mobject, { scaleFactor }?: {
        scaleFactor?: number;
    }): Mobject;
    /** Register a mobject so it follows subsequent matrix transformations. */
    addTransformableMobject(...mobs: Mobject[]): this;
    addVector(vector: number[] | Arrow, config?: {
        color?: any;
        [key: string]: any;
    }): Arrow;
    /** A point-wise function that applies the 2x2 (or 3x3) matrix about origin. */
    getMatrixTransformation(matrix: number[][]): (p: number[]) => number[];
    private buildMatrixAnimations;
    /**
     * Animate applying a 2x2 (or larger) matrix to the tracked plane, basis
     * vectors, and vectors. Returns the array of animations it played, so callers
     * can inspect/await. `addedAnims` are played alongside.
     */
    applyMatrix(matrix: number[][], { addedAnims, ...config }?: {
        addedAnims?: any[];
        [key: string]: any;
    }): Promise<any[]>;
    /**
     * Like applyMatrix but interprets the matrix rows as where the basis vectors
     * land (i.e. applies the transpose), matching manim's applyTransposedMatrix.
     */
    applyTransposedMatrix(transposedMatrix: number[][], options?: {
        addedAnims?: any[];
        [key: string]: any;
    }): Promise<any[]>;
    /** CE `apply_inverse`: {@link applyMatrix} with the inverse of `matrix`, 2x2 or 3x3. Throws if it has none. */
    applyInverse(matrix: number[][], options?: {
        addedAnims?: any[];
        [key: string]: any;
    }): Promise<any[]>;
    /** CE `apply_inverse_transpose`: undoes {@link applyTransposedMatrix} of the same matrix. Throws if it has no inverse. */
    applyInverseTranspose(transposedMatrix: number[][], options?: {
        addedAnims?: any[];
        [key: string]: any;
    }): Promise<any[]>;
    /**
     * CE `apply_function`: move every point `p` of the tracked mobjects to
     * `fn(p)`, in 3 seconds unless `runTime` says otherwise. A vector stays
     * straight: its two ends move. Returns the animations, as `applyMatrix` does.
     */
    applyFunction(fn: (p: number[]) => number[], { addedAnims, runTime, ...config }?: {
        addedAnims?: any[];
        runTime?: number;
        [key: string]: any;
    }): Promise<any[]>;
    /**
     * CE `apply_nonlinear_transformation`: {@link applyFunction} for a function
     * that bends lines. The lines of `plane` are cut in short pieces first.
     */
    applyNonlinearTransformation(fn: (p: number[]) => number[], options?: {
        addedAnims?: any[];
        runTime?: number;
        [key: string]: any;
    }): Promise<any[]>;
}
export {};
//# sourceMappingURL=vector_space_scene.d.ts.map