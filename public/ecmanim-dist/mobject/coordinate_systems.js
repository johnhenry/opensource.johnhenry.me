// Coordinate systems: NumberLine, Axes, NumberPlane. These map "data" numbers
// onto world-space points via a simple affine mapping, and build the visible
// mobjects (axis lines, ticks, grid, labels) as submobjects of a VGroup.
import { VMobject, VGroup } from "./VMobject.js";
import * as V from "../core/math/vector.js";
import { Line, DashedLine, Arrow, Dot, Circle, Polygon, Rectangle } from "./geometry.js";
import { Text } from "./text/Text.js";
import { getDefaultFont } from "./vectorized_text.js";
import { ParametricFunction } from "./functions.js";
import { joinSegments } from "./join_segments.js";
import { MathTex } from "./mathtex.js";
import { RasterDecimalNumber } from "./value_tracker.js";
import { LinearBase } from "./graphing_scale.js";
import { rangeArg } from "../core/number_arg.js";
import { BLACK, BLUE, Color, colorGradient, GREEN, invertColor, YELLOW } from "../core/color.js";
import { FRAME_X_RADIUS, FRAME_Y_RADIUS } from "../core/constants.js";
// Inclusive-ish range: values from start up to (and including, within eps) stop.
export function makeTickRange([start, stop, step]) {
    const out = [];
    if (step === 0)
        return out;
    const eps = 1e-6 * Math.abs(step);
    if (step > 0)
        for (let x = start; x <= stop + eps; x += step)
            out.push(x);
    else
        for (let x = start; x >= stop - eps; x += step)
            out.push(x);
    return out;
}
/**
 * numpy.arange(start, stop, step) for a positive/negative step (same element
 * count formula, start + i*step values).
 */
function arange(start, stop, step) {
    const out = [];
    if (step === 0)
        return out;
    const n = Math.ceil((stop - start) / step);
    for (let i = 0; i < n; i++)
        out.push(start + i * step);
    return out;
}
/**
 * Manim CE `NumberLine.get_tick_range` (number_line.py): ticks are anchored at
 * 0 (so a range such as [-7.11, 7.11, 1] ticks at the integers), `x_max` is
 * only included when there is no tip, and `excludeOriginTick` drops 0.
 */
