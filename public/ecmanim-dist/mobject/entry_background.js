// Shared by Table and Matrix `addBackgroundToEntries`. Kept out of
// shape_matchers.ts so it is not part of the package's public exports.
import { BackgroundRectangle } from "./shape_matchers.js";
/**
 * Table / Matrix `addBackgroundToEntries`: give `entry` a
 * BackgroundRectangle and record it as `entry.backgroundRectangle`. As in
 * manim it becomes the entry's first submobject, so it moves with the entry.
 * An entry that draws itself (a shape with points, raster text) is drawn
 * before its submobjects, which would put the rectangle on top of it, so for
 * those the rectangle goes to the back of `container` instead.
 */
export function _addEntryBackground(container, entry, config = {}) {
    const drawsItself = entry.points.length > 0 || entry._isText === true;
    if (!drawsItself) {
        const { color, fillOpacity, ...rest } = config;
        entry.addBackgroundRectangle({ ...rest, ...(color != null ? { color } : {}), opacity: fillOpacity ?? 0.75 });
        return entry.backgroundRectangle;
    }
    const rect = new BackgroundRectangle(entry, config);
    entry.backgroundRectangle = rect;
    container.addToBack(rect);
    return rect;
}
//# sourceMappingURL=entry_background.js.map