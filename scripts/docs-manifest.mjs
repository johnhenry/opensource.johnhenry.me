// Site-owned manifest for the tag-pinned doc sync (scripts/port-docs.mjs).
//
// The library repos are the source of truth for their reference pages; this
// file is the site's say over what is imported: which pages, what they are
// called, where they sort, which pages stay hand-authored, and which release
// tag each section tracks. Page prose is never edited here or on the site —
// fix the source repo and move the tag.
//
// Per section:
//   repo       GitHub "owner/name"; fetched with a shallow clone of `tag`
//   tag        the release tag to import (bump it after a release, then run
//              `npm run port:docs`; CI runs `npm run port:docs -- --check`)
//   pages      imported pages: `from` (path in the repo), `slug` (path under
//              the section on the site), `title`, `order` (sidebar), and an
//              optional `description`. `pending: true` lists a page that is
//              planned but not generated yet: it is skipped by the sync.
//              `live: true` marks a pending page whose hand-mirrored
//              predecessor already exists at that slug, so links to it point at
//              the site; without it they point at the repo at the tag until the
//              page is enabled.
//   siteOwned  slugs of pages that exist only on this site; the sync never
//              touches them (only these may use <Install> and components)
//   strict     when true, `--check` also fails on any page in the section that is
//              neither generated nor siteOwned (all three sections are strict)


