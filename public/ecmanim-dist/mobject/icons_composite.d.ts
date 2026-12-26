import { VGroup, VMobject } from "./VMobject.ts";
import type { VMobjectConfig } from "./VMobject.ts";
import { Arc, Circle, Line, Polygon, Rectangle } from "./geometry.ts";
import { RoundedRectangle } from "./polygram.ts";
import type { ColorLike } from "../core/types.ts";
export interface DieFaceConfig {
    /** Side of the square (default 1). */
    sideLength?: number;
    /** Corner radius (default 0.15). */
    cornerRadius?: number;
    strokeColor?: ColorLike;
    /** Default 2. */
    strokeWidth?: number;
    /** Colour of the face (default `GREY_E`). */
    fillColor?: ColorLike;
    /** Radius of a pip (default 0.08). */
    dotRadius?: number;
    /** Colour of the pips (default `WHITE`). */
    dotColor?: ColorLike;
    /** How far the pips are from the middle, as a fraction of the way to the edge (default 0.5). */
    dotCoalesceFactor?: number;
    /** Where the center goes (default: the origin). */
    point?: number[];
}
/** One side of a die, 1 to 6 (ManimGL `DieFace`): a rounded square and its pips. */
export declare class DieFace extends VGroup {
    /** The number shown. */
    readonly value: number;
    /** The rounded square. */
    face: RoundedRectangle;
    /** The pips, in reading order. */
    dots: VGroup;
    constructor(value: number, config?: DieFaceConfig);
}
export interface ClockConfig {
    /** Default `WHITE`. */
    strokeColor?: ColorLike;
    /** Default 3. */
    strokeWidth?: number;
    /** Length of the hour hand; the face has radius 1 (default 0.3). */
    hourHandHeight?: number;
    /** Length of the minute hand (default 0.6). */
    minuteHandHeight?: number;
    /** Length of a tick; the four at 12, 3, 6 and 9 are twice as long (default 0.1). */
    tickLength?: number;
    /** Where the center goes (default: the origin). */
    point?: number[];
}
/** A clock face with twelve ticks and two hands, both at 12 (ManimGL `Clock`), radius 1. `ClockPassesTime` turns the hands. */
export declare class Clock extends VGroup {
    face: Circle;
    hourHand: Line;
    minuteHand: Line;
    /** Twelve lines, clockwise from 12. */
    ticks: VGroup;
    constructor(config?: ClockConfig);
}
export interface SpeedometerConfig {
    /** Angle the dial covers, in radians (default 240 degrees), open at the bottom. */
    arcAngle?: number;
    /** Number of ticks, at least 2 (default 8). They are labelled 0, 10, 20 and so on. */
    numTicks?: number;
    /** Length of a tick, and height of a label; the dial has radius 1 (default 0.2). */
    tickLength?: number;
    /** Default 0.1. */
    needleWidth?: number;
    /** Length of the needle (default 0.8). */
    needleHeight?: number;
    /** Default `YELLOW`. */
    needleColor?: ColorLike;
    /** Colour of the dial and its numbers (default `WHITE`). */
    color?: ColorLike;
    /** Width of the dial's lines (default 4). */
    strokeWidth?: number;
    /** Where the middle of the dial goes, the point the needle turns about (default: the origin). */
    point?: number[];
}
/** A dial with numbered ticks and a needle, which starts at 0 (ManimGL `Speedometer`), radius 1. */
export declare class Speedometer extends VGroup {
    readonly arcAngle: number;
    readonly numTicks: number;
    arc: Arc;
    ticks: VGroup;
    labels: VGroup;
    needle: Polygon;
    constructor(config?: SpeedometerConfig);
    /** The middle of the dial, which the needle turns about. `getCenter()` is the middle of the bounding box, a little higher. */
    getDialCenter(): number[];
    getNeedleTip(): number[];
    /** Direction of the needle in radians, counter-clockwise from the right. */
    getNeedleAngle(): number;
    /** Turn the needle by `angle` radians, counter-clockwise (so a negative angle is faster). */
    rotateNeedle(angle: number): this;
    /** Point the needle at `velocity` on the dial's numbers: 0 is the first tick, 10 the second. Past the last tick it turns on. */
    moveNeedleToVelocity(velocity: number): this;
}
export interface VideoIconConfig extends VMobjectConfig {
    /** Default 1.2; the height follows. */
    width?: number;
    /** Where the center goes (default: the origin). */
    point?: number[];
}
/** A video: a rounded screen with a play triangle cut out of it (ManimGL `VideoIcon`). One path, `BLUE_A` by default. */
export declare class VideoIcon extends VMobject {
    constructor(config?: VideoIconConfig);
}
export interface LightbulbConfig extends VMobjectConfig {
    /** Default 1. */
    height?: number;
    /** Where the center goes (default: the origin). */
    point?: number[];
}
/** A light bulb in outline (ManimGL `Lightbulb`), yellow. Glass, two rings of the screw and its tip: four closed subpaths of one mobject. */
export declare class Lightbulb extends VMobject {
    constructor(config?: LightbulbConfig);
}
export interface LaptopConfig {
    /** Width of the base (default 3). */
    width?: number;
    /** Colour of the lid and of the deck around the keys (default `GREY_B`). */
    bodyColor?: ColorLike;
    /** Colour of the front edge and the trackpad (default `GREY`). */
    shadedBodyColor?: ColorLike;
    /** Colour of the keys (default `BLACK`). */
    keyColor?: ColorLike;
    /** Colour of the screen (default `BLACK`). */
    screenColor?: ColorLike;
    /** Where the center goes (default: the origin). */
    point?: number[];
}
/**
 * An open laptop seen from the front and a little above (ManimGL `Laptop`).
 * Drawn flat, where ManimGL builds it from 3D boxes. Put something on the
 * display by sizing it to `screen`.
 */
