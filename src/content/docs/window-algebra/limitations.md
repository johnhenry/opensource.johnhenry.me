---
title: "Limitations and traps"
description: "What window-algebra does not do, traps first: saved-state gaps, collapsed stages, frozen hidden tabs, extension handlers, modifiers and custom layouts, surfaces, pop-outs, sync, touch, RTL and progressive browser features."
sidebar:
  order: 8
---

Traps first: behaviour that is deliberate and documented in the reference, but that you
will not guess from the API surface and that fails quietly. The broader limitations,
which follow from the design (a pure core with no pixels) and from uneven browser
support, come after.

## Traps

### State and commands

- **A version-1 saved state can lack `config.snap` and `config.urgency`.** Both keys
  entered the state without a version bump, and the `1 → 2` migration does not touch
  `config`, so a state saved before they existed loads without them. The library
  tolerates this, but your own code reading `state.config.snap.magnet` directly will
  throw. Read `{ ...DEFAULT_CONFIG.snap, ...state.config.snap }`, or dispatch
  `config/set { snap: { ...DEFAULT_CONFIG.snap } }` after loading. A bare
  `config/set { snap: {} }` stores an empty object, because `config/set` only merges
  into an **existing** plain object. See
  [Versioning](/window-algebra/api/versioning/).
- **Your extension handlers are not guarded.** Built-in commands reject bad input with a
  `command/rejected` event and never throw; `update` does not catch exceptions from your
  handlers. Keep them pure and total. An extension with the same `type` as a built-in
  **overrides** it, and `COMMANDS` still lists only the built-ins. To change what
  `window/drop` means for a layout, register a drop interpreter instead of overriding
  the command.
- **Gestures only coalesce consecutive commands.** Commands sharing a `gesture` token
  form one undo step and one log entry only while they arrive back to back; any other
  command in between splits the gesture.
- **`window/create` focuses the new window** unless you pass `focus: false`, or a rule
  sends it to a workspace other than the active one. A rule can also send it to a
  workspace that does not exist, which rejects the create as `unknown-workspace`.
- **Rejections leave history and the log untouched.** Only commands that change state
  are recorded, so a rejected or no-op command cannot be undone or replayed.

### Layouts and modifiers

- **An unknown modifier type is silently ignored** by `derive`; `layout/set` only checks
  that every entry is an object with a string `type`.
- **A custom modifier that changes screen axes does not remap drop zones.**
  `applyModifiersToOps` only knows the built-in modifiers.
- **Custom layout types are not resizable by `layout/resize-split`**, and they get the
  default reading-order drop interpreter unless you register one. To render splitters,
  put `resize: { path, weights }` on a row or column yourself and persist the weights.
- **A stateful custom layout needs a branch everywhere BSP has one.** `swapWindows`,
  `neighbourOrder` and `moveRelative` special-case stateful layouts; without a branch,
  swaps emit their events but nothing visibly moves. See
  [Adding a new layout](/window-algebra/adding-a-layout/).

### In the browser

- **The stage needs a size.** Tiled geometry is CSS's decision, so an unsized root
  lays out into nothing. The React stage host in particular collapses to 0 px without a
  height.
- **A hidden tab looks frozen.** `createFrameScheduler` commits on
  `requestAnimationFrame`, which a background tab never runs.
- **Browsers cache ES modules aggressively.** When you are checking a change, hard-reload
  with the cache disabled or you will be looking at the old module.
- **Keyboard focus and WM focus are two things kept in sync.** `attachInput` needs
  `subscribe` (or `wm`) to move DOM focus after a command-driven focus, and it never
  takes focus from a text field, select or `contenteditable` outside the stage.
- **A modal-blocked window is not itself `inert`, only its contents.** It stays
  hit-testable so a click on it redirects focus to the modal instead of falling through
  to the window underneath. Don't "fix" this by making the view inert.
- **Paint order is not `state.stack` order.** Tiled windows paint above the
  `background` layer and beneath everything else. Use `paintOrder`, never raw stacking
  order, for anything visual.
- **With several outputs, act on the stage's own workspace**
  (`outputActiveWorkspace(state, output)`), not `state.activeWorkspace`, which is the
  focused output's.

## Limitations

- **Several browser features are progressive, and the fallbacks differ.** CSS anchor
  positioning covers `flip` and an opposite-side `gravity`, but it has no equivalent for
  `slide`/`resize`, which work only under the JS fallback (`anchorFallback: true`,
  automatic where `CSS.supports("anchor-name: …")` is false). Without
  `Element.prototype.moveBefore`, a view moving between containers is re-inserted, and
  an iframe inside it reloads. Without View Transitions, `animate` is a no-op (by
  design, as it is under `prefers-reduced-motion`).
