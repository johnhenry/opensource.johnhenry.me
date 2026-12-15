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
//   strict     when true, `--check` also fails on any page in the section
//              that is neither generated nor siteOwned. Still false while the
//              sections hold hand-mirrored pages awaiting the full regeneration.

export const SYNCED = [
  {
    section: 'window-algebra',
    repo: 'johnhenry/window-algebra',
    tag: 'v0.3.1',
    strict: false,
    siteOwned: [
      'index', 'getting-started', 'layout-algebra', 'state-commands-events',
      'layouts-and-drag-and-drop', 'policy', 'compile-and-the-browser', 'examples',
      'limitations', 'adding-a-layout', 'palette', 'theming', 'window-chrome',
      'rtl', 'touch', 'sync',
    ],
    pages: [
      { from: "docs/api/README.md", slug: "api/index", title: "API reference", order: 100, description: "Every public export of @johnhenry/window-algebra, organised by area: the pages, the entry points, and the conventions used throughout.", pending: true, live: true },
      { from: "docs/api/algebra.md", slug: "api/algebra", title: "Layout algebra", order: 105, description: "The eleven primitives and every option each accepts, the type guards, validate, fromJSON, and every tree transform.", pending: true, live: true },
      { from: "docs/api/bindings.md", slug: "api/bindings", title: "Framework bindings", order: 112, description: "createReactBindings (useWindowManager, useWindowState, WindowManagerStage) and the <wa-stage> custom element.", pending: true, live: true },
      { from: "docs/api/browser.md", slug: "api/browser", title: "Browser adapters", order: 111, description: "createDomRenderer, attachInput and its markup contract, surfaces, schedulers, and attachPopouts.", pending: true, live: true },
      { from: "docs/api/commands.md", slug: "api/commands", title: "Commands", order: 102, description: "update, reduce, replay, COMMANDS and extensions, and all 58 built-in commands: payloads, events, effects and rejections.", pending: true, live: true },
      { from: "docs/api/compile.md", slug: "api/compile", title: "compile and CSS", order: 108, description: "compile, the render-tree shape, element keys, every attribute and CSS mapping, toHTML, and BASE_CSS with its custom properties.", pending: true, live: true },
      { from: "docs/api/drops.md", slug: "api/drops", title: "Drag and drop", order: 107, description: "Drop semantics per layout, DROPS and drop interpreters, the drag-mode helpers, and the pure pointer helpers.", pending: true, live: true },
      { from: "docs/api/errors.md", slug: "api/errors", title: "Errors", order: 114, description: "What is rejected as an event and what throws, with every rejection reason in one table.", pending: true, live: true },
      { from: "docs/api/events.md", slug: "api/events", title: "Events and effects", order: 103, description: "All 49 event types, their fields and the commands that emit them, and the two effect types.", pending: true, live: true },
      { from: "docs/api/extensions.md", slug: "api/extensions", title: "Extension data", order: 112.5, description: "The extension-data slot (state.extensions), extension/set and extension/remove, window/set-data, registration with validate and migrate, and the joint proposal for policies.", pending: true, live: true },
      { from: "docs/api/geometry.md", slug: "api/geometry", title: "Geometry and interaction", order: 109, description: "The geometry namespace, size hints, positionPopup, move/resize/ratio gesture math, snap zones and magnetism.", pending: true, live: true },
      { from: "docs/api/layouts.md", slug: "api/layouts", title: "Layouts and modifiers", order: 106, description: "derive, LAYOUTS and every layout spec, the derived-layout functions, the BSP and docking-tree helpers, split sizing, and layout modifiers.", pending: true, live: true },
      { from: "docs/api/manager.md", slug: "api/manager", title: "The manager", order: 110, description: "createWindowManager: options, every method and getter, gestures, the command log, load/serialize, multiple renderers.", pending: true, live: true },
      { from: "docs/api/palette.md", slug: "api/palette", title: "Command palette", order: 111.5, description: "createPalette, the pure command catalog and fuzzy matching, the <wa-palette> element and the attachStage palette option.", pending: true, live: true },
      { from: "docs/api/queries.md", slug: "api/queries", title: "Queries", order: 104, description: "Every read-only query (isVisible, focusable, paintOrder, modalTarget, …), the rule helpers, and presentationContext.", pending: true, live: true },
      { from: "docs/api/state.md", slug: "api/state", title: "State", order: 101, description: "The state shape, createState and the record constructors, LAYERS, ROLES, STATUSES, and every config key with its default.", pending: true, live: true },
      { from: "docs/api/sync.md", slug: "api/sync", title: "Cross-tab sync", order: 111.6, description: "attachSync: BroadcastChannel state snapshots, the Lamport-clock last-writer-wins policy, undo/redo and pop-out behaviour.", pending: true, live: true },
      { from: "docs/api/theming.md", slug: "api/theming", title: "Theming", order: 108.5, description: "The --wa-* custom properties, their light, dark and prefers-contrast defaults, THEME_TOKENS and THEME_CSS.", pending: true, live: true },
      { from: "docs/api/types.md", slug: "api/types", title: "TypeScript types", order: 113.5, description: "The shipped .d.mts declarations: the Command and Event unions, State, WindowManager, custom commands and how the types are tested.", pending: true, live: true },
      { from: "docs/api/versioning.md", slug: "api/versioning", title: "Versioning and migration", order: 113, description: "STATE_VERSION, migrate, MIGRATIONS, what each migration step does, and how to add one." },
      { from: "docs/migration/0.2.0.md", slug: "migrating-to-0-2-0", title: "Migrating to 0.2.0", order: 1.5, description: "The breaking change in @johnhenry/window-algebra 0.2.0 (move and resize take object patches), plus results, transactions, rules, observation, policies, edit sessions and explain.", pending: true, live: true },
      { from: "docs/migration/0.3.0.md", slug: "migrating-to-0-3-0", title: "Migrating to 0.3.0", order: 1.6, description: "What is new in @johnhenry/window-algebra 0.3.0 (the extension-data slot, window/set-data, the joint policy proposal), STATE_VERSION 4 and older builds, and code that may notice.", pending: true, live: true },
      { from: "docs/PRD.md", slug: "design", title: "Design document", order: 10, description: "The PRD: the problem, goals and non-goals, the architecture, the layout algebra, split sizing, multiple outputs, and open questions.", pending: true, live: true },
    ],
  },
  {
    section: 'constrain',
    repo: 'johnhenry/constrain',
    tag: 'v0.2.0',
    strict: false,
    siteOwned: ['index', 'getting-started', 'geometry'],
    pages: [
      { from: "docs/benchmarks.md", slug: "benchmarks", title: "Benchmarks", order: 13, description: "What an edit costs in Constrain: the pure core against the live model, linked gestures through a Window Algebra manager, in the browser, and download size.", pending: true, live: true },
      { from: "docs/colors.md", slug: "colors", title: "Color relationships", order: 20, pending: true },
      { from: "docs/commands.md", slug: "commands", title: "Command descriptions and presets", order: 9, description: "@johnhenry/constrain/commands: describe the commands a state supports and compose recipes into named presets.", pending: true, live: true },
      { from: "docs/compatibility.md", slug: "compatibility", title: "Compatibility with Window Algebra", order: 14, description: "The compatibility matrix between Constrain and Window Algebra: how it runs, what it checks, what unsupported means, and the composition matrix.", pending: true, live: true },
      { from: "docs/core.md", slug: "core", title: "Pure core", order: 7, description: "The optional @johnhenry/constrain/core entry: plain-JSON state, plain-data commands and a pure reducer.", pending: true, live: true },
      { from: "docs/decision-guide.md", slug: "decision-guide", title: "When to use Constrain", order: 60, pending: true },
      { from: "docs/ecmanim.md", slug: "ecmanim", title: "Measured 2D compositions (ecmanim adapter)", order: 11, description: "@johnhenry/constrain/ecmanim: turn measured rectangles into accepted geometry, structurally, with no import of ecmanim.", pending: true, live: true },
      { from: "docs/editor.md", slug: "editor", title: "Workspace", order: 80, pending: true },
      { from: "docs/expressions.md", slug: "expressions", title: "Expressions", order: 90, pending: true },
      { from: "docs/lifecycle.md", slug: "lifecycle", title: "Editing state", order: 100, pending: true },
      { from: "docs/model.md", slug: "model", title: "Property model API", order: 110, pending: true },
      { from: "docs/packaging.md", slug: "packaging", title: "Local installation", order: 120, pending: true },
      { from: "docs/recipes.md", slug: "recipes", title: "Optional recipes", order: 130, pending: true },
      { from: "docs/recording.md", slug: "recording", title: "Record and replay edits", order: 8, description: "@johnhenry/constrain/recording: record a session as a portable command log, replay it on the pure core, bug reports and redaction.", pending: true, live: true },
      { from: "docs/relationships.md", slug: "relationships", title: "Removed relationship API", order: 150, pending: true },
      { from: "docs/runners.md", slug: "runners", title: "Worker runners", order: 160, pending: true },
      { from: "docs/site.md", slug: "site", title: "Demo site", order: 170, pending: true },
      { from: "docs/solver-lab.md", slug: "solver-lab", title: "Solver lab", order: 180, pending: true },
      { from: "docs/solvers.md", slug: "solvers", title: "Solvers and extensions", order: 5, description: "The local nonlinear adapter and the worker runners for packing, diagram routing, quadratic fitting, nonlinear geometry and physics.", pending: true, live: true },
      { from: "docs/specialized-solvers.md", slug: "specialized-solvers", title: "Specialized solvers", order: 200, pending: true },
      { from: "docs/sync.md", slug: "sync", title: "Sync between tabs and workers", order: 10, description: "@johnhenry/constrain/sync: one authoritative model, read-only followers over a MessagePort, BroadcastChannel or Worker.", pending: true, live: true },
      { from: "docs/typescript.md", slug: "typescript", title: "TypeScript", order: 6, description: "Inferred paths, rules, handles and results, and typed worker outcomes.", pending: true, live: true },
      { from: "docs/window-algebra.md", slug: "window-algebra", title: "Linked floating windows (Window Algebra adapter)", order: 12, description: "@johnhenry/constrain/window-algebra: links, groups, conditions, snapping, overlay and inspector, reflow and persistence for floating windows, through Window Algebra's geometry policies and extension-data slot.", pending: true, live: true },
      { from: "docs/migration/0.2.0.md", slug: "migrating-to-0-2-0", title: "Migrating from 0.1.0 to 0.2.0", order: 1.5, description: "How failures change shape between 0.1.0 and 0.2.0: reason, category, detail, snapshot failures and tightened behavior.", pending: true, live: true },
      { from: "docs/decisions/0001-shared-geometry-utilities.md", slug: "decisions/0001-shared-geometry-utilities", title: "0001. Shared numeric geometry utilities", order: 240, pending: true },
      { from: "docs/decisions/0002-shared-history.md", slug: "decisions/0002-shared-history", title: "0002. Shared history implementation", order: 250, pending: true },
      { from: "docs/decisions/0003-time-dependent-parameters.md", slug: "decisions/0003-time-dependent-parameters", title: "0003. Time-dependent parameters: public API or not?", order: 260, pending: true },
      { from: "docs/decisions/0004-incremental-solving-for-linked-gestures.md", slug: "decisions/0004-incremental-solving-for-linked-gestures", title: "0004. Incremental solving for linked gestures", order: 270, pending: true },
    ],
  },
  {
    section: 'ecmanim',
    repo: 'johnhenry/ecmanim',
    // 0.17.1 was being published when this was written; move to
    // '@johnhenry/ecmanim@0.17.1' once that tag exists.
    tag: '@johnhenry/ecmanim@0.17.0',
    strict: false,
    // The landing page carries the live demo and logo patches; it stays here.
    siteOwned: ['index'],
    pages: [
      { from: "docs/animation-presentation.md", slug: "guides/animation-presentation", title: "Auto-matching · presenter · diagram-as-code", order: 10, description: "Identity-keyed automatic element matching with TransformMatchingAuto, Code.diffTo token morphs, presenter mode with resumable playback, and diagram-as-code board transitions.", pending: true, live: true },
      { from: "docs/architecture.md", slug: "guides/architecture", title: "Architecture", order: 20, description: "How the isomorphic core, the backend entry points, the rendering pipeline, the plugin registry, and the TypeScript build fit together — plus the cross-language packages.", pending: true, live: true },
      { from: "docs/authoring-studio.md", slug: "guides/authoring-studio", title: "Authoring layer & Studio", order: 30, description: "The ecmanim/authoring entry — plan-IR dry-runs, quality gates, and a Format lifecycle with pluggable llm/tts/render providers — and the ecmanim/studio hot-reloading preview server.", pending: true, live: true },
      { from: "docs/camera-motion.md", slug: "guides/camera-motion", title: "Camera motion: shake, handheld, impact, zoom pulse, follow", order: 40, pending: true },
      { from: "docs/captions-audio.md", slug: "guides/captions-audio", title: "Captions & audio-reactive", order: 50, description: "SRT caption parsing with karaoke-style CaptionTrack overlays, and dependency-free FFT audio analysis via getAudioData and visualizeAudio for audio-reactive scenes.", pending: true, live: true },
      { from: "docs/cli.md", slug: "guides/cli", title: "CLI reference", order: 60, description: "Full reference for the ecmanim command: render options, the cfg/init/plugins/checkhealth subcommands, the config-file format, partial-movie caching, and sections.", pending: true, live: true },
      { from: "docs/encoders.md", slug: "guides/encoders", title: "JS encoders: APNG, frame-ZIP, ffmpeg-free GIF", order: 70, pending: true },
      { from: "docs/external-tools.md", slug: "guides/external-tools", title: "External tools & optional capabilities", order: 80, description: "Every external capability ecmanim delegates to — ffmpeg, system TTS, TeX, headless Chrome, optional npm packages, network TTS APIs — and what degrades when each is missing.", pending: true, live: true },
      { from: "docs/flex-group.md", slug: "guides/flex-group", title: "FlexGroup — opt-in Yoga-backed Flexbox layout", order: 90, description: "FlexGroup, an opt-in Yoga-backed (WASM) Flexbox layout container for mobjects: container and per-child config, coordinate mapping, and the async layout() requirement.", pending: true, live: true },
      { from: "docs/geometry-figures.md", slug: "guides/geometry-figures", title: "Geometry figures (GeometryFigure)", order: 100, pending: true },
      { from: "docs/interchange.md", slug: "guides/interchange", title: "Interchange & fidelity (OTIO · Lottie · watermark · real-TeX)", order: 110, description: "Exchanging work with other tools: frame-exact OpenTimelineIO export, static-geometry Lottie import/export, render watermarking, and the real-TeX (dvisvgm) math backend.", pending: true, live: true },
      { from: "docs/measurement.md", slug: "guides/measurement", title: "Measurement, bounds, spaces, safe areas and frame inspection", order: 120, pending: true },
      { from: "docs/metadata.md", slug: "guides/metadata", title: "Video metadata (schema.org · IIIF · provenance)", order: 130, description: "Emitting schema.org VideoObject JSON-LD and IIIF Presentation 3.0 manifests — with chapters derived from nextSection() — straight from a render result, plus provenance markers and IIIF ingest.", pending: true, live: true },
      { from: "docs/particles.md", slug: "guides/particles", title: "Particles and particle presets", order: 140, pending: true },
      { from: "docs/physics.md", slug: "guides/physics", title: "Physics", order: 150, description: "Analytic electric and magnetic fields, linear and standing waves, a built-in rigid-body engine with Pendulum, and optional Rapier2D/Rapier3D integrations.", pending: true, live: true },
      { from: "docs/plugins.md", slug: "guides/plugins", title: "Plugins", order: 160, description: "The three extension mechanisms — native use() plugins, portable JSON manifests that also load into Python manim, and the shared Rust-to-WASM math core — and when to use each.", pending: true, live: true },
      { from: "docs/primitives.md", slug: "guides/primitives", title: "Primitives (expressions · timeline · vector numbers · presets · stills)", order: 170, description: "Isomorphic building blocks: expression drivers like wiggle, a GSAP-style Timeline, KeyframeTrack, timing presets, VectorDecimalNumber, style and aspect-ratio presets, and renderStill.", pending: true, live: true },
      { from: "docs/renderers.md", slug: "guides/renderers", title: "Renderers", order: 180, description: "The render targets sharing one scene graph: CPU Canvas-2D (the deterministic default), SVG/vector output, browser WebGL via Three.js, and opt-in headless GPU rendering through a CDP Chrome.", pending: true, live: true },
      { from: "docs/skeletal.md", slug: "guides/skeletal", title: "Skeletal animation (@johnhenry/ecmanim/skeletal)", order: 190, pending: true },
      { from: "docs/studio-overlays.md", slug: "guides/studio-overlays", title: "Studio overlays: onion skin and motion paths (@johnhenry/ecmanim/studio)", order: 200, pending: true },
      { from: "docs/subtitles.md", slug: "guides/subtitles", title: "ASS/SSA subtitles", order: 210, pending: true },
      { from: "docs/timeline.md", slug: "guides/timeline", title: "Timeline: seek, markers, keyframe tracks and media layers", order: 220, pending: true },
      { from: "docs/video.md", slug: "guides/video", title: "VideoMobject — external-video ingestion", order: 230, description: "VideoMobject ingests an external clip with frame-accurate decoding — ffmpeg in Node, WebCodecs or seek-and-capture in the browser — so it plays in-scene in sync with scene time.", pending: true, live: true },
      { from: "docs/voiceover.md", slug: "guides/voiceover", title: "Voiceover / TTS-synced narration", order: 240, description: "TTS-synced narration via voiceover(): system, OpenAI, ElevenLabs, and silent providers, bookmark cues with a tracker API, and notes on bookmark timing accuracy.", pending: true, live: true },
    ],
  },
];