export declare class Laptop extends VGroup {
    /** The base: `deck`, front edge, `keyboard` and trackpad. */
    body: VGroup;
    deck: Polygon;
    /** Four rows of keys, 12 and 11 to a row. */
    keyboard: VGroup;
    /** The lid. */
    screenPlate: RoundedRectangle;
    /** The display, on the lid. */
    screen: Rectangle;
    /** The hinge. */
    axis: Line;
    constructor(config?: LaptopConfig);
}
export interface DartboardConfig {
    /** Default 3. */
    radius?: number;
    /** Number of sectors, an even number so the colours alternate all the way round (default 20). */
    nSectors?: number;
    /** Where the center goes (default: the origin). */
    point?: number[];
}
/** A dartboard without numbers (ManimGL `Dartboard`). */
export declare class Dartboard extends VGroup {
    readonly radius: number;
    readonly nSectors: number;
    /** Three rings of sectors, each counter-clockwise from the right: the whole board, the triple ring and the double ring. */
    segments: VGroup;
    /** The outer bull, green. */
    outerBullseye: Circle;
    /** The bullseye, red. */
    bullseye: Circle;
    constructor(config?: DartboardConfig);
}
export interface PianoConfig {
    /** Number of white keys (default 52, a full piano: 88 keys from A to C). */
    nWhiteKeys?: number;
    /**
     * Which white keys have a black key to their right, counting from 0 at the first key and starting again every
     * `whiteKeysPerOctave` (default `[0, 2, 3, 5, 6]`, a keyboard whose first key is A; `[0, 1, 3, 4, 5]` starts at C).
     */
    blackPattern?: ReadonlyArray<number>;
    /** Default 7. */
    whiteKeysPerOctave?: number;
    /** Width and height of a white key before the piano is sized to `totalWidth` (default `[0.15, 1]`). */
    whiteKeyDims?: [number, number];
    /** Width and height of a black key (default `[0.1, 0.66]`). */
    blackKeyDims?: [number, number];
    /** Space between keys (default 0.02). */
    keyBuff?: number;
    /** Default `WHITE`. */
    whiteKeyColor?: ColorLike;
    /** Default `GREY_E`. */
    blackKeyColor?: ColorLike;
    /** Width of the whole keyboard (default 13); the height follows. */
    totalWidth?: number;
    /** Where the center goes (default: the origin). */
    point?: number[];
}
/**
 * A piano keyboard (ManimGL `Piano`). Its submobjects are the keys from left
 * to right, black and white together, so `piano.submobjects[39]` is middle C
 * on the default 88 keys. The white keys are cut out around the black ones.
 */
export declare class Piano extends VGroup {
    /** The white keys, left to right. */
    whiteKeys: Polygon[];
    /** The black keys, left to right. */
    blackKeys: Rectangle[];
    constructor(config?: PianoConfig);
}
//# sourceMappingURL=icons_composite.d.ts.map