- **Pop-outs depend on the popup window.** `window.open` is subject to pop-up blockers:
  call `popOut` from a user gesture. A blocked popup is reported as a `popup-blocked`
  rejection, not an exception. Most browsers reload an iframe adopted into another
  document, so iframe state resets on the way out. A pop-in that doesn't go through
  `attachPopouts` (`window/restore`, undo) remounts the surface fresh instead of
  carrying the DOM back. A popped-out window is never the WM's focused window (focus is
  only given to windows on the stage), so focusing its popup clears the WM focus.
  Undoing a pop-out closes the popup; redoing it (or loading a saved state with a
  popped-out window) cannot reopen one without a user gesture, so `attachPopouts` pops
  the window back in instead of leaving it invisible.
- **The pure core has no pixels.** Tiled sizes are CSS's decision, so
  `config.drag.tooSmall: "reject"` is only enforced when a `geometry` estimate is
  supplied (the input adapter measures its ghost), size increments are advisory for
  tiled windows, and grid tracks are not resizable. `derive` and the renderer only see
  the layout; content that changes size without a commit needs `renderer.reposition()`
  for JS-positioned anchors, whose `ResizeObserver` watches only the stage root.
- **Some surfaces and observers are lazy.** A `lazySurface` builds on first mount and is
  never re-asked while its view stays rendered, so swapping a registry entry does not
  replace a mounted surface. `canvasSurface` repaints on resize only where
  `ResizeObserver` exists (it paints once otherwise). `<wa-stage>` creates a fresh
  manager on each connect or `configure()` unless you pass your own `wm`.
- **The pure `update` cannot know your custom layouts.** `layout/set` accepts any string
  `type`; `derive` falls back to `columns` for a type with no interpreter instead of
  throwing, and only the manager rejects it up front (`unknown-layout`). Stickiness is
  inherited by dialogs and popovers, and a workspace switch can still bring two
  fullscreen windows into view (a sticky one and one on the new workspace); only one is
  presented.
- **Keyboard accessibility is opt-in and partial.** Tabs and splitters work from the
  keyboard always; moving and resizing a floating window (Alt+Shift+Arrow,
  Ctrl+Alt+Shift+Arrow) needs `attachInput({ keyboard })`. Tabs use manual activation
  (arrows move focus, Enter/Space activates). Moves are not announced, and
  `workspace/rename` leaves `config.rules` that name the old id untouched.
