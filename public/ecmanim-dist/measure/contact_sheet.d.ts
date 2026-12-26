/** One frame to tile: straight (not premultiplied) RGBA, row-major, `width * height * 4` bytes. */
export interface ContactSheetFrame {
    data: ArrayLike<number>;
    width: number;
    height: number;
    /** Text for the strip under the tile. */
    caption?: string;
    /** Outlines drawn over the picture, in the frame's own pixels (top-left origin). */
    boxes?: ReadonlyArray<ContactSheetBox>;
}
/** An outline on a frame, with an optional label on a filled tag at its top-left corner. */
export interface ContactSheetBox {
    x: number;
    y: number;
    width: number;
    height: number;
    label?: string;
}
export interface ContactSheetOptions {
    /** Tiles per row (default 3). */
    columns?: number;
    /** Rows per sheet (default 2). */
    rows?: number;
    /** Tile size in pixels (default 960 by 540). A frame of another shape is fitted inside and centred. */
    tileWidth?: number;
    tileHeight?: number;
    /** Height of the caption strip under each tile (default 40; 0 for none). */
    captionHeight?: number;
    /** Space between tiles and around the sheet (default 8). */
    gap?: number;
    /** Sheet and letterbox colour (default "#111111"). */
    background?: string;
    /** Caption text colour (default "#ffffff"). */
    captionColor?: string;
    /** Caption font size in pixels (default 24). */
    captionFontSize?: number;
    /** Caption font family (default: a system sans-serif font). */
    captionFontFamily?: string;
    /** Colour of the outlines and tags of a frame's `boxes` (default "#ff3b30"). */
    boxColor?: string;
    /** Also return each sheet's RGBA pixels as `data`. */
    raw?: boolean;
    /** An already-imported `@napi-rs/canvas` module (tests, custom builds). */
    canvasModule?: any;
}
/** Where one frame sits on its sheet, in sheet pixels (top-left origin). */
export interface ContactSheetTile {
    /** Index of the frame in the input list. */
    frame: number;
    /** The tile's picture area. */
    x: number;
    y: number;
    width: number;
    height: number;
    /** The caption strip under it (height 0 when captions are off). */
    caption: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
}
export interface ContactSheetPage {
    width: number;
    height: number;
    tiles: ContactSheetTile[];
}
export interface ContactSheet extends ContactSheetPage {
    /** The sheet as PNG bytes. */
    png: Uint8Array;
    /** The sheet's RGBA pixels (only with `raw: true`). */
    data?: Uint8ClampedArray;
}
/** The pages `contactSheets` would draw for `count` frames: page size and the place of every tile. Pure. */
export declare function contactSheetLayout(count: number, opts?: ContactSheetOptions): ContactSheetPage[];
/** A storyboard caption: `#3 t=1.50 scenes/intro.ts:42` (the location is left out when it is not known). */
export declare function storyboardCaption(frame: {
    index: number;
    time: number;
    source?: string | null;
}): string;
/** Import `@napi-rs/canvas`, or fail saying what is missing and how to get it. */
export declare function loadContactSheetCanvas(importer?: () => Promise<any>): Promise<any>;
/**
 * Tile frames onto contact sheets: `columns` by `rows` per sheet (3 by 2 by
 * default), each frame scaled to fit a `tileWidth` by `tileHeight` tile (960
 * by 540) with its caption underneath. Returns one sheet per `columns * rows`
 * frames, in order; no frames, no sheets. Node only: needs `@napi-rs/canvas`.
 */
export declare function contactSheets(frames: ReadonlyArray<ContactSheetFrame>, opts?: ContactSheetOptions): Promise<ContactSheet[]>;
//# sourceMappingURL=contact_sheet.d.ts.map