import { VMobject } from "./VMobject.ts";
import type { VMobjectConfig } from "./VMobject.ts";
import { Arc, Line, Dot } from "./geometry.ts";
import type { LineConfig } from "./geometry.ts";
import { ArrowTip } from "./tips.ts";
import { Text } from "./text/Text.ts";
export interface ArcBetweenPointsConfig extends VMobjectConfig {
    angle?: number;
    radius?: number;
}
export declare class ArcBetweenPoints extends Arc {
    constructor(start?: number[], end?: number[], angle?: number, radius?: number, config?: ArcBetweenPointsConfig);
    _shaftStart(): number[];
    _shaftEnd(): number[];
    private putStartAndEndOnArc;
}
export interface TangentialArcConfig extends VMobjectConfig {
    radius: number;
    /**
     * Which of the four corners between the lines: a sign for each line, 1 along
     * its direction from start to end and -1 against it. Default `[1, 1]`.
     */
    corner?: [number, number];
}
/** An arc that touches two crossing lines, rounding one of their four corners (CE `TangentialArc`). */
export declare class TangentialArc extends ArcBetweenPoints {
    constructor(line1: Line, line2: Line, config: TangentialArcConfig);
}
export interface ArcPolygonConfig extends VMobjectConfig {
    /** Angle of every side's arc, in radians. Default PI / 4. */
    angle?: number;
    /** Radius of every side's arc; wins over `angle`. */
    radius?: number;
    /** Options for the arcs themselves: one object for all sides, or an array with one per side. Wins over `angle` and `radius`. */
    arcConfig?: ArcBetweenPointsConfig | ArcBetweenPointsConfig[];
}
/**
 * A polygon whose sides are arcs (CE `ArcPolygon`). The arcs are submobjects as
 * well, in `arcs`, and are drawn over the polygon's own outline; hide them with
 * `arcConfig: { strokeWidth: 0 }`, and remember to give their angle or radius there.
 */
export declare class ArcPolygon extends VMobject {
    arcs: ArcBetweenPoints[];
    constructor(vertices: number[][], config?: ArcPolygonConfig);
}
/**
 * A closed shape from arcs you built (CE `ArcPolygonFromArcs`). A gap between
 * the end of one and the start of the next is closed with a straight line. The
 * arcs become submobjects and are drawn too, with their own style.
 */
export declare class ArcPolygonFromArcs extends VMobject {
    arcs: Arc[];
    constructor(arcs: Arc[], config?: VMobjectConfig);
}
export interface CurvedArrowConfig extends ArcBetweenPointsConfig {
    tipShape?: typeof ArrowTip;
    tipLength?: number;
}
export declare class CurvedArrow extends ArcBetweenPoints {
    tip: ArrowTip;
    constructor(start: number[], end: number[], config?: CurvedArrowConfig);
}
export declare class CurvedDoubleArrow extends ArcBetweenPoints {
    tip: ArrowTip;
    startTip: ArrowTip;
    constructor(start: number[], end: number[], config?: CurvedArrowConfig);
}
export interface AnnularSectorConfig extends VMobjectConfig {
    innerRadius?: number;
    outerRadius?: number;
    angle?: number;
    startAngle?: number;
    arcCenter?: number[];
}
export declare class AnnularSector extends VMobject {
    innerRadius: number;
    outerRadius: number;
    angle: number;
    startAngle: number;
    arcCenter: number[];
    constructor(config?: AnnularSectorConfig);
}
export interface SectorConfig extends AnnularSectorConfig {
    radius?: number;
}
export declare class Sector extends AnnularSector {
    constructor(config?: SectorConfig);
}
export interface ElbowConfig extends VMobjectConfig {
    width?: number;
    angle?: number;
}
export declare class Elbow extends VMobject {
    width: number;
    angle: number;
    constructor(config?: ElbowConfig);
}
export interface AngleConfig extends VMobjectConfig {
    radius?: number;
    quadrant?: [number, number];
    otherAngle?: boolean;
    dot?: boolean;
    dotRadius?: number;
    dotDistance?: number;
    elbow?: boolean;
}
export declare class Angle extends VMobject {
    radius: number;
    dot?: Dot;
    constructor(line1: Line, line2: Line, config?: AngleConfig);
    getLines(): [Line, Line];
}
export interface RightAngleConfig extends VMobjectConfig {
    length?: number;
}
export declare class RightAngle extends Angle {
    constructor(line1: Line, line2: Line, config?: RightAngleConfig);
}
export interface TangentLineConfig extends LineConfig {
    length?: number;
    dAlpha?: number;
}
export declare class TangentLine extends Line {
    constructor(vmob: VMobject, alpha: number, config?: TangentLineConfig);
}
export interface AnnotationDotConfig extends VMobjectConfig {
    radius?: number;
    point?: number[];
}
export declare class AnnotationDot extends Dot {
    constructor(config?: AnnotationDotConfig);
}
export interface LabeledDotConfig extends VMobjectConfig {
    radius?: number;
    buff?: number;
    point?: number[];
}
export declare class LabeledDot extends Dot {
    label: Text;
    constructor(label: string | Text, config?: LabeledDotConfig);
}
//# sourceMappingURL=arcs.d.ts.map