- **Right-to-left mirrors the horizontal axis of the whole stage, not its content.** Window content inherits `dir="rtl"` from the stage root (set `dir="ltr"` on content that must not flip). A floating window's `placement.x` is measured from the right edge under `rtl`, so a saved placement does not carry across a direction change. The page's `dir` is followed through an explicit `dir` attribute (or computed `direction: rtl`); a page with none leaves `config.direction` alone.
- **The command palette lists commands, not targets.** It asks for the common payload fields only (`window/create` takes an id and a title, `layout/set` a layout type without options; JSON fields cover the rest), and `window/pop-out` opens a real browser window only when you give it your `attachPopouts` handle. Its default shortcut can be reserved by a browser (Firefox's private window), so it is configurable.
- **Browser coverage is real but not exhaustive.** Touch is driven with real multi-touch only in Chromium (Playwright has no multi-touch in Firefox or WebKit, where the same pointer streams are dispatched as synthetic `PointerEvent`s), and the end-to-end tests run on the demo pages, not on every combination of options.
- **The built-in chrome is one look with tokens, not a design system.** Its buttons use text glyphs (replaceable with `icons`), a scrolling body is made focusable when it resizes or commits, not when its content grows inside a fixed size, a window in a tab strip has no title bar of its own, and a hand-built title bar (`data-wm-handle`) stays fully supported next to it. In Safari, Tab skips buttons unless the user enables it, so the chrome buttons follow the browser's own rule. See [Window chrome](/window-algebra/window-chrome/).
- **A strict `style-src` blocks two inline sheets.** Setting `BASE_CSS` as a `<style>`'s text and the palette's injected `<style>` are inline styles; write `BASE_CSS` and `PALETTE_CSS` to a `.css` file and pass `injectStyles: false` to `createPalette`. See [Theming](/window-algebra/theming/#under-a-strict-content-security-policy).
- **Cross-tab sync is same-origin and last-writer-wins.** `attachSync` shares whole logical states over a `BroadcastChannel`; it is not collaboration between users, it does not merge concurrent edits (the loser's change is dropped), it syncs no surfaces or DOM, and pop-outs stay in the tab that opened them (peers see the window minimized). Two tabs that never changed anything share nothing, so seed them identically.
- **Touch gestures are opt-in and trade scrolling for recognition.** Pinch needs `touch-action: none` on floating windows (their content cannot be panned by touch) and the two-finger workspace swipe needs `pan-y` on the stage (nothing inside scrolls horizontally by touch). Pinch and the workspace swipe are touch-only, a pen being one pointer. Moving or docking a tiled window by touch still needs a still long press, so it does not compete with scrolling.
- **A canvas is the app's, not the library's.** `coordinates` and `config.bounds: "none"` make floating windows work on a world the page pans and zooms, but the pan and zoom gestures, the viewport and any culling of off-screen windows are the application's. The hook supports translation and a uniform scale only (no rotation or skew). On an unbounded stage, `window/maximize`, a centred dialog, notifications and the drag overlay that shields iframes during a tiled drag still use the root element's own box, and anchored popups flip or slide against that box under the JS fallback. Without `coordinates`, a scaled stage gets screen-pixel math: a dragged window outruns or lags the cursor. See [Zoomed and unbounded stages](/window-algebra/api/browser/#zoomed-and-unbounded-stages-a-canvas).
- **Undo restores whole states.** History holds snapshots, not inverse commands, so an ignored (focus or stacking) change is undone together with the recorded step before it, and one made after an undo is discarded by the next undo or redo; undo cannot take back a move while keeping a later focus. See [Keeping commands out of undo](/window-algebra/api/manager/#keeping-commands-out-of-undo).
- **The bindings commit once per animation frame.** `<wa-stage>` and
  `WindowManagerStage` coalesce commits with `createFrameScheduler()`, so a hidden tab
  (which never runs `requestAnimationFrame`) does not repaint until it is shown again.
  Pass `schedule: immediateScheduler` for synchronous commits.
- **The overlay draws; it does not decide.** `createOverlay` places guides, distances and previews you give it. It computes no snapping or alignment, supports translation and uniform scale only (no rotation or skew), and its decoration is never reachable by keyboard or assistive technology (only a `handle` is). Using `overlay.dragPreview` as `attachInput`'s `dragPreview` replaces the default drag ghost; `overlay.gesturePreview` follows the manager's gesture intent phases instead. A handle is inert under a modal, and a point handle's size is in screen pixels.
- **Geometry policies are for floating windows and numbers.** The [policy pipeline](/window-algebra/api/manager/#geometry-policies) covers `window/move`, `window/resize` and `window/detach`; tiled windows are never offered to it, a field that is `"center"` or a CSS length is closed to policies, companions are followed through their own hooks only when you opt in (`companionDepth`, at most 16 hops, a cycle that asks for different values is rejected; by default a chain a to b to c stops at b, and the last allowed hop's windows are not asked for companions of their own: `policies.depthLimitReached` says the limit was reached, it cannot say a chain was cut), and policies must be pure and cheap (they run on every `pointermove`; a gesture logs as its last command, so replay needs the same policies: `replay(wm.origin, wm.log, wm.extensions)`). Preferences are weighed as whole answers (an answer is accepted or suppressed as a group, heaviest first), not as arbitrary shapes, and there is no solver: unsatisfiable preferences are dropped and reported, incompatible requirements are rejected, and a companion pushed past a requirement by its own size limits rejects the whole edit rather than being repaired again. The edge magnet is a built-in preference (`magnet`, weight 1, listed last) that needs a manager (or `createGeometryPipeline`) on the dispatch path; an `attachInput` wired to a bare `update` no longer magnetizes. Gesture phases ride on the geometry commands; there is no lifecycle command for a host to subscribe to, only `subscribe` and its `command.intent`.
- **Edit sessions are one at a time, and they are not a pointer.** `wm.beginEdit` refuses a second session while one is open (`edit-in-progress`), is one history step whatever else is recorded while it is open (the log is rebuilt when it ends; if an unrelated change overwrote something the session moved, the whole stretch becomes one step, so those unrelated changes are not separately undoable), and is superseded, not merged, when anyone else edits its window's geometry (a pointer drag of the same window, a plain `wm.move`): nothing is put back then. It does not read the DOM, so Escape, a lost pointer capture and the pointer itself are the custom control's to wire to `cancel()` and `update()`. Deltas are physical and need numbers (a `"center"` placement can be edited by absolute patch only), the window's own size limits outrank an aspect ratio, a cancel leaves a companion that something else moved afterwards where it is (`unrestored` says which), and the adapter's keyboard resizing keeps its own one-command-per-press contract (with the same maths) rather than using a session. See [Edit sessions](/window-algebra/api/manager/#edit-sessions-beginedit).
- **Explanations are opt-in, and they say what the state, a dry run or the pipeline report shows, not why you did it.** They live in `@johnhenry/window-algebra/explain` and `createWindowManager({ explain })` installs them (without it `wm.inspect`, `explain` and `explainCommand` throw); a reason is data (`{ reason, effect, ...detail }`) and its English words come from `describeReason`, which you can replace per language. `wm.inspect`, `explain` and `explainCommand` produce reasons from facts (visibility, modal blocking, size limits and where each came from, rule status, the policies of the last edit) and a real dry run, never from event order; the manager remembers only the *last* geometry request per window (forgotten on undo, `load`, `reset` and close), a stale measurement is reported as stale rather than used, `snap-zones` and `edge-magnet` report configuration of the input adapter (not that it acted), and the context of a rejected command is background, never its cause. See [Inspect and explain](/window-algebra/api/queries/#inspect-and-explain).
- **A numeric rectangle is not always knowable.** `placement` is a request (it may be `"center"` or a CSS length), and `wm.rect` / `windowGeometry` return an explicit `{ ok: false, reason }` for tiled windows, CSS-positioned roles (dialogs, anchored popovers, notifications), CSS lengths such as `calc()` and `vw`, and windows that are not shown; only a measurement from the renderer answers those, and the pure core never reads the DOM. Coordinate-space conversions (`createCoordinateSpaces`) are translation plus uniform scale between stage, output, viewport and world; where a stage sits in the viewport or an output in the world is the application's to say, and rotation, skew and vertical writing modes are not modelled.
- **A window reference is an id, not a record.** `wm.ref(id)` follows the id through updates, closes, re-creation, undo and `load` (so it can name a different window than the one it was taken for), it is owned by one manager (another manager's is rejected as `foreign-reference`), and it is not a geometry or a Constrain expression reference. Serialized commands and the log hold plain ids.
- **Typed handler maps check what you annotate.** Custom commands are inferred only from a `createWindowManager<C>` type argument or from handlers whose `command` parameter is annotated; an unannotated handler gets `never`. Types cannot see commands registered at run time (a `Record<string, CommandHandler>` registry yields a manager that accepts built-ins only), and a handler's returned events and effects are checked only structurally.
- **Outcomes describe the command, not the pixels; transactions are synchronous.** `outcome: "adjusted"` and `edits` cover geometry commands (`move`, `resize`, `detach`) and what a custom handler reports; other commands are `applied`, `unchanged` or `rejected` only. `change` is opt-in because it snapshots the state. `transaction`/`simulate(fn)` take a synchronous callback (an async one throws), roll back manager edits only (not your own side effects), and a transaction made only of ignored commands is not an undo step. `move` and `edit` take pixels or `"center"`, not CSS lengths.
- **Disposal releases what the library owns, not what you handed it.** `wm.dispose()` closes observations and drops pending commits but does not destroy the renderers you passed (give them to `wm.own()`), a stage's `dispose()` never disposes the manager it was given, and a disposed manager only reads (commands are rejected `disposed`). A throwing `equals` or selector is reported to `onError` (or rethrown asynchronously) and never reaches the command that triggered it. The types need `esnext.disposable` in `lib`.
- **Observation is about records and selections, not causes.** `observeWindow` reports changes to a window's record, so a focus change is not one (select `focus.window` for that); scheduled delivery coalesces to the last value and drops a round trip, so it is not an event log (`log` and the `events` of a notification are). `clone` copies configuration and the immutable state, never renderers, schedulers, callbacks, subscriptions, the log or the undo history, and a `snapshot` of a state with a function layout spec loses that spec.
- **Rule policies are bounded.** A continuous rule can govern `draggable`, `constraints`, `anchor` and the structural fields `mode`, `workspace`, `layer`, `status` and `placement`; nothing else. A structural policy runs the same handler chain as the command (a host extension, the geometry pipeline), so a `placement` policy is clamped or refused like a user move; a policy that a handler refuses (missing workspace, a child, a failing requirement) is skipped, not forced, and one that a handler adjusts is reported `adjusted`. A hidden scratchpad window takes no structural policy (and cannot be made fullscreen). Only a user's own change on that window overrides a policy; what the system does (a workspace removed, another window taking the screen) leaves the lease and the rule retakes the field later. A field a create command set itself is the user's, whichever rules exist (`placement` key by key). A policy is skipped silently on later commands (`skipped` is reported only when the rules change). Two policies that fight over one screen (`fullscreen`) resolve like the commands do: the later wins and the other is left displaced. Rules match on selectors, not on arbitrary predicates.

## Non-goals

Replacing an operating-system window manager or compositor, and multi-user
collaborative synchronization (the deterministic command log makes it possible, but it
is not built; syncing one user's tabs is `attachSync`).
A runtime dependency is also a non-goal: the bindings take React as an argument rather
than importing it. See the [design document](/window-algebra/design/#non-goals-v0).