export const SYNCED = [
  {
    section: 'window-algebra',
    repo: 'johnhenry/window-algebra',
    tag: 'v0.4.0',
    strict: true,
    siteOwned: [
      'index', 'getting-started', 'layout-algebra', 'state-commands-events', 'layouts-and-drag-and-drop', 'policy', 'compile-and-the-browser', 'examples', 'limitations', 'adding-a-layout', 'palette', 'theming', 'window-chrome', 'rtl', 'touch', 'sync',
    ],
    pages: [
      { from: "docs/api/README.md", slug: "api/index", title: "API reference", order: 100, description: "Every public export of @johnhenry/window-algebra, organised by area: the pages, the entry points, and the conventions used throughout." },
      { from: "docs/api/algebra.md", slug: "api/algebra", title: "Layout algebra", order: 105, description: "The eleven primitives and every option each accepts, the type guards, validate, fromJSON, and every tree transform." },
      { from: "docs/api/bindings.md", slug: "api/bindings", title: "Framework bindings", order: 112, description: "createReactBindings (useWindowManager, useWindowState, WindowManagerStage) and the <wa-stage> custom element." },
      { from: "docs/api/browser.md", slug: "api/browser", title: "Browser adapters", order: 111, description: "createDomRenderer, attachInput and its markup contract, surfaces, schedulers, and attachPopouts." },
      { from: "docs/api/commands.md", slug: "api/commands", title: "Commands", order: 102, description: "update, reduce, replay, COMMANDS and extensions, and all 70 built-in commands: payloads, events, effects and rejections." },
      { from: "docs/api/compile.md", slug: "api/compile", title: "compile and CSS", order: 108, description: "compile, the render-tree shape, element keys, every attribute and CSS mapping, toHTML, and BASE_CSS with its custom properties." },
      { from: "docs/api/drops.md", slug: "api/drops", title: "Drag and drop", order: 107, description: "Drop semantics per layout, DROPS and drop interpreters, the drag-mode helpers, and the pure pointer helpers." },
      { from: "docs/api/errors.md", slug: "api/errors", title: "Errors", order: 114, description: "What is rejected as an event and what throws, with every rejection reason in one table." },
      { from: "docs/api/events.md", slug: "api/events", title: "Events and effects", order: 103, description: "All 50 event types, their fields and the commands that emit them, and the two effect types." },
      { from: "docs/api/extensions.md", slug: "api/extensions", title: "Extension data", order: 112.5, description: "The extension-data slot (state.extensions), extension/set and extension/remove, window/set-data, registration with validate and migrate, and the joint proposal for policies." },
      { from: "docs/api/geometry.md", slug: "api/geometry", title: "Geometry and interaction", order: 109, description: "The geometry namespace, size hints, positionPopup, move/resize/ratio gesture math, snap zones and magnetism." },
      { from: "docs/api/layouts.md", slug: "api/layouts", title: "Layouts and modifiers", order: 106, description: "derive, LAYOUTS and every layout spec, the derived-layout functions, the BSP and docking-tree helpers, split sizing, and layout modifiers." },
      { from: "docs/api/manager.md", slug: "api/manager", title: "The manager", order: 110, description: "createWindowManager: options, every method and getter, gestures, the command log, load/serialize, multiple renderers." },
      { from: "docs/api/palette.md", slug: "api/palette", title: "Command palette", order: 111.5, description: "createPalette, the pure command catalog and fuzzy matching, the <wa-palette> element and the attachStage palette option." },
      { from: "docs/api/queries.md", slug: "api/queries", title: "Queries", order: 104, description: "Every read-only query (isVisible, focusable, paintOrder, modalTarget, …), the rule helpers, and presentationContext." },
      { from: "docs/api/state.md", slug: "api/state", title: "State", order: 101, description: "The state shape, createState and the record constructors, LAYERS, ROLES, STATUSES, and every config key with its default." },
      { from: "docs/api/sync.md", slug: "api/sync", title: "Cross-tab sync", order: 111.6, description: "attachSync: BroadcastChannel state snapshots, the Lamport-clock last-writer-wins policy, undo/redo and pop-out behaviour." },
      { from: "docs/api/theming.md", slug: "api/theming", title: "Theming", order: 108.5, description: "The --wa-* custom properties, their light, dark and prefers-contrast defaults, THEME_TOKENS and THEME_CSS." },
      { from: "docs/api/types.md", slug: "api/types", title: "TypeScript types", order: 113.5, description: "The shipped .d.mts declarations: the Command and Event unions, State, WindowManager, custom commands and how the types are tested." },
      { from: "docs/api/versioning.md", slug: "api/versioning", title: "Versioning and migration", order: 113, description: "STATE_VERSION, migrate, MIGRATIONS, what each migration step does, and how to add one." },
      { from: "docs/migration/0.2.0.md", slug: "migrating-to-0-2-0", title: "Migrating to 0.2.0", order: 1.5, description: "The breaking change in @johnhenry/window-algebra 0.2.0 (move and resize take object patches), plus results, transactions, rules, observation, policies, edit sessions and explain." },
      { from: "docs/migration/0.3.0.md", slug: "migrating-to-0-3-0", title: "Migrating to 0.3.0", order: 1.6, description: "What is new in @johnhenry/window-algebra 0.3.0 (the extension-data slot, window/set-data, the joint policy proposal), STATE_VERSION 4 and older builds, and code that may notice." },
      { from: "docs/PRD.md", slug: "design", title: "Design document", order: 10, description: "The PRD: the problem, goals and non-goals, the architecture, the layout algebra, split sizing, multiple outputs, and open questions." },
      { from: "docs/migration/0.4.0.md", slug: "migrating-to-0-4-0", title: "Migrating to 0.4.0", order: 1.7 },
    ],
  },
  {
    section: 'constrain',
    repo: 'johnhenry/constrain',
    tag: 'v0.3.0',
    strict: true,
    siteOwned: ['index', 'getting-started', 'geometry'],
    pages: [
      { from: "docs/README.md", slug: "learn", title: "Learn Constrain", order: 1 },
      { from: "docs/migration/0.2.0.md", slug: "migrating-to-0-2-0", title: "Migrating from 0.1.0 to 0.2.0", order: 1.5 },
      { from: "docs/shared-contract.md", slug: "shared-contract", title: "The shared geometry and result contract", order: 2 },
      { from: "docs/decision-guide.md", slug: "decision-guide", title: "When to use Constrain", order: 3 },
      { from: "docs/solvers.md", slug: "solvers", title: "Choosing a solver", order: 5 },
      { from: "docs/expressions.md", slug: "expressions", title: "Expressions", order: 5.5 },
      { from: "docs/model.md", slug: "model", title: "Property model API", order: 6 },
      { from: "docs/lifecycle.md", slug: "lifecycle", title: "Editing state", order: 6.5 },
      { from: "docs/typescript.md", slug: "typescript", title: "TypeScript guide", order: 7 },
      { from: "docs/recipes.md", slug: "recipes", title: "Optional recipes", order: 7.5 },
      { from: "docs/core.md", slug: "core", title: "Pure core", order: 8 },
      { from: "docs/recording.md", slug: "recording", title: "Record and replay edits", order: 8.5 },
      { from: "docs/commands.md", slug: "commands", title: "Command descriptions and presets", order: 9 },
      { from: "docs/sync.md", slug: "sync", title: "Synchronize a model between tabs and workers", order: 10 },
      { from: "docs/colors.md", slug: "colors", title: "Color relationships", order: 10.5 },
      { from: "docs/editor.md", slug: "editor", title: "Workspace", order: 10.6 },
      { from: "docs/ecmanim.md", slug: "ecmanim", title: "Measured 2D compositions (ecmanim adapter)", order: 11 },
      { from: "docs/window-algebra.md", slug: "window-algebra", title: "Linked floating windows (Window Algebra)", order: 12 },
      { from: "docs/runners.md", slug: "runners", title: "Worker runners", order: 12.5 },
      { from: "docs/specialized-solvers.md", slug: "specialized-solvers", title: "Specialized solvers", order: 12.6 },
      { from: "docs/solver-lab.md", slug: "solver-lab", title: "Solver lab", order: 12.7 },
      { from: "docs/benchmarks.md", slug: "benchmarks", title: "How much does an edit cost?", order: 13 },
      { from: "docs/compatibility.md", slug: "compatibility", title: "Compatibility between Constrain and Window Algebra", order: 14 },
      { from: "docs/packaging.md", slug: "packaging", title: "Installation and packaging", order: 15 },
      { from: "docs/site.md", slug: "site", title: "Demo site", order: 16 },
      { from: "docs/decisions/0001-shared-geometry-utilities.md", slug: "decisions/0001-shared-geometry-utilities", title: "0001. Shared numeric geometry utilities", order: 21 },
      { from: "docs/decisions/0002-shared-history.md", slug: "decisions/0002-shared-history", title: "0002. Shared history implementation", order: 22 },
      { from: "docs/decisions/0003-time-dependent-parameters.md", slug: "decisions/0003-time-dependent-parameters", title: "0003. Time-dependent parameters: public API or not?", order: 23 },
      { from: "docs/decisions/0004-incremental-solving-for-linked-gestures.md", slug: "decisions/0004-incremental-solving-for-linked-gestures", title: "0004. Incremental solving for linked gestures", order: 24 },
    ],
  },
  {
    section: 'ecmanim',
    repo: 'johnhenry/ecmanim',
    tag: '@johnhenry/ecmanim@0.18.0',
    // The landing page carries the live demo and logo patches; it stays here.
    strict: true,
    siteOwned: ['index'],
    pages: [
      { from: "docs/README.md", slug: "guides/index", title: "Documentation index", order: 1 },
      { from: "docs/animation-presentation.md", slug: "guides/animation-presentation", title: "Auto-matching · presenter · diagram-as-code", order: 10 },
      { from: "docs/architecture.md", slug: "guides/architecture", title: "Architecture", order: 20 },
      { from: "docs/authoring-studio.md", slug: "guides/authoring-studio", title: "Authoring layer & Studio", order: 30 },
      { from: "docs/camera-motion.md", slug: "guides/camera-motion", title: "Camera motion: shake, handheld, impact, zoom pulse, follow", order: 40 },
      { from: "docs/captions-audio.md", slug: "guides/captions-audio", title: "Captions & audio-reactive", order: 50 },
      { from: "docs/cli.md", slug: "guides/cli", title: "CLI reference", order: 60 },
      { from: "docs/encoders.md", slug: "guides/encoders", title: "JS encoders: APNG, frame-ZIP, ffmpeg-free GIF", order: 70 },
      { from: "docs/external-tools.md", slug: "guides/external-tools", title: "External tools & optional capabilities", order: 80 },
      { from: "docs/flex-group.md", slug: "guides/flex-group", title: "FlexGroup — opt-in Yoga-backed Flexbox layout", order: 90 },
      { from: "docs/geometry-figures.md", slug: "guides/geometry-figures", title: "Geometry figures (GeometryFigure)", order: 100 },
      { from: "docs/interchange.md", slug: "guides/interchange", title: "Interchange & fidelity (OTIO · Lottie · watermark · real-TeX)", order: 110 },
      { from: "docs/measurement.md", slug: "guides/measurement", title: "Measurement, bounds, spaces, safe areas and frame inspection", order: 120 },
      { from: "docs/measurement-comparison.md", slug: "guides/measurement-comparison", title: "Native versus constrained placement", order: 130 },
      { from: "docs/placement.md", slug: "guides/placement", title: "Placement, text reflow and motion checks", order: 140 },
      { from: "docs/metadata.md", slug: "guides/metadata", title: "Video metadata (schema.org · IIIF · provenance)", order: 150 },
      { from: "docs/particles.md", slug: "guides/particles", title: "Particles and particle presets", order: 160 },
      { from: "docs/physics.md", slug: "guides/physics", title: "Physics", order: 170 },
      { from: "docs/plugins.md", slug: "guides/plugins", title: "Plugins", order: 180 },
      { from: "docs/primitives.md", slug: "guides/primitives", title: "Primitives (expressions · timeline · vector numbers · presets · stills)", order: 190 },
      { from: "docs/renderers.md", slug: "guides/renderers", title: "Renderers", order: 200 },
      { from: "docs/skeletal.md", slug: "guides/skeletal", title: "Skeletal animation (@johnhenry/ecmanim/skeletal)", order: 210 },
      { from: "docs/studio-overlays.md", slug: "guides/studio-overlays", title: "Studio overlays: onion skin and motion paths (@johnhenry/ecmanim/studio)", order: 220 },
      { from: "docs/subtitles.md", slug: "guides/subtitles", title: "ASS/SSA subtitles", order: 230 },
      { from: "docs/timeline.md", slug: "guides/timeline", title: "Timeline: seek, markers, keyframe tracks and media layers", order: 240 },
      { from: "docs/video.md", slug: "guides/video", title: "VideoMobject — external-video ingestion", order: 250 },
      { from: "docs/voiceover.md", slug: "guides/voiceover", title: "Voiceover / TTS-synced narration", order: 260 },
    ],
  },
];
