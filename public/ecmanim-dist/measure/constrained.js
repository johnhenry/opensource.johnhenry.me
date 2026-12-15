// Adapter for solvers that work in a top-left, Y-down container (Constrain-style),
// so they can be injected as a `PlacementSolver` (#209, epic #200).
//
// ecmanim places in camera space (centered, Y-up, min corner). A solver whose
// contract is "container origin top-left, x right, y down, Rect.x/y is the
// top-left corner" must not see those rectangles unconverted. `adaptTopLeftSolver`
// converts the problem with `toTopLeftYDown` before the call and the proposal
// back with `fromTopLeftYDown` after it, using the problem's visible frame as the
// container. Nothing here imports a solver: the caller passes a plain function.
//
// Optional `rules` (gap, pins, anchors) are authored in CAMERA space and converted
// too, so the same fixture reads the same whichever solver receives it. A pin is
// the min corner the item must have; an anchor is the point a label wants to stay
// near. Whether a solver honours a rule is the solver's business: a rule it does
// not know is simply passed along.
import { categoryOf, fromTopLeftYDown, pointToTopLeftYDown, toTopLeftYDown } from "./geometry.js";
/** Wrap a top-left, Y-down solver as a `PlacementSolver`. */
export function adaptTopLeftSolver(solve, opts = {}) {
    const rulesFor = (p) => typeof opts.rules === "function" ? opts.rules(p) : (opts.rules ?? {});
    const solver = (problem) => {
        const f = problem.frame;
        const r = rulesFor(problem);
        const { gap, pins, anchors, ...rest } = r;
        const byId = new Map(problem.items.map((i) => [i.id, i]));
        // A rule for an object that is not in the problem is a mistake in the rules, not something to guess around.
        const unknown = [...Object.keys(pins ?? {}), ...Object.keys(anchors ?? {})].filter((id) => !byId.has(id));
        if (unknown.length) {
            return {
                ok: false, reason: "unknown-target", category: categoryOf("unknown-target"), detail: { ids: [...new Set(unknown)] },
                message: `rules name ${[...new Set(unknown)].join(", ")}, which ${unknown.length === 1 ? "is" : "are"} not in the placement problem`,
            };
        }
        const tlPins = {};
        for (const [id, p] of Object.entries(pins ?? {})) {
            const it = byId.get(id);
            // A pin is a min corner in camera space; its top-left needs the item's height.
            const h = it.rect.height;
            tlPins[id] = pointToTopLeftYDown({ x: p.x, y: p.y + h }, f);
        }
        const tlAnchors = {};
        for (const [id, p] of Object.entries(anchors ?? {}))
            tlAnchors[id] = pointToTopLeftYDown(p, f);
        const tl = {
            version: 1,
            container: { width: f.width, height: f.height },
            safe: problem.safe ? toTopLeftYDown(problem.safe, f) : null,
            items: problem.items.map((i) => ({ id: i.id, name: i.name, rect: toTopLeftYDown(i.rect, f), movable: i.movable })),
            rules: { ...rest, ...(gap !== undefined ? { gap } : {}), pins: tlPins, anchors: tlAnchors },
        };
        const out = solve(tl);
        if (!out || out.ok !== true)
            return out;
        return { ok: true, placements: out.placements.map((p) => ({ id: p.id, rect: fromTopLeftYDown(p.rect, f) })) };
    };
    const identity = (s) => {
        const f = s.fingerprint;
        return typeof f === "function" ? f() : typeof f === "string" ? f : `fn:${Function.prototype.toString.call(s)}`;
    };
    solver.fingerprint = () => JSON.stringify({
        adapter: "top-left", id: opts.fingerprint ?? "top-left-adapter", solver: identity(solve),
        rules: opts.rules === undefined ? null : typeof opts.rules === "function" ? `fn:${Function.prototype.toString.call(opts.rules)}` : opts.rules,
    });
    return solver;
}
//# sourceMappingURL=constrained.js.map