export function ceTickRange([xMin, xMaxIn, xStep], opts = {}) {
    const step = xStep ?? 1;
    const xMax = opts.includeTip ? xMaxIn : xMaxIn + 1e-6;
    let ticks;
    if ((xMin < xMax && xMax < 0) || (xMax > xMin && xMin > 0)) {
        ticks = arange(xMin, xMax, step);
    }
    else {
        const startPoint = opts.excludeOriginTick ? step : 0;
        const neg = arange(startPoint, Math.abs(xMin) + 1e-6, step).map((v) => -v);
        const pos = arange(startPoint, xMax, step);
        ticks = [...new Set([...neg, ...pos].map((v) => v + 0))].sort((a, b) => a - b);
    }
    return ticks;
}
/** Number labels have a real minus sign, "−". A font without it keeps the hyphen. */
function realMinus(text) {
    if (!text.startsWith("-"))
        return text;
    const font = getDefaultFont();
    return !font || font.charToGlyph("\u2212")?.index ? "\u2212" + text.slice(1) : text;
}
/** The width of the sign in front of a number label: that of its first glyph. 0 when the label has only one shape. */
function signWidth(label) {
    if (label._isText)
        return label.getWidth() / Math.max(1, label.text?.length ?? 1);
    const glyphs = label.getFamily().filter((m) => m.points.length > 0);
    return glyphs.length > 1 ? glyphs[0].getWidth() : 0;
}
export class NumberLine extends VGroup {
    xMin;
    xMax;
    xStep;
    length;
    tickSize;
    includeNumbers;
    includeTip;
    fontSize;
    /** manim parity: show numbers ONLY at these values (implies numbers on). */
    numbersToInclude;
    /** manim parity: draw these values' ticks 2x long. */
    numbersWithElongatedTicks;
    /** CE `numbers_to_exclude`. */
    numbersToExclude;
    /** CE `exclude_origin_tick`. */
    excludeOriginTick;
    /** CE `include_ticks`. */
    includeTicks;
    /** CE `longer_tick_multiple`. */
    longerTickMultiple;
    /** CE `label_direction`. */
    labelDirection;
    /** CE `line_to_number_buff`. */
    lineToNumberBuff;
    /** CE `label_constructor`; null builds a `Text`. */
    labelConstructor;
    /** CE `decimal_number_config`; null writes numbers as short as they are. */
    decimalNumberConfig;
    /** Custom-label group built by addLabels() or Axes.addCoordinates({value: label}). */
    labels;
    unit;
    _leftX;
    scaling;
    /** Position-space (post-scaling) range endpoints used for the affine map. */
    _sMin;
    _sMax;
    axisLine;
    ticks;
    numbers;
    constructor(config = {}) {
        super();
        const range = config.xRange ?? config.range ?? [-7, 7, 1]; // CE: the frame half-width, rounded
        this.xMin = range[0];
        this.xMax = range[1];
        this.xStep = range[2] ?? 1;
        this.scaling = config.scaling ?? new LinearBase();
        // Position-space endpoints (identity for a linear scale).
        this._sMin = this.scaling.functionOf(this.xMin);
        this._sMax = this.scaling.functionOf(this.xMax);
        // Default: 1 world unit per position unit (CE unit_size).
        this.length = config.length ?? (config.unitSize ?? 1) * (this._sMax - this._sMin);
        this.color = (config.color ?? "#FFFFFF");
        this.tickSize = config.tickSize ?? 0.1;
        this.numbersToInclude = config.numbersToInclude ?? null;
        this.numbersWithElongatedTicks = config.numbersWithElongatedTicks ?? null;
        this.numbersToExclude = config.numbersToExclude ?? [];
        this.excludeOriginTick = config.excludeOriginTick ?? false;
        this.includeTicks = config.includeTicks ?? true;
        this.longerTickMultiple = config.longerTickMultiple ?? 2;
        this.labelDirection = config.labelDirection ?? [...V.DOWN];
        this.lineToNumberBuff = config.lineToNumberBuff ?? 0.25;
        this.labelConstructor = config.labelConstructor ?? null;
        this.decimalNumberConfig = config.decimalNumberConfig ?? null;
        // numbersToInclude implies numbers on (manim behavior).
        this.includeNumbers = config.includeNumbers ?? (this.numbersToInclude != null);
        this.includeTip = config.includeTip ?? false;
        this.fontSize = config.fontSize ?? 0.35;
        // Unit scale: world units per position unit along this line.
        this.unit = this._sMax === this._sMin ? 1 : this.length / (this._sMax - this._sMin);
        // The line is horizontal, centered on the origin, from -length/2 to +length/2.
        this._leftX = -this.length / 2;
        this._build(config.rotation ?? 0);
    }
    _build(rotation = 0) {
        const start = [this._leftX, 0, 0];
        const end = [this._leftX + this.length, 0, 0];
        this.axisLine = this.includeTip
            ? new Arrow(start, end, { color: this.color, strokeColor: this.color, buff: 0 }) // CE add_tip: the tip ends at x_max (no buff)
            : new Line(start, end, { color: this.color, strokeColor: this.color });
        this.add(this.axisLine);
        // Tick marks. Values listed in numbersWithElongatedTicks (and any
        // extra values from numbersToInclude that fall off the tick grid) get
        // their own, longer ticks -- manim's x_axis_config parity.
        this.ticks = new VGroup();
        if (this.includeTicks) {
            for (const [x, size] of this._tickSpecs()) {
                const p = this.numberToPoint(x);
                const tick = new Line([p[0], p[1] - size, 0], [p[0], p[1] + size, 0], { color: this.color, strokeColor: this.color });
                this.ticks.add(tick);
            }
            this.add(this.ticks);
        }
        if (rotation)
            this.rotate(rotation, { aboutPoint: V.ORIGIN });
        if (this.includeNumbers)
            this._addNumbers();
    }
    /**
     * @internal CE `get_number_mobject`: the label of the number `x` beside its
     * point on the line as it is now. `unit` is written after the number.
     */
    _numberLabel(x, { fontSize = this.fontSize, color = this.color, direction = this.labelDirection, buff = this.lineToNumberBuff, unit = "" } = {}) {
        const text = this._formatNumber(x) + unit, style = { fontSize, color };
        const label = (this.labelConstructor ? this.labelConstructor(text, style) : new Text(realMinus(text), style));
        this._placeLabel(label, x, direction, buff);
        // As in CE the digits, not the minus, are under the tick.
        if (x < 0 && direction[0] === 0)
            label.shift([-signWidth(label) / 2, 0, 0]);
        return label;
    }
    /** Each tick's value and half-length: the tick range plus any off-grid elongated values. */
    _tickSpecs() {
        const eps = 1e-6 * Math.max(1, Math.abs(this.xStep));
        const elongated = this.numbersWithElongatedTicks ?? [];
        const tickValues = [...this.getTickRange()];
        for (const x of elongated) {
            if (!tickValues.some((t) => Math.abs(t - x) < eps))
                tickValues.push(x);
        }
        return tickValues.map((x) => [
            x,
            elongated.some((e) => Math.abs(e - x) < eps) ? this.tickSize * this.longerTickMultiple : this.tickSize,
        ]);
    }
    /**
     * CE `add_ticks()`: (re)build the tick marks for the line as it is now and
     * add them, replacing the current ones in place. Use it after changing
     * `tickSize`, `numbersWithElongatedTicks` or `longerTickMultiple`, or on a
     * line built with `includeTicks: false`. The ticks are then `this.ticks`.
     */
    addTicks() {
        const ticks = new VGroup();
        for (const [x, size] of this._tickSpecs())
            ticks.add(this.getTick(x, size));
        const at = this.ticks ? this.submobjects.indexOf(this.ticks) : -1;
        if (at >= 0)
            this.submobjects[at] = ticks;
        else
            this.submobjects.splice(Math.min(1, this.submobjects.length), 0, ticks);
        this.ticks = ticks;
        return this;
    }
    /** @internal Put a label beside the point for `x` (CE label_direction / line_to_number_buff). */
    _placeLabel(label, x, direction = this.labelDirection, buff = this.lineToNumberBuff) {
        label.nextTo(this.numberToPoint(x), direction, buff);
    }
    /**
     * CE `add_labels(dict_values, direction, buff, font_size, label_constructor)`:
     * put a custom label beside the line at each value and add them as
     * `this.labels`, replacing earlier ones. `dictValues` is `{ value: label }`
     * (or a `Map`, for keys that are not plain numbers in source). A label that
     * is already a mobject is used as it is; otherwise `labelConstructor(label)`
     * (or else the line's own `labelConstructor`) builds it, which by default makes a string a `MathTex` and a number a
     * `Text` in this line's number format. `direction` defaults to
     * `labelDirection`, `buff` to `lineToNumberBuff`.
     * `fontSize` applies to the labels built here, not to mobjects passed in.
     */
    addLabels(dictValues, opts = {}) {
        if (this.labels)
            this.remove(this.labels);
        const direction = opts.direction ?? this.labelDirection;
        const buff = opts.buff ?? this.lineToNumberBuff;
        const color = opts.color ?? this.color;
        const entries = dictValues instanceof Map
            ? [...dictValues.entries()].map(([k, v]) => [Number(k), v])
            : Object.entries(dictValues).map(([k, v]) => [Number(k), v]);
        const labels = new VGroup();
        for (const [x, value] of entries) {
            let label;
            if (value != null && typeof value === "object" && typeof value.nextTo === "function")
                label = value;
            else if (opts.labelConstructor)
                label = opts.labelConstructor(value);
            else if (this.labelConstructor) {
                label = this.labelConstructor(typeof value === "number" ? this._formatNumber(value) : String(value), { fontSize: opts.fontSize ?? this.fontSize, color });
            }
            else if (typeof value === "string") {
                label = new MathTex(value, opts.fontSize != null ? { color, fontSize: opts.fontSize } : { color });
            }
            else {
                const text = typeof value === "number" ? this._formatNumber(value) : String(value);
                label = new Text(text, { fontSize: opts.fontSize ?? this.fontSize, color });
            }
            this._placeLabel(label, x, direction, buff);
            labels.add(label);
        }
        this.labels = labels;
        this.add(labels);
        return this;
    }
    _addNumbers(explicit) {
        // CE add_numbers: x_values defaults to the tick range, minus numbers_to_exclude.
        if (this.numbers)
            this.remove(this.numbers);
        this.numbers = new VGroup();
        const values = explicit ?? this.numbersToInclude ?? this.getTickRange();
        for (const x of values) {
            if (this.numbersToExclude.some((e) => Math.abs(e - x) < 1e-9))
                continue;
            this.numbers.add(this._numberLabel(x));
        }
        this.add(this.numbers);
    }
    // --- public tick / number API (CE number_line.py, #138) -------------------
    /** CE `get_tick_marks()`: the group of tick marks built at construction. */
    getTickMarks() { return this.ticks; }
    /**
     * CE `get_tick(x, size)`: a new tick mark at `x`, perpendicular to the line
     * as it is now (so it is right after a rotate/shift), `2 * size` long. Not
     * added to the line.
     */
    getTick(x, size = this.tickSize) {
        const p = this.numberToPoint(x);
        const d = V.normalize(V.sub(this.axisLine.getEnd(), this.axisLine.getStart()));
        const perp = [-d[1], d[0], 0];
        return new Line([p[0] - perp[0] * size, p[1] - perp[1] * size, p[2] ?? 0], [p[0] + perp[0] * size, p[1] + perp[1] * size, p[2] ?? 0], { color: this.color, strokeColor: this.color });
    }
    /**
     * CE `get_number_mobject(x)`: the label for `x`, built and placed exactly as
     * `includeNumbers` does. Not added to the line. `direction` defaults to the
     * line's `labelDirection`, `buff` to its `lineToNumberBuff`. The label of a
     * number below 0 has a real minus sign, and its digits are under the tick.
     */
    getNumberMobject(x, opts = {}) {
        return this._numberLabel(x, opts);
    }
    /** GL `get_number_mobjects(*numbers)`: labels for the given values (default: the tick range minus `numbersToExclude`). Not added. */
    getNumberMobjects(...numbers) {
        const values = numbers.length
            ? numbers
            : this.getTickRange().filter((x) => !this.numbersToExclude.some((e) => Math.abs(e - x) < 1e-9));
        const group = new VGroup();
        for (const x of values)
            group.add(this.getNumberMobject(x));
        return group;
    }
    /**
     * CE `add_numbers(x_values=None, excluding=None)`: (re)build the number
     * labels and add them, replacing any existing ones. `xValues` defaults to
     * `numbersToInclude` or the tick range; `excluding` defaults to
     * `numbersToExclude`. The labels are then `this.numbers`.
     */
    addNumbers(xValues, opts = {}) {
        const saved = this.numbersToExclude;
        if (opts.excluding)
            this.numbersToExclude = opts.excluding;
        try {
            this._addNumbers(xValues ?? undefined);
        }
        finally {
            this.numbersToExclude = saved;
        }
        return this;
    }
    /** CE `NumberLine.get_unit_vector()`: the world-space step for one unit along the line as it is now. */
    getUnitVector() {
        const span = V.sub(this.axisLine.getEnd(), this.axisLine.getStart());
        const range = this._sMax - this._sMin;
        const v = range === 0 ? V.normalize(span) : V.scale(span, 1 / range);
        return [v[0], v[1], v[2] ?? 0];
    }
    /** CE `rotate_about_number(number, angle, axis=OUT)`: rotate the whole line about the point for `number`. */
    rotateAboutNumber(number, angle, axis = V.OUT) {
        return this.rotate(angle, { axis, aboutPoint: this.numberToPoint(number) });
    }
    /** CE `rotate_about_zero(angle, axis=OUT)`. */
    rotateAboutZero(angle, axis = V.OUT) {
        return this.rotateAboutNumber(0, angle, axis);
    }
    _formatNumber(x) {
        // Trim floating noise; drop trailing zeros.
        const r = Math.round(x * 1e6) / 1e6;
        const text = Number.isInteger(r) ? String(r) : String(parseFloat(r.toFixed(3)));
        if (!this.decimalNumberConfig)
            return text;
        return new RasterDecimalNumber(r, { numDecimalPlaces: text.split(".")[1]?.length ?? 0, ...this.decimalNumberConfig }).getTex();
    }
    getTickRange() {
        return ceTickRange([this.xMin, this.xMax, this.xStep], {
            includeTip: this.includeTip,
            excludeOriginTick: this.excludeOriginTick,
        });
    }
    // Data number -> world point on the line. Applies the scale base first,
    // then interpolates between the axis line's CURRENT endpoints (rather than
    // the frozen construction-time _leftX/unit scalars) so the result stays in
    // sync with any shift()/rotate()/scale() applied after construction, or to
    // a parent group this NumberLine has been nested in (issue #2).
    numberToPoint(x) {
        const s = this.scaling.functionOf(x);
        const alpha = this._sMax === this._sMin ? 0 : (s - this._sMin) / (this._sMax - this._sMin);
        return V.lerp(this.axisLine.getStart(), this.axisLine.getEnd(), alpha);
    }
    n2p(x) { return this.numberToPoint(x); }
    // World point -> data number. Projects p onto the axis line's CURRENT
    // direction vector (not just its x-coordinate), so this works whether the
    // line is horizontal, vertical (rotated), or has been shifted/scaled.
    pointToNumber(p) {
        const start = this.axisLine.getStart();
        const end = this.axisLine.getEnd();
        const dir = V.sub(end, start);
        const denom = V.dot(dir, dir);
        const alpha = denom === 0 ? 0 : V.dot(V.sub(p, start), dir) / denom;
        const s = this._sMin + alpha * (this._sMax - this._sMin);
        return this.scaling.inverseFunctionOf(s);
    }
    p2n(p) { return this.pointToNumber(p); }
    getUnitSize() { return this.unit; }
}
/** The label the axes classes build: a mobject as it is, a string as `MathTex`, anything else as `Text`. */
export function makeAxesLabel(label, color) {
    if (label instanceof VMobject)
        return label;
    if (typeof label === "string")
        return new MathTex(label, { color: color });
    return new Text(String(label), { color: color });
}
export class Axes extends VGroup {
    xRange;
    yRange;
    xLength;
    yLength;
    xAxis;
    yAxis;
    /** Per-axis custom labels / number labels added by addCoordinates() (CE `coordinate_labels`). */
    coordinateLabels;
    constructor(config = {}) {
        super();
        // Manim CE CoordinateSystem.__init__: x_range/y_range default to
        // round(+-frame_x_radius) / round(+-frame_y_radius) with step 1 (two-term
        // ranges get step 1); Axes.__init__: x_length = round(frame_width) - 2,
        // y_length = round(frame_height) - 2 (12 x 6 at the 16:9 default frame).
        const withStep = (r) => (r.length === 2 ? [r[0], r[1], 1] : r);
        this.xRange = withStep(config.xRange ?? [Math.round(-FRAME_X_RADIUS), Math.round(FRAME_X_RADIUS), 1]);
        this.yRange = withStep(config.yRange ?? [Math.round(-FRAME_Y_RADIUS), Math.round(FRAME_Y_RADIUS), 1]);
        this.xLength = config.xLength ?? Math.round(FRAME_X_RADIUS * 2) - 2;
        this.yLength = config.yLength ?? Math.round(FRAME_Y_RADIUS * 2) - 2;
        this.color = (config.color ?? "#FFFFFF");
        // CE Axes.__init__: axis_config = {include_tip: tips, numbers_to_exclude: [0]}
        // (tips defaults to True); axis_config.include_tip still wins when set.
        const axisConfig = {
            numbersToExclude: [0],
            ...(config.axisConfig ?? {}),
        };
        const tip = axisConfig.includeTip ?? config.tips ?? true;
        // CE: exclude_origin_tick is True for linear axes (the 0 tick is dropped),
        // False for non-linear scalings (value 0 is not the lowest tick there).
        const isLinear = (c) => c?.scaling == null || c.scaling instanceof LinearBase;
        const xCfg = { ...axisConfig, ...(config.xAxisConfig ?? {}) };
        const yCfg = { ...axisConfig, labelDirection: [...V.LEFT], ...(config.yAxisConfig ?? {}) };
        this.xAxis = new NumberLine({
            xRange: this.xRange,
            length: this.xLength,
            color: this.color,
            includeTip: tip,
            ...xCfg,
            excludeOriginTick: isLinear(xCfg),
            rotation: 0, // the axes turn their own lines
        });
        this.yAxis = new NumberLine({
            xRange: this.yRange,
            length: this.yLength,
            color: this.color,
            includeTip: tip,
            ...yCfg,
            excludeOriginTick: isLinear(yCfg),
            rotation: 0,
        });
        // Rotate the y-axis to be vertical (about the origin, its own zero-crossing).
        this.yAxis.rotate(Math.PI / 2, { axis: V.OUT, aboutPoint: V.ORIGIN });
        // Shift each axis so its origin-reference sits at the world origin, making
        // the two axes cross there. For a log axis (where value 0 has no finite
        // position) the reference falls back to the axis minimum. numberToPoint
        // reads live axisLine geometry, so this correctly accounts for the
        // rotate() just applied to yAxis.
        this.xAxis.shift(V.neg(this.xAxis.numberToPoint(this._xRef())));
        this.yAxis.shift(V.neg(this.yAxis.numberToPoint(this._yRef())));
        this.add(this.xAxis, this.yAxis);
        // The labels the y-axis built in its constructor turned with it. They are
        // built again below, upright, on the line as it is then.
        if (this.yAxis.includeNumbers && this.yAxis.numbers) {
            this.yAxis.remove(this.yAxis.numbers);
            this.yAxis.numbers = undefined;
        }
        // manim parity: the middle of the two ranges is at the center of the
        // screen, wherever the data origin is then. Labels, tips and ticks do not
        // count. coordsToPoint reads live axis geometry, so the mapping follows.
        const middle = ({ axisLine }) => V.midpoint(axisLine.getStart(), axisLine.getEnd());
        this.shift([-middle(this.xAxis)[0], -middle(this.yAxis)[1], 0]);
        if (this.yAxis.includeNumbers && !this.yAxis.numbers) {
            this.yAxis._addNumbers();
        }
    }
    // Data value used as each axis's crossing reference: 0 when it's actually
    // within the axis's configured range, otherwise the axis minimum.
    //
    // Bug found while fixing issue #31 (ThreeDAxes' identical problem): this
    // used to check `Number.isFinite(this.xAxis.scaling.functionOf(0))`,
    // which only catches a TRUE log-scale axis (functionOf(0) = log(0) =
    // -Infinity) -- not the far more common case of a plain LINEAR range that
    // simply doesn't straddle 0 (e.g. xRange: [1.1, 3.4]), where
    // functionOf(0) is still a perfectly finite (if off-segment) number.
    // Confirmed via direct repro: `new Axes({ xRange: [1.1, 3.4, 0.5], ... })`
    // rendered its x-axis spanning world x∈[4.07, 12.57] -- nowhere near the
    // y-axis's crossing at world x=0 -- exactly the "disconnected axes" bug
    // issue #31 reports for ThreeDAxes, just not previously noticed here.
    _xRef() {
        return this.xAxis.xMin <= 0 && 0 <= this.xAxis.xMax ? 0 : this.xAxis.xMin;
    }
    _yRef() {
        return this.yAxis.xMin <= 0 && 0 <= this.yAxis.xMax ? 0 : this.yAxis.xMin;
    }
    // Data coords (x,y) -> world point. Mirrors upstream manim's
    // CoordinateSystem.coords_to_point: sum each axis's displacement from its
    // own reference point onto a shared origin. Since every piece is read from
    // the axes' CURRENT (possibly shifted/rotated/scaled/nested) geometry via
    // numberToPoint, this stays correct after any transform applied post
    // construction — see issue #2 — not just the constructor's own shift.
    coordsToPoint(x, y) {
        const origin = this.xAxis.numberToPoint(this._xRef());
        const dx = V.sub(this.xAxis.numberToPoint(x), origin);
        const dy = V.sub(this.yAxis.numberToPoint(y), this.yAxis.numberToPoint(this._yRef()));
        return V.add(origin, V.add(dx, dy));
    }
    c2p(x, y) { return this.coordsToPoint(x, y); }
    // Horizontal/vertical world coordinate for data value x/y, i.e. the point
    // on that axis's own current line (used by labels/grid, which anchor
    // directly on an axis rather than needing a full (x,y) pair).
    _xWorld(x) { return this.xAxis.numberToPoint(x)[0]; }
    _yWorld(y) { return this.yAxis.numberToPoint(y)[1]; }
    // World point -> data coords: project onto each axis independently.
    pointToCoords(p) {
        return [this.xAxis.pointToNumber(p), this.yAxis.pointToNumber(p)];
    }
    p2c(p) { return this.pointToCoords(p); }
    /**
     * CE `plot(function, x_range, use_smoothing, discontinuities)`: the graph
     * y = `fn(x)`, a smooth curve through samples over `xRange`, both ends
     * included. `useSmoothing: false` joins the samples with straight lines, for a
     * function with corners or jumps; `discontinuities` leaves a gap at these x.
     * The other options are those of a mobject, such as `strokeWidth`.
     */
    plot(fn, config = {}) {
        const range = config.xRange ?? this.xRange;
        if (config.xRange)
            rangeArg("plot(): xRange", range, range[2] ?? 1); // without a step, one is computed below
        const color = config.color ?? "#FFFF00";
        const start = range[0];
        const stop = range[1];
        // Sampling density: an EXPLICIT step in config.xRange wins; otherwise
        // sample densely (manim samples per-pixel-ish and smooths). The axis's
        // own xRange step is a TICK step, not a sampling step -- using it made
        // plot(sin) a jagged 1-unit polyline (found porting SinAndCosFunctionPlot).
        const step = config.xRange?.[2] ?? ((stop - start) / 200 || 1);
        const domainSamples = [];
        let building = true;
        const { xRange: _range, ...rest } = config;
        const graph = new ParametricFunction((x) => {
            const y = fn(x);
            if (building && Number.isFinite(y))
                domainSamples.push([x, y]);
            return this.coordsToPoint(x, y);
        }, { strokeColor: color, fillOpacity: 0, ...rest, color, tRange: [start, stop, step] });
        building = false;
        if (stop < start)
            graph.points = [];
        graph.underlyingFunction = fn;
        // manim parity: plots carry their domain bounds (FollowingGraphCamera
        // does `axes.i2gp(graph.t_min, graph)`).
        graph.tMin = start;
        graph.tMax = stop;
        graph.t_min = start;
        graph.t_max = stop;
        // Hidden tag (mirrors the matchId/autoId convention elsewhere) recording
        // the domain-space samples that produced this curve, so
        // reprojectCurve(curve, targetSystem) can rebuild it against a different
        // coordinate system without the caller having to re-supply the samples.
        graph._domainSamples = domainSamples;
        return graph;
    }
    getGraph(fn, config = {}) { return this.plot(fn, config); }
    // A straight line in data space between two coord pairs.
    plotLine([x1, y1], [x2, y2], config = {}) {
        const color = config.color ?? this.color;
        return new Line(this.coordsToPoint(x1, y1), this.coordsToPoint(x2, y2), {
            color,
            strokeColor: color,
        });
    }
    // Vertical segment from the x-axis up to the graph at data-x.
    getVerticalLine(xOrPoint, graphOrY, config = {}) {
        // manim's primary form is a world POINT (usually from i2gp/c2p):
        // `ax.get_vertical_line(ax.i2gp(2, curve), color=YELLOW)`. The (x, graph)
        // form is kept as the ecmanim-native overload.
        if (Array.isArray(xOrPoint)) {
            const point = xOrPoint;
            const cfg = (graphOrY != null && typeof graphOrY === "object" && !graphOrY.underlyingFunction ? graphOrY : config);
            const [xd] = this.pointToCoords(point);
            const base = this.coordsToPoint(xd, 0);
            const color = cfg.color ?? this.color;
            const LineCtor = cfg.lineFunc ?? Line;
            return new LineCtor(base, point, { color, strokeColor: color, ...(cfg.lineConfig ?? {}) });
        }
        const x = xOrPoint;
        const y = typeof graphOrY === "function"
            ? graphOrY(x)
            : (graphOrY?.underlyingFunction ? graphOrY.underlyingFunction(x) : graphOrY);
        const color = config.color ?? this.color;
        const LineCtor = config.lineFunc ?? Line;
        return new LineCtor(this.coordsToPoint(x, 0), this.coordsToPoint(x, y), {
            color,
            strokeColor: color,
        });
    }
    // --- Axis accessors ------------------------------------------------------
    getAxes() { const g = new VGroup(); g.add(this.xAxis, this.yAxis); return g; }
    getXAxis() { return this.xAxis; }
    getYAxis() { return this.yAxis; }
    getOrigin() { return this.coordsToPoint(0, 0); }
    getXUnitSize() { return this.xAxis.unit; }
    getYUnitSize() { return this.yAxis.unit; }
    // --- Polar / cartesian conversions ---------------------------------------
    polarToPoint(radius, azimuth) {
        return this.coordsToPoint(radius * Math.cos(azimuth), radius * Math.sin(azimuth));
    }
    pr2pt(radius, azimuth) { return this.polarToPoint(radius, azimuth); }
    pointToPolar(point) {
        const [x, y] = this.pointToCoords(point);
        return [Math.hypot(x, y), Math.atan2(y, x)];
    }
    pt2pr(point) { return this.pointToPolar(point); }
    // --- Graph sampling helpers ----------------------------------------------
    /** Resolve the underlying y=f(x) for a graph mobject (or a bare function). */
    _funcOf(graph) {
        if (typeof graph === "function")
            return graph;
        if (graph && typeof graph.underlyingFunction === "function")
            return graph.underlyingFunction;
        throw new Error("graph has no underlyingFunction");
    }
    inputToGraphCoords(x, graph) {
        return [x, this._funcOf(graph)(x)];
    }
    i2gc(x, graph) { return this.inputToGraphCoords(x, graph); }
    inputToGraphPoint(x, graph) {
        const [gx, gy] = this.inputToGraphCoords(x, graph);
        return this.coordsToPoint(gx, gy);
    }
    i2gp(x, graph) { return this.inputToGraphPoint(x, graph); }
    slopeOfTangent(x, graph, dx = 1e-6) {
        const f = this._funcOf(graph);
        return (f(x + dx) - f(x - dx)) / (2 * dx);
    }
    angleOfTangent(x, graph, dx = 1e-6) {
        // Angle in *world* space, accounting for the axes' unit scaling.
        const f = this._funcOf(graph);
        const p0 = this.coordsToPoint(x, f(x));
        const p1 = this.coordsToPoint(x + dx, f(x + dx));
        return Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    }
    // --- Derived graphs (CE plot_derivative_graph & co, #139) -----------------
    /**
     * CE `plot_derivative_graph(graph, color=GREEN)`: plot the derivative of
     * `graph` (a plot or a function). The derivative is taken in data space
     * (`slopeOfTangent`), so it is the true dy/dx whatever the axes' unit sizes.
     * `config` goes to `plot()`.
     */
    plotDerivativeGraph(graph, config = {}) {
        return this.plot((x) => this.slopeOfTangent(x, graph), { color: "#83C167", ...config });
    }
    /**
     * CE `plot_antiderivative_graph(graph, y_intercept=0, samples=50)`: plot
     * `yIntercept` plus the integral of `graph` from 0 to x, by the trapezoid
     * rule over `samples` points. The rest of `config` goes to `plot()`.
     */
    plotAntiderivativeGraph(graph, config = {}) {
        const { yIntercept = 0, samples = 50, ...plotConfig } = config;
        const f = this._funcOf(graph);
        const n = Math.max(2, Math.floor(samples));
        const antiderivative = (x) => {
            const h = x / (n - 1);
            let sum = 0;
            let prev = f(0);
            for (let i = 1; i < n; i++) {
                const cur = f(i * h);
                sum += ((prev + cur) / 2) * h;
                prev = cur;
            }
            return sum + yIntercept;
        };
        return this.plot(antiderivative, plotConfig);
    }
    /**
     * GL `get_tangent_line(x, graph, length=5)`: a line of world length `length`
     * centred on the graph at `x`, at the tangent's on-screen angle.
     */
    getTangentLine(x, graph, opts = {}) {
        const length = opts.length ?? 5;
        const color = opts.color ?? this.color;
        const p = this.inputToGraphPoint(x, graph);
        const angle = this.angleOfTangent(x, graph);
        const half = [(Math.cos(angle) * length) / 2, (Math.sin(angle) * length) / 2, 0];
        return new Line(V.sub(p, half), V.add(p, half), { color, strokeColor: color });
    }
    /**
     * GL `get_scatterplot(x_values, y_values, **dot_config)`: one `Dot` per pair
     * of data values, in order, in a `VGroup`. `dotConfig` goes to each `Dot`
     * (`radius`, `color`, ...). GL returns a `DotCloud`; here the dots are
     * separate mobjects. A pair with a non-finite value gets no dot.
     */
    getScatterplot(xValues, yValues, dotConfig = {}) {
        if (xValues.length !== yValues.length) {
            throw new RangeError(`getScatterplot: xValues and yValues must have the same length, got ${xValues.length} and ${yValues.length}`);
        }
        const dots = new VGroup();
        for (let i = 0; i < xValues.length; i++) {
            const x = xValues[i], y = yValues[i];
            if (!Number.isFinite(x) || !Number.isFinite(y))
                continue;
            dots.add(new Dot({ ...dotConfig, point: this.coordsToPoint(x, y) }));
        }
        return dots;
    }
    /**
     * GL `bind_graph_to_func(graph, func, jagged=False)`: redraw `graph` from
     * `func` now and on every frame, so a function that reads a `ValueTracker`
     * (or anything else that changes) keeps its graph up to date. The x values
     * are the ones the graph was sampled at when it was bound. Points are
     * joined by a smooth curve, or by straight segments with `jagged: true`;
     * the graph becomes one path. Returns `graph`; its `underlyingFunction` is
     * set to `func`, so `inputToGraphPoint` and the label helpers follow it.
     */
    bindGraphToFunc(graph, func, opts = {}) {
        const g = graph;
        const xs = g._domainSamples
            ? g._domainSamples.map((d) => d[0])
            : graph.getAnchors().map((p) => this.xAxis.pointToNumber(p));
        g.underlyingFunction = func;
        graph.addUpdater((mob) => {
            const samples = [];
            for (const x of xs) {
                const y = func(x);
                if (Number.isFinite(y))
                    samples.push([x, y]);
            }
            const points = samples.map(([x, y]) => this.coordsToPoint(x, y));
            if (opts.jagged || points.length < 3)
                mob.setPointsAsCorners(points);
            else
                mob.setPointsSmoothly(points);
            mob._domainSamples = samples;
        }, { callUpdater: true });
        return graph;
    }
    // --- Labels --------------------------------------------------------------
    _mkLabel(label, color) {
        return makeAxesLabel(label, color ?? this.color);
    }
    getGraphLabel(graph, label, opts = {}) {
        const lbl = this._mkLabel(label, opts.color);
        const direction = opts.direction ?? V.RIGHT;
        const buff = opts.buff ?? 0.25;
        let x = opts.x ?? opts.xVal; // manim spells it x_val
        if (x == null) {
            // Default near the right end of the graph's x-range.
            x = this.xRange[1] - 0.1 * (this.xRange[1] - this.xRange[0]);
        }
        const anchor = this.inputToGraphPoint(x, graph);
        lbl.nextTo(anchor, direction, buff);
        if (opts.dot) {
            const dotConfig = { ...(opts.dotColor != null ? { color: opts.dotColor } : {}), ...(opts.dotConfig ?? {}) };
            const dot = new Dot({ point: anchor, ...dotConfig });
            lbl.add(dot);
            lbl.dot = dot;
        }
        return lbl;
    }
    getAxisLabels(xLabel = "x", yLabel = "y") {
        const g = new VGroup();
        g.add(this.getXAxisLabel(xLabel), this.getYAxisLabel(yLabel));
        return g;
    }
    /**
     * `edge` (CE `get_x_axis_label(edge=...)`) places the label beside that edge
     * of the axis's bounding box instead of the end of the axis line;
     * `rotation` (radians, about `rotationAxis`, default out of the screen)
     * turns the label before it is placed. With neither, the label is built as
     * before.
     */
    getXAxisLabel(label, opts = {}) {
        return this._axisLabel(label, this.xAxis, opts);
    }
    getYAxisLabel(label, opts = {}) {
        return this._axisLabel(label, this.yAxis, opts);
    }
    _axisLabel(label, axis, opts) {
        const lbl = this._mkLabel(label);
        if (opts.rotation != null && opts.rotation !== 0)
            lbl.rotate(opts.rotation, { axis: opts.rotationAxis ?? V.OUT });
        // Live geometry (the Axes recenters itself after construction).
        const anchor = opts.edge ? axis.getEdgeCenter(opts.edge) : axis.axisLine.getEnd();
        lbl.nextTo(anchor, opts.direction ?? V.UR, opts.buff ?? 0.2);
        return lbl;
    }
    /**
     * Attach number labels to the axes. Manim CE `Axes.add_coordinates(*axes_numbers)`
     * (coordinate_systems.py): one argument per axis (x, then y); an array of
     * values labels exactly those values, `null`/`undefined` keeps the axis's
     * default labels (its tick range minus `numbersToExclude`), and a plain
     * object `{value: label}` places custom labels (strings render as MathTex).
     * With no arguments both axes get default labels. Calling it again replaces
     * the previous labels. The labels are also collected in `coordinateLabels`.
     */
    addCoordinates(...axesNumbers) {
        const group = new VGroup();
        const args = axesNumbers.length ? axesNumbers : [null, null];
        [this.xAxis, this.yAxis].forEach((axis, i) => {
            if (i >= args.length)
                return;
            const values = args[i];
            if (axis.labels) {
                axis.remove(axis.labels);
                axis.labels = undefined;
            }
            if (values != null && !Array.isArray(values) && typeof values === "object") {
                const labels = new VGroup();
                for (const [k, label] of Object.entries(values)) {
                    const v = Number(k);
                    const lbl = this._mkLabel(label);
                    axis._placeLabel(lbl, v);
                    labels.add(lbl);
                }
                axis.labels = labels;
                axis.add(labels);
                group.add(labels);
                return;
            }
            const list = values == null ? undefined : values;
            axis.includeNumbers = true;
            axis._addNumbers(list);
            group.add(axis.numbers);
        });
        this.coordinateLabels = group;
        return this;
    }
    // --- Area under a graph --------------------------------------------------
    getArea(graph, opts = {}) {
        const f = this._funcOf(graph);
        const xr = opts.xRange ?? [this.xRange[0], this.xRange[1]];
        const x0 = xr[0], x1 = xr[1];
        const n = 60;
        const g = opts.boundedGraph ? this._funcOf(opts.boundedGraph) : null;
        const top = [];
        const bottom = [];
        for (let i = 0; i <= n; i++) {
            const x = x0 + (x1 - x0) * (i / n);
            top.push(this.coordsToPoint(x, f(x)));
            bottom.push(this.coordsToPoint(x, g ? g(x) : 0));
        }
        const verts = [...top, ...bottom.reverse()];
        // manim parity: color may be a GRADIENT tuple `(BLUE, GREEN)` -- rendered
        // via the sheen/gradient fields the renderers already support.
        // (ColorLike itself admits arrays, so an explicit cast keeps TS honest:
        // a top-level array here is always a list of color stops.)
        const colors = Array.isArray(opts.color) ? opts.color : null;
        const color = ((colors ? colors[0] : opts.color) ?? "#58C4DD");
        const poly = new Polygon(verts, { color, fillColor: color, strokeWidth: 0 });
        if (colors && colors.length > 1) {
            poly.gradientColors = colors.map((c) => Color.parse(c));
            poly.sheenDirection = V.RIGHT;
        }
        poly.fillOpacity = opts.opacity ?? 0.75;
        return poly;
    }
    // --- Riemann rectangles --------------------------------------------------
    /**
     * CE `get_riemann_rectangles`. The defaults are not CE's: `dx` is the step
     * of the x-axis, the color is blue, and several colors take turns unless
     * `gradient` is on.
     */
    getRiemannRectangles(graph, opts = {}) {
        const f = this._funcOf(graph);
        const bounded = opts.boundedGraph;
        // Both graphs have to be there.
        const xr = opts.xRange ?? [
            Math.max(graph.tMin ?? this.xRange[0], bounded?.tMin ?? -Infinity),
            Math.min(graph.tMax ?? this.xRange[1], bounded?.tMax ?? Infinity),
        ];
        const dx = opts.dx ?? 0.1;
        if (!(dx > 0))
            throw new RangeError(`getRiemannRectangles(): dx must be above 0, got ${dx}.`);
        rangeArg("getRiemannRectangles(): xRange", xr, dx);
        const sample = opts.inputSampleType ?? "left";
        const strokeWidth = opts.strokeWidth ?? opts.stroke ?? 1;
        const fillOpacity = opts.fillOpacity ?? 1;
        const eps = 1e-9;
        let colors = Array.isArray(opts.color)
            ? opts.color
            : opts.color != null ? [opts.color] : [BLUE, GREEN];
        if (opts.gradient ?? true) {
            let count = 0;
            for (let x = xr[0]; x < xr[1] - eps; x += dx)
                count++;
            colors = colorGradient(colors, count);
        }
        const bound = bounded == null ? null : this._funcOf(bounded);
        const widen = opts.widthScaleFactor ?? 1.001;
        const signed = opts.showSignedArea ?? true, border = opts.strokeColor ?? BLACK;
        const group = new VGroup();
        let i = 0;
        for (let x = xr[0]; x < xr[1] - eps; x += dx, i++) {
            const xr2 = Math.min(x + dx, xr[1]);
            const sx = sample === "left" ? x : sample === "right" ? xr2 : (x + xr2) / 2;
            const y = f(sx);
            const base = bound ? bound(sx) : 0;
            const p0 = this.coordsToPoint(x, base);
            const p1 = this.coordsToPoint(widen === 1 ? xr2 : x + widen * (xr2 - x), y);
            const w = Math.abs(p1[0] - p0[0]);
            const h = Math.abs(p1[1] - p0[1]);
            if (w === 0 || h === 0)
                continue;
            let color = colors[i % colors.length];
            if (signed && y < base)
                color = invertColor(color);
            const rect = new Rectangle({ width: w, height: h, color, fillColor: color, strokeWidth });
            if (!opts.blend)
                rect.setStroke(border);
            rect.fillOpacity = fillOpacity;
            rect.moveTo([(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, 0]);
            group.add(rect);
        }
        return group;
    }
    // --- Secant slope group --------------------------------------------------
    /**
     * CE `get_secant_slope_group`: the dx and dy lines, the secant and the
     * labels, which are also `group.dxLine`, `dfLine`, `secantLine`, `dxLabel`
     * and `dfLabel`.
     */
    getSecantSlopeGroup(x, graph, opts = {}) {
        const f = this._funcOf(graph);
        const dx = opts.dx || (this.xRange[1] - this.xRange[0]) / 10;
        const secantColor = opts.secantLineColor ?? GREEN;
        const dxColor = opts.dxLineColor ?? YELLOW;
        const dfColor = opts.dfLineColor ?? opts.dyLineColor ?? graph.strokeColor ?? YELLOW;
        const p1 = this.coordsToPoint(x, f(x));
        const p2 = this.coordsToPoint(x + dx, f(x + dx));
        const group = new VGroup();
        // dx segment (horizontal) and df segment (vertical) forming the triangle.
        const corner = [p2[0], p1[1], 0];
        const dxLine = new Line(p1, corner, { color: dxColor });
        const dfLine = new Line(corner, p2, { color: dfColor });
        group.add(dxLine, dfLine);
        group.dxLine = dxLine;
        group.dfLine = dfLine;
        // Extend the secant to the requested length.
        const len = opts.secantLineLength ?? 10;
        const dir = V.normalize(V.sub(p2, p1));
        const mid = V.midpoint(p1, p2);
        const a = V.sub(mid, V.scale(dir, len / 2));
        const b = V.add(mid, V.scale(dir, len / 2));
        const secant = new Line(a, b, { color: secantColor });
        if (opts.includeSecantLine ?? true) {
            group.add(secant);
            group.secantLine = secant;
        }
        const dfText = opts.dfLabel ?? opts.dyLabel, labels = new VGroup();
        if (opts.dxLabel != null)
            labels.add((group.dxLabel = this._mkLabel(opts.dxLabel, dxColor)));
        if (dfText != null)
            labels.add((group.dfLabel = this._mkLabel(dfText, dfColor)));
        if (labels.submobjects.length) {
            // They fit beside their lines: the widest is at most 0.8 of the one, the highest 0.8 of the other.
            const width = 0.8 * dxLine.getWidth(), height = 0.8 * dfLine.getHeight();
            const widest = Math.max(...labels.submobjects.map((m) => m.getWidth()));
            if (width > 0 && widest > width)
                for (const m of labels.submobjects)
                    m.scale(width / widest);
            const highest = Math.max(...labels.submobjects.map((m) => m.getHeight()));
            if (height > 0 && highest > height)
                for (const m of labels.submobjects)
                    m.scale(height / highest);
            const side = Math.sign(dx);
            group.dxLabel?.nextTo(dxLine, V.scale(V.DOWN, side), group.dxLabel.getHeight() / 2);
            group.dfLabel?.nextTo(dfLine, V.scale(V.RIGHT, side), group.dfLabel.getHeight() / 2);
            group.add(...labels.submobjects);
        }
        return group;
    }
    // --- Assorted line helpers -----------------------------------------------
    getVerticalLinesToGraph(graph, opts = {}) {
        const xr = opts.xRange ?? [this.xRange[0], this.xRange[1]];
        const n = opts.numLines ?? 20;
        const group = new VGroup();
        for (let i = 0; i < n; i++) {
            const x = xr[0] + (xr[1] - xr[0]) * (i / Math.max(1, n - 1));
            group.add(this.getVerticalLine(x, graph, { color: opts.color }));
        }
        return group;
    }
    getHorizontalLine(point, opts = {}) {
        const [, y] = this.pointToCoords(point);
        const start = this.coordsToPoint(0, y);
        const color = opts.color ?? this.color;
        const LineCtor = opts.lineFunc ?? Line;
        return new LineCtor(start, [point[0], start[1], 0], { color, strokeColor: color, ...(opts.lineConfig ?? {}) });
    }
    getVerticalLineToPoint(point, opts = {}) {
        const [x] = this.pointToCoords(point);
        const start = this.coordsToPoint(x, 0);
        const color = opts.color ?? this.color;
        const LineCtor = opts.lineFunc ?? Line;
        return new LineCtor(start, [start[0], point[1], 0], { color, strokeColor: color, ...(opts.lineConfig ?? {}) });
    }
    getLinesToPoint(point, opts = {}) {
        const g = new VGroup();
        g.add(this.getHorizontalLine(point, opts), this.getVerticalLineToPoint(point, opts));
        return g;
    }
    /**
     * Manim CE `get_line_from_axis_to_point(index, point, line_config, line_func,
     * color, stroke_width)`: a line from the foot of `point` on an axis (0 for
     * the x-axis, 1 for the y-axis) to `point`. As in CE it is a `DashedLine`,
     * white, stroke width 2, unless the options say otherwise; `lineConfig` is
     * passed to the line's constructor. `getHorizontalLine` and
     * `getVerticalLineToPoint` are the older helpers for the same two lines
     * and stay solid and axis-coloured by default.
     */
    getLineFromAxisToPoint(index, point, opts = {}) {
        if (index !== 0 && index !== 1)
            throw new RangeError(`getLineFromAxisToPoint: index must be 0 (x-axis) or 1 (y-axis), got ${index}`);
        const axis = index === 0 ? this.xAxis : this.yAxis;
        const a = axis.axisLine.getStart();
        const b = axis.axisLine.getEnd();
        const dir = V.sub(b, a);
        const len2 = V.dot(dir, dir);
        const p = [point[0], point[1], point[2] ?? 0];
        const t = len2 > 0 ? V.dot(V.sub(p, a), dir) / len2 : 0;
        const foot = V.add(a, V.scale(dir, t));
        const color = opts.color ?? "#FFFFFF";
        const LineCtor = opts.lineFunc ?? DashedLine;
        return new LineCtor(foot, p, {
            ...(opts.lineConfig ?? {}),
            color,
            strokeColor: color,
            strokeWidth: opts.strokeWidth ?? 2,
        });
    }
    getTLabel(x, graph, label) {
        const lbl = this._mkLabel(label);
        lbl.nextTo(this.inputToGraphPoint(x, graph), V.UR, 0.2);
        return lbl;
    }
    // --- Extra plotting variants ---------------------------------------------
    plotParametricCurve(fn, opts = {}) {
        const tr = opts.tRange ?? [0, 2 * Math.PI, 0.02];
        rangeArg("plotParametricCurve(): tRange", tr, tr[2] ?? 1);
        const step = tr[2] ?? ((tr[1] - tr[0]) / 200 || 1);
        const corners = [];
        for (const t of samplesOf(tr[0], tr[1], step)) {
            const [x, y] = fn(t);
            if (Number.isFinite(x) && Number.isFinite(y))
                corners.push(this.coordsToPoint(x, y));
        }
        const color = opts.color ?? "#FFFF00";
        const graph = new VMobject({ strokeColor: color, color });
        graph.setPointsAsCorners(corners);
        graph.fillOpacity = 0;
        graph.underlyingParametric = fn;
        return graph;
    }
    plotPolarGraph(rFn, opts = {}) {
        const tr = opts.thetaRange ?? [0, 2 * Math.PI, 0.02];
        rangeArg("plotPolarGraph(): thetaRange", tr, tr[2] ?? 1);
        return this.plotParametricCurve((theta) => {
            const r = rFn(theta);
            return [r * Math.cos(theta), r * Math.sin(theta)];
        }, { tRange: tr, color: opts.color });
    }
    plotImplicitCurve(fn, opts = {}) {
        // Marching squares over the plane: a short segment in every grid cell that
        // the zero contour of fn crosses, joined to one path with a part for each branch.
        const n = opts.n ?? 60;
        const [xa, xb] = [this.xRange[0], this.xRange[1]];
        const [ya, yb] = [this.yRange[0], this.yRange[1]];
        const dx = (xb - xa) / n;
        const dy = (yb - ya) / n;
        const color = opts.color ?? "#FFFF00";
        const segments = [];
        const interp = (xA, yA, vA, xB, yB, vB) => {
            const t = vA === vB ? 0.5 : vA / (vA - vB);
            return this.coordsToPoint(xA + (xB - xA) * t, yA + (yB - yA) * t);
        };
        // One value for each corner, so that the cells around it agree on its side of the curve.
        const xs = Array.from({ length: n + 1 }, (_, i) => xa + i * dx), ys = Array.from({ length: n + 1 }, (_, j) => ya + j * dy);
        const values = xs.map((x) => ys.map((y) => fn(x, y)));
        for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
                const x0 = xs[i], x1 = xs[i + 1], y0 = ys[j], y1 = ys[j + 1];
                const v00 = values[i][j], v10 = values[i + 1][j], v11 = values[i + 1][j + 1], v01 = values[i][j + 1];
                const edges = [];
                if ((v00 > 0) !== (v10 > 0))
                    edges.push(interp(x0, y0, v00, x1, y0, v10));
                if ((v10 > 0) !== (v11 > 0))
                    edges.push(interp(x1, y0, v10, x1, y1, v11));
                if ((v11 > 0) !== (v01 > 0))
                    edges.push(interp(x1, y1, v11, x0, y1, v01));
                if ((v01 > 0) !== (v00 > 0))
                    edges.push(interp(x0, y1, v01, x0, y0, v00));
                if (edges.length === 2)
                    segments.push(edges);
                // Two branches in one cell: each goes around one of the corners above 0.
                if (edges.length === 4)
                    segments.push(...(v00 > 0 ? [[edges[3], edges[0]], [edges[1], edges[2]]] : [[edges[0], edges[1]], [edges[2], edges[3]]]));
            }
        }
        const { n: _n, useSmoothing = false, ...style } = opts;
        const real = segments.filter(([a, b]) => V.distance(a, b) > 1e-6); // a curve through a corner makes some without a length
        return joinSegments(new VMobject({ strokeColor: color, fillOpacity: 0, ...style, color }), real, useSmoothing);
    }
    plotLineGraph(xValues, yValues, opts = {}) {
        const color = opts.lineColor ?? "#FFFF00";
        const points = xValues.map((x, i) => this.coordsToPoint(x, yValues[i]));
        const line = new VMobject({ strokeColor: color, color });
        if (opts.smooth)
            line.setPointsSmoothly(points);
        else
            line.setPointsAsCorners(points);
        line.fillOpacity = 0;
        const group = new VGroup();
        group.add(line);
        if (opts.addVertexDots ?? true) {
            const dots = new VGroup();
            const style = opts.vertexDotStyle ?? {};
            for (const p of points) {
                dots.add(new Dot({ point: p, color: style.color ?? color, radius: style.radius ?? 0.06 }));
            }
            group.add(dots);
        }
        group.lineGraphPoints = points;
        return group;
    }
}
export class NumberPlane extends Axes {
    bgColor;
    bgStrokeWidth;
    bgStrokeOpacity;
    backgroundLines;
    /** The faded lines between the grid lines; empty unless `fadedLineRatio` is above 1. */
    fadedLines;
    fadedLineRatio;
    constructor(config = {}) {
        // Manim CE NumberPlane.__init__: x_range = (-frame_x_radius, frame_x_radius, 1),
        // y_range = (-frame_y_radius, frame_y_radius, 1), x_length/y_length = None
        // (=> one data unit is one world unit), and no axis tips.
        const withStep = (r) => (r.length === 2 ? [r[0], r[1], 1] : r);
        const xRange = withStep(config.xRange ?? [-FRAME_X_RADIUS, FRAME_X_RADIUS, 1]);
        const yRange = withStep(config.yRange ?? [-FRAME_Y_RADIUS, FRAME_Y_RADIUS, 1]);
        super({
            tips: false,
            ...config,
            axisConfig: { includeTicks: false, labelDirection: [...V.DR], lineToNumberBuff: 0.1, ...(config.axisConfig ?? {}) },
            yAxisConfig: { labelDirection: [...(config.axisConfig?.labelDirection ?? V.DR)], ...(config.yAxisConfig ?? {}) },
            xRange,
            yRange,
            xLength: config.xLength ?? xRange[1] - xRange[0],
            yLength: config.yLength ?? yRange[1] - yRange[0],
        });
        const bg = config.backgroundLineStyle ?? {};
        // manim's key is stroke_color; accept both spellings.
        this.bgColor = bg.strokeColor ?? bg.color ?? "#29ABCA";
        this.bgStrokeWidth = bg.strokeWidth ?? 2;
        this.bgStrokeOpacity = bg.strokeOpacity ?? 0.3;
        this._buildGrid();
        this.fadedLineRatio = Math.max(1, Math.floor(config.fadedLineRatio ?? 1));
        this.fadedLines = this._buildFadedLines(config.fadedLineStyle ?? {});
        // Behind the grid lines, as in CE. Added only when there are any, so a plain plane keeps its children.
        if (this.fadedLines.submobjects.length)
            this.submobjects = [this.fadedLines, ...this.submobjects];
    }
    /** CE `get_vector(coords)`: an arrow from the origin of the plane to `coords`, without a gap. It is not added to the plane. */
    getVector(coords, config = {}) {
        return new Arrow(this.coordsToPoint(0, 0), this.coordsToPoint(coords[0], coords[1] ?? 0), { ...config, buff: 0 });
    }
    /**
     * GL `get_lines_parallel_to_axis(axis1, axis2)`: a new set of lines along
     * `axis1`, one for each step of `axis2` but 0, and the lines between them
     * (none unless `fadedLineRatio` is above 1). They have the style of the grid
     * and are not added to the plane.
     */
    getLinesParallelToAxis(axis1, axis2) {
        const lines = new VGroup(), between = new VGroup();
        const range = [axis2.xMin, axis2.xMax, axis2.xStep], ratio = this.fadedLineRatio;
        const [start, end] = [axis1.axisLine.getStart(), axis1.axisLine.getEnd()], zero = axis2.numberToPoint(0);
        const first = ceTickRange(range)[0] ?? 0;
        for (const v of ceTickRange([range[0], range[1], range[2] / ratio])) {
            if (Math.abs(v) < 1e-8)
                continue;
            const by = V.sub(axis2.numberToPoint(v), zero);
            const line = this._faintLine(V.add(start, by), V.add(end, by));
            const inBetween = Math.round((v - first) * ratio / range[2]) % ratio !== 0;
            if (inBetween) {
                line.strokeWidth /= 2;
                line.strokeOpacity /= 2;
            }
            (inBetween ? between : lines).add(line);
        }
        return [lines, between];
    }
    /** CE `_get_lines_parallel_to_axis`: `ratio - 1` lines inside every grid step. */
    _buildFadedLines(style) {
        const group = new VGroup();
        const ratio = this.fadedLineRatio;
        if (ratio <= 1)
            return group;
        const color = style.strokeColor ?? style.color ?? this.bgColor;
        const strokeWidth = style.strokeWidth ?? this.bgStrokeWidth / 2;
        const strokeOpacity = style.strokeOpacity ?? this.bgStrokeOpacity / 2;
        const [x0, x1] = this.xRange, [y0, y1] = this.yRange;
        const between = (range) => {
            const step = range[2] / ratio;
            const first = ceTickRange(range)[0] ?? 0;
            return ceTickRange([range[0], range[1], step]).filter((v) => Math.round((v - first) / step) % ratio !== 0);
        };
        const add = (from, to) => {
            const line = new Line(from, to, { strokeColor: color, color, strokeWidth });
            line.strokeOpacity = strokeOpacity;
            group.add(line);
        };
        for (const y of between(this.yRange))
            add(this.coordsToPoint(x0, y), this.coordsToPoint(x1, y));
        for (const x of between(this.xRange))
            add(this.coordsToPoint(x, y0), this.coordsToPoint(x, y1));
        return group;
    }
    _buildGrid() {
        const grid = new VGroup();
        const yTop = this._yWorld(this.yRange[1]);
        const yBot = this._yWorld(this.yRange[0]);
        const xLeft = this.coordsToPoint(this.xRange[0], 0)[0];
        const xRight = this.coordsToPoint(this.xRange[1], 0)[0];
        // Vertical grid lines at each x step.
        // CE _get_lines_parallel_to_axis: lines are anchored at 0 (integers), not at x_min.
        for (const x of ceTickRange(this.xRange)) {
            const px = this.coordsToPoint(x, 0)[0];
            grid.add(this._faintLine([px, yBot, 0], [px, yTop, 0]));
        }
        // Horizontal grid lines at each y step.
        for (const y of ceTickRange(this.yRange)) {
            const py = this._yWorld(y);
            grid.add(this._faintLine([xLeft, py, 0], [xRight, py, 0]));
        }
        this.backgroundLines = grid;
        // Insert grid behind the axes.
        this.submobjects = [grid, ...this.submobjects];
    }
    _faintLine(start, end) {
        const line = new Line(start, end, {
            strokeColor: this.bgColor,
            color: this.bgColor,
            strokeWidth: this.bgStrokeWidth,
        });
        line.strokeOpacity = this.bgStrokeOpacity;
        return line;
    }
}
/** `start`, every `step` after it, and `stop`, also when the last step is shorter (#402). */
function samplesOf(start, stop, step) {
    const samples = [];
    const eps = 1e-6 * Math.abs(step || 1);
    // Added up, not `start + i * step`: a curve with a pole, such as 1/x, keeps the samples it had.
    for (let x = start; x <= stop + eps; x += step)
        samples.push(x);
    if (stop - samples[samples.length - 1] > eps)
        samples.push(stop);
    return samples;
}
/** A number as C's `%g` writes it, near enough: six digits, no zeros at the end. */
function short(x) {
    return String(Number(x.toPrecision(6)));
}
/** The fraction nearest to `x` with a denominator of at most `limit`. */
function fraction(x, limit) {
    let best = [Math.round(x), 1];
    for (let q = 2; q <= limit; q++) {
        const p = Math.round(x * q);
        if (Math.abs(x - p / q) < Math.abs(x - best[0] / best[1]) - 1e-12)
            best = [p, q];
    }
    return best;
}
/**
 * A polar coordinate grid: concentric circles at each radius step and radial
 * spokes at each azimuth step, plus optional azimuth labels. `c2p` interprets
 * (radius, azimuth) pairs.
 */
