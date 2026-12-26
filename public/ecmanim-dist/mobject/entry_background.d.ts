import type { Mobject } from "./Mobject.ts";
import { BackgroundRectangle } from "./shape_matchers.ts";
import type { BackgroundRectangleConfig } from "./shape_matchers.ts";
/**
 * Table / Matrix `addBackgroundToEntries`: give `entry` a
 * BackgroundRectangle and record it as `entry.backgroundRectangle`. As in
 * manim it becomes the entry's first submobject, so it moves with the entry.
 * An entry that draws itself (a shape with points, raster text) is drawn
 * before its submobjects, which would put the rectangle on top of it, so for
 * those the rectangle goes to the back of `container` instead.
 */
export declare function _addEntryBackground(container: Mobject, entry: Mobject, config?: BackgroundRectangleConfig): BackgroundRectangle;
//# sourceMappingURL=entry_background.d.ts.map