export class PolarPlane extends VGroup {
    size;
    radiusMax;
    radiusStep;
    azimuthUnits;
    azimuthStep;
    lineColor;
    faintColor;
    fontSize;
    circles;
    radialLines;
    azimuthLabels;
    azimuthOffset;
    azimuthDirection;
    azimuthCompactFraction;
    azimuthLabelBuff;
    radiusConfig;
    /** What `getCoordinateLabels()` built last: the radius labels and the azimuth labels. */
    coordinateLabels;
    constructor(config = {}) {
        super();
        this.radiusMax = config.radiusMax ?? config.radius_max ?? FRAME_Y_RADIUS;
        this.size = config.size ?? 2 * this.radiusMax;
        this.radiusStep = config.radiusStep ?? 1;
        if (!(this.radiusMax < Infinity && this.radiusStep > 0))
            throw new RangeError(`PolarPlane: radiusMax must be finite and radiusStep above 0, got ${this.radiusMax} and ${this.radiusStep}.`);
        const units = config.azimuthUnits !== undefined ? config.azimuthUnits : config.azimuth_units; // null: no units
        this.azimuthUnits = units === undefined ? "PI radians" : units;
        this.azimuthStep = config.azimuthStep ?? config.azimuth_step
            ?? (this.azimuthUnits === null ? 1 : { degrees: 36, gradians: 40 }[this.azimuthUnits] ?? 20);
        if (!(this.azimuthStep > 0 && this.azimuthStep < Infinity))
            throw new RangeError(`PolarPlane: azimuthStep must be a number above 0, got ${this.azimuthStep}.`);
        this.lineColor = (config.color ?? "#FFFFFF");
        this.faintColor = (config.faintColor ?? "#888888");
        this.fontSize = config.fontSize ?? 0.3;
        this.azimuthOffset = config.azimuthOffset ?? 0;
        this.azimuthDirection = config.azimuthDirection ?? "CCW";
        if (this.azimuthDirection !== "CW" && this.azimuthDirection !== "CCW")
            throw new RangeError(`PolarPlane: azimuthDirection must be "CW" or "CCW", got ${JSON.stringify(this.azimuthDirection)}`);
        this.azimuthCompactFraction = config.azimuthCompactFraction ?? true;
        this.azimuthLabelBuff = config.azimuthLabelBuff ?? null;
        this.radiusConfig = config.radiusConfig ?? {};
        // World units per radius unit.
        this._unit = this.radiusMax === 0 ? 1 : this.size / 2 / this.radiusMax;
        this._build(config.includeAzimuthLabels ?? true);
    }
    _unit;
    /**
     * (radius, azimuth) -> the point on the plane as it is now, also after it was
     * moved, scaled or turned, as in CE. Also `pr2pt`, `coordsToPoint` and `c2p`.
     */
    polarToPoint(radius, azimuth) {
        const now = this._axesNow();
        if (!now)
            return this._builtPoint(radius, azimuth);
        const [o, x, y] = now, c = radius * Math.cos(azimuth), s = radius * Math.sin(azimuth);
        return [0, 1, 2].map((i) => o[i] + c * x[i] + s * y[i]);
    }
    pr2pt(radius, azimuth) { return this.polarToPoint(radius, azimuth); }
    coordsToPoint(radius, azimuth) { return this.polarToPoint(radius, azimuth); }
    c2p(radius, azimuth) { return this.polarToPoint(radius, azimuth); }
    /**
     * A point -> its [radius, azimuth] on the plane as it is now, the azimuth from
     * -π to π. For a point that is not on the plane, those of the point nearest to
     * it. Also `pt2pr`.
     */
    pointToPolar(point) {
        const now = this._axesNow();
        if (!now)
            return [Math.hypot(point[0], point[1]) / this._unit, Math.atan2(point[1], point[0])];
        const [o, x, y] = now;
        const d = V.sub([point[0], point[1], point[2] ?? 0], o);
        const xx = V.dot(x, x), xy = V.dot(x, y), yy = V.dot(y, y), dx = V.dot(d, x), dy = V.dot(d, y);
        const det = xx * yy - xy * xy;
        if (det === 0)
            return [0, 0]; // scaled to nothing, or to a line
        const u = (dx * yy - dy * xy) / det, v = (dy * xx - dx * xy) / det;
        return [Math.hypot(u, v), Math.atan2(v, u)];
    }
    pt2pr(point) { return this.pointToPolar(point); }
    /** (radius, azimuth) -> the point on the plane as it was built: around the origin, at its first size. */
    _builtPoint(radius, azimuth) {
        const r = radius * this._unit;
        return [r * Math.cos(azimuth), r * Math.sin(azimuth), 0];
    }
    /**
     * The plane as it is now, read from its azimuth lines and circles: its origin,
     * and the way from there to radius 1 at azimuth 0 and at a quarter turn. Null
     * for a plane that is where it was built.
     */
    _axesNow() {
        const lines = (this.radialLines?.submobjects ?? []), n = lines.length;
        if (n === 0 || this.radiusMax === 0)
            return null;
        const o = lines[0].getStart();
        const way = (end, radius) => V.scale(V.sub(end, o), 1 / radius);
        let a = way(lines[0].getEnd(), this.radiusMax), b, from = this.azimuthOffset, angle = Math.PI / 2;
        const circles = this.circles.submobjects;
        const k = Math.round(this.azimuthStep / 4) || 1, turn = (2 * Math.PI * k) / this.azimuthStep;
        if (n > 2 && Math.abs(Math.sin(turn)) > 0.3) {
            b = way(lines[k].getEnd(), this.radiusMax);
            angle = turn;
        }
        else if (circles.length) {
            // One or two lines show one direction only; a circle starts at azimuth 0.
            const radius = circles.length * this.radiusStep, circle = circles[circles.length - 1];
            a = way(circle.pointFromProportion(0), radius);
            b = way(circle.pointFromProportion(0.25), radius);
            from = 0;
        }
        else {
            b = [-a[1], a[0], a[2]];
        }
        // From a and b, at the azimuths `from` and `from + angle`, to 0 and a quarter turn.
        const at = (azimuth) => {
            const onB = Math.sin(azimuth - from) / Math.sin(angle), onA = Math.cos(azimuth - from) - onB * Math.cos(angle);
            return V.add(V.scale(a, onA), V.scale(b, onB));
        };
        const x = at(0), y = at(Math.PI / 2), u = this._unit;
        const near = (p, q) => p.every((c, i) => Math.abs(c - q[i]) <= 1e-12 * u);
        return near(o, V.ORIGIN) && near(x, [u, 0, 0]) && near(y, [0, u, 0]) ? null : [o, x, y];
    }
    /**
     * An arrow from the origin of the plane to `[radius, azimuth]`, without a gap. It is not
     * added to the plane. Differs from CE: its `get_vector` takes x and y on a
     * `PolarPlane` too.
     */
    getVector(coords, config = {}) {
        return new Arrow(this.polarToPoint(0, 0), this.polarToPoint(coords[0], coords[1] ?? 0), { ...config, buff: 0 });
    }
    _build(includeLabels) {
        // Concentric circles.
        this.circles = new VGroup();
        for (let r = this.radiusStep; r <= this.radiusMax + 1e-9; r += this.radiusStep) {
            this.circles.add(new Circle({ radius: r * this._unit, color: this.faintColor, strokeColor: this.faintColor }));
        }
        this.add(this.circles);
        // Radial spokes.
        this.radialLines = new VGroup();
        const n = this.azimuthStep, count = Math.ceil(n - 1e-9);
        for (let i = 0; i < count; i++) {
            const theta = (2 * Math.PI * i) / n;
            this.radialLines.add(new Line(V.ORIGIN, this._builtPoint(this.radiusMax, theta + this.azimuthOffset), {
                color: this.faintColor,
                strokeColor: this.faintColor,
            }));
        }
        this.add(this.radialLines);
        // Azimuth labels.
        this.azimuthLabels = new VGroup();
        if (includeLabels) {
            for (let i = 0; i < count; i++) {
                const theta = (2 * Math.PI * i) / n;
                const p = this._builtPoint(this.radiusMax + 0.5, this._labelAngle(theta));
                const label = new Text(this._azimuthLabel(theta, n, i), {
                    fontSize: this.fontSize,
                    color: this.lineColor,
                    point: p,
                });
                if (this.azimuthLabelBuff !== null)
                    this._besideCircle(label, theta, this.azimuthLabelBuff);
                this.azimuthLabels.add(label);
            }
            this.add(this.azimuthLabels);
        }
    }
    /** Where on the circle the label for azimuth `theta` goes. */
    _labelAngle(theta) {
        return (this.azimuthDirection === "CW" ? -theta : theta) + this.azimuthOffset;
    }
    _besideCircle(label, theta, buff) {
        const at = this.polarToPoint(this.radiusMax, this._labelAngle(theta));
        const outward = V.normalize(V.sub(at, this.polarToPoint(0, 0)));
        // cos(π/2) is not quite 0, and the sign alone would choose a corner of the label.
        return label.nextTo(at, outward.map((c) => (Math.abs(c) < 1e-9 ? 0 : c)), buff);
    }
    /**
     * CE `get_coordinate_labels(r_values, a_values)`: a group of the radius labels
     * and the azimuth labels, not added to the plane. The defaults are every
     * radius step from 0, and every azimuth line; `aValues` are parts of a full
     * turn, 0 to 1. The azimuth labels are TeX, in the units of the plane. They
     * are upright and at the plane as it is now, also when it was moved, scaled or
     * turned, and keep their size.
     */
    getCoordinateLabels(rValues, aValues) {
        const line = new NumberLine({
            xRange: [-this.radiusMax, this.radiusMax, this.radiusStep], length: this.size, includeTicks: false,
            labelDirection: V.DL, lineToNumberBuff: 0.1, fontSize: 0.25, ...this.radiusConfig, includeNumbers: false, rotation: 0,
        });
        const n = this.azimuthStep;
        const radii = (rValues ?? line.getTickRange().filter((r) => r >= 0)).map((r) => line.getNumberMobject(r).shift(V.sub(this.polarToPoint(r, 0), line.numberToPoint(r))));
        const azimuths = (aValues ?? Array.from({ length: Math.ceil(n - 1e-9) }, (_, i) => i / n)).map((a) => {
            const label = this.azimuthUnits === "PI radians" || this.azimuthUnits === "TAU radians"
                ? this.getRadianLabel(a)
                : this._tex(this.azimuthUnits === "degrees" ? `${short(360 * a)}^{\\circ}` : this.azimuthUnits === "gradians" ? `${short(400 * a)}^{g}` : short(a), this.fontSize);
            return this._besideCircle(label, a * 2 * Math.PI, this.azimuthLabelBuff ?? 0.1);
        });
        return (this.coordinateLabels = new VGroup(new VGroup(...radii), new VGroup(...azimuths)));
    }
    /** CE `add_coordinates(r_values, a_values)`: add {@link getCoordinateLabels}, in place of the azimuth labels there are. */
    addCoordinates(rValues, aValues) {
        // The labels there are: the plain ones, or the group this method added.
        const old = this.submobjects.find((m) => m === this.azimuthLabels || m.submobjects.includes(this.azimuthLabels));
        if (old)
            this.remove(old);
        const labels = this.getCoordinateLabels(rValues, aValues);
        this.azimuthLabels = labels.submobjects[1];
        return this.add(labels);
    }
    /** CE `get_radian_label(number)`: `number` turns as a multiple of π, or of τ for a plane in `"TAU radians"`. */
    getRadianLabel(number, { fontSize = this.fontSize } = {}) {
        const tau = this.azimuthUnits === "TAU radians";
        if (!tau && this.azimuthUnits !== "PI radians")
            throw new Error(`PolarPlane.getRadianLabel: the plane is in ${this.azimuthUnits}, not in radians.`);
        const constant = tau ? "\\tau" : "\\pi";
        const [p, q] = fraction(tau ? number : 2 * number, 100);
        const times = p === 1 ? "" : p === -1 ? "-" : String(p);
        if (p === 0)
            return this._tex("0", fontSize);
        if (q === 1)
            return this._tex(times + constant, fontSize);
        return this._tex(this.azimuthCompactFraction ? `\\tfrac{${times}${constant}}{${q}}` : `\\tfrac{${p}}{${q}}${constant}`, fontSize);
    }
    /** TeX in which a digit is as tall as one of a `Text` of `fontSize`. (The `fontSize` of `MathTex` is the height of the whole formula.) */
    _tex(tex, fontSize) {
        const label = new MathTex(tex, "0", { color: this.lineColor });
        const digit = label.submobjects[1];
        label.scale((0.73 * fontSize) / digit.getHeight());
        label.remove(digit);
        return label;
    }
    /** The curve r = `rFn(azimuth)`. `thetaRange` is `[min, max, step]`, by default a full turn. */
    plotPolarGraph(rFn, { thetaRange = [0, 2 * Math.PI, 0.02], color = "#FFFF00" } = {}) {
        const [start, stop, step = (stop - start) / 200] = thetaRange;
        if (!(step > 0) || !Number.isFinite(stop - start))
            throw new RangeError(`plotPolarGraph: thetaRange must be [min, max, step > 0], got ${JSON.stringify(thetaRange)}`);
        const angles = Array.from({ length: Math.floor((stop - start) / step + 1e-6) + 1 }, (_, i) => start + i * step);
        if (stop - angles[angles.length - 1] > 1e-9)
            angles.push(stop); // so that a full turn closes
        const graph = new VMobject({ strokeColor: color, color, fillOpacity: 0 });
        graph.setPointsAsCorners(angles.map((a) => this.polarToPoint(rFn(a), a)).filter((p) => Number.isFinite(p[0] + p[1])));
        graph.underlyingFunction = rFn;
        return graph;
    }
    /** The area between the origin and a graph of {@link plotPolarGraph} (or a function r(azimuth)) for the azimuths of `thetaRange`, by default a full turn. */
    getArea(graph, { thetaRange = [0, 2 * Math.PI], color = "#58C4DD", opacity = 0.75 } = {}) {
        const [start, stop] = thetaRange;
        const n = Math.max(60, Math.ceil(Math.abs(stop - start) / 0.02));
        const edge = Array.from({ length: n + 1 }, (_, i) => this.inputToGraphPoint(start + ((stop - start) * i) / n, graph));
        return new Polygon([this.polarToPoint(0, 0), ...edge], { color, fillColor: color, strokeWidth: 0, fillOpacity: opacity });
    }
    /** The point at azimuth `theta` of a graph of {@link plotPolarGraph}, or of a function r(azimuth). */
    inputToGraphPoint(theta, graph) {
        const r = typeof graph === "function" ? graph : graph?.underlyingFunction;
        if (typeof r !== "function")
            throw new Error("graph has no underlyingFunction");
        return this.polarToPoint(r(theta), theta);
    }
    i2gp(theta, graph) { return this.inputToGraphPoint(theta, graph); }
    _azimuthLabel(theta, n, i) {
        if (this.azimuthUnits === "degrees")
            return `${Math.round((theta * 180) / Math.PI)}`;
        if (this.azimuthUnits === "gradians")
            return `${Math.round((theta * 200) / Math.PI)}`;
        if (this.azimuthUnits === null)
            return short(i / n);
        if (this.azimuthUnits === "TAU radians")
            return `${(i / n).toFixed(2)}`;
        // PI radians (default).
        return `${(theta / Math.PI).toFixed(2)}π`;
    }
}
/**
 * A NumberPlane whose points are complex numbers. `numberToPoint` maps a
 * complex value to a world point; `pointToNumber` recovers it.
 */
export class ComplexPlane extends NumberPlane {
    constructor(config = {}) {
        super(config);
    }
    _reIm(z) {
        if (Array.isArray(z))
            return [z[0], z[1]];
        return [z.re, z.im];
    }
    numberToPoint(z) {
        const [re, im] = this._reIm(z);
        return this.coordsToPoint(re, im);
    }
    n2p(z) { return this.numberToPoint(z); }
    pointToNumber(point) {
        const [re, im] = this.pointToCoords(point);
        return { re, im };
    }
    p2n(point) { return this.pointToNumber(point); }
    /**
     * Manim CE `ComplexPlane.add_coordinates(*numbers)`: each argument is a real
     * number (labelled on the real axis) or a complex value (`{re, im}` or
     * `[re, im]`; labelled on the imaginary axis as `<im>i` when |im| > |re|,
     * else by its real part). With no arguments: the real axis's tick range,
     * then the imaginary axis's non-zero ticks. Labels are collected in
     * `coordinateLabels`; calling it again replaces them.
     */
    addCoordinates(...numbers) {
        const { group, xs, ys } = this._buildCoordinateLabels(numbers);
        if (this.xAxis.numbers)
            this.xAxis.remove(this.xAxis.numbers);
        if (this.yAxis.numbers)
            this.yAxis.remove(this.yAxis.numbers);
        this.xAxis.numbers = xs;
        this.xAxis.add(xs);
        this.yAxis.numbers = ys;
        this.yAxis.add(ys);
        this.coordinateLabels = group;
        return this;
    }
    /**
     * CE `get_default_coordinate_values()`: the real axis's tick range, then the
     * imaginary axis's non-zero ticks as `{ re: 0, im }`.
     */
    getDefaultCoordinateValues() {
        return [
            ...this.xAxis.getTickRange(),
            ...this.yAxis.getTickRange().filter((y) => y !== 0).map((y) => ({ re: 0, im: y })),
        ];
    }
    /**
     * CE `get_coordinate_labels(*numbers)`: the labels `addCoordinates` would
     * add, in argument order, without adding them or touching the plane.
     */
    getCoordinateLabels(...numbers) {
        return this._buildCoordinateLabels(numbers).group;
    }
    _buildCoordinateLabels(numbers) {
        const values = numbers.length ? numbers : this.getDefaultCoordinateValues();
        const group = new VGroup();
        const order = [];
        for (const n of values) {
            const [re, im] = typeof n === "number" ? [n, 0] : this._reIm(n);
            if (Math.abs(im) > Math.abs(re)) {
                order.push(["y", im]);
            }
            else {
                order.push(["x", re]);
            }
        }
        const xs = new VGroup();
        const ys = new VGroup();
        for (const [axis, v] of order) {
            const t = axis === "x" ? this.xAxis._numberLabel(v) : this.yAxis._numberLabel(v, { unit: "i" });
            (axis === "x" ? xs : ys).add(t);
            group.add(t);
        }
        return { group, xs, ys };
    }
}
/** A NumberLine over [0, 1] with 0.1 ticks — manim's UnitInterval preset. */
export class UnitInterval extends NumberLine {
    constructor(config = {}) {
        super({ xRange: [0, 1, 0.1], length: 6, includeNumbers: true, ...config });
    }
}
//# sourceMappingURL=coordinate_systems.js.map