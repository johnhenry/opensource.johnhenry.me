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
//              `ref`, a full commit id, takes this one page from a later commit; `refTag` repeats the section's `tag`, and
//              the sync fails once they differ, so that the page follows the next release.
//   files      optional files served as they are, under the section: `from`
//              (path in the repo), `to` (path under public/<section>/), and
//              `ref`, a full commit id to read the file from while the pinned
//              tag does not have it yet. Once the tag has the file, the sync
//              fails until `ref` is removed, so the copy follows the tag.
//   siteOwned  slugs of pages that exist only on this site; the sync never
//              touches them (only these may use <Install> and components)
//   strict     when true, `--check` also fails on any page in the section that is
//              neither generated nor siteOwned (every section is strict)


export const SYNCED = [
  {
    section: 'window-algebra',
    repo: 'johnhenry/window-algebra',
    tag: 'v0.5.0',
    strict: true,
    siteOwned: [
      'index', 'getting-started', 'layout-algebra', 'state-commands-events', 'layouts-and-drag-and-drop', 'policy', 'compile-and-the-browser', 'examples', 'limitations', 'adding-a-layout', 'palette', 'theming', 'window-chrome', 'rtl', 'touch', 'sync', 'editing-and-explaining',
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
      { from: "docs/migration/0.5.0.md", slug: "migrating-to-0-5-0", title: "Migrating to 0.5.0", order: 1.8, description: "The breaking change in @johnhenry/window-algebra 0.5.0: registries of commands, layouts, drops and modifiers are read by own key, so inherited entries no longer count." },
    ],
  },
  {
    section: 'constrain',
    repo: 'johnhenry/constrain',
    tag: 'v0.3.2',
    strict: true,
    siteOwned: ['index', 'getting-started', 'geometry', 'examples', 'limitations'],
    pages: [
      { from: "docs/README.md", slug: "learn", title: "Learn Constrain", order: 1 },
      { from: "docs/migration/0.2.0.md", slug: "migrating-to-0-2-0", title: "Migrating from 0.1.0 to 0.2.0", order: 1.5 },
      { from: "docs/migration/0.3.0.md", slug: "migrating-to-0-3-0", title: "Migrating from 0.2.x to 0.3.0", order: 1.6 },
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
    tag: '@johnhenry/ecmanim@0.24.0',
    // The landing page carries the live demo and logo patches; it stays here.
    strict: true,
    files: [{ from: 'llms.txt', to: 'llms.txt' }],
    siteOwned: ['index'],
    pages: [
      { from: "docs/README.md", slug: "guides/index", title: "Documentation index", order: 1 },
      { from: "docs/animation-presentation.md", slug: "guides/animation-presentation", title: "Auto-matching · presenter · diagram-as-code", order: 10 },
      { from: "docs/architecture.md", slug: "guides/architecture", title: "Architecture", order: 20 },
      { from: "docs/authoring-studio.md", slug: "guides/authoring-studio", title: "Authoring layer & Studio", order: 30 },
      { from: "docs/camera-motion.md", slug: "guides/camera-motion", title: "Camera motion: shake, handheld, impact, zoom pulse, follow", order: 40 },
      { from: "docs/captions-audio.md", slug: "guides/captions-audio", title: "Captions & audio-reactive", order: 50 },
      { from: "docs/cli.md", slug: "guides/cli", title: "CLI reference", order: 60 },
      { from: "docs/colors-and-constants.md", slug: "guides/colors-and-constants", title: "Colours and constants", order: 65 },
      { from: "docs/encoders.md", slug: "guides/encoders", title: "JS encoders: APNG, frame-ZIP, ffmpeg-free GIF", order: 70 },
      { from: "docs/external-tools.md", slug: "guides/external-tools", title: "External tools & optional capabilities", order: 80 },
      { from: "docs/flex-group.md", slug: "guides/flex-group", title: "FlexGroup — opt-in Yoga-backed Flexbox layout", order: 90 },
      { from: "docs/geometry-figures.md", slug: "guides/geometry-figures", title: "Geometry figures (GeometryFigure)", order: 100 },
      { from: "docs/icons.md", slug: "guides/icons", title: "Explainer icons", order: 102 },
      { from: "docs/images-and-svg.md", slug: "guides/images-and-svg", title: "Loading images and SVG files", order: 104 },
      { from: "docs/interchange.md", slug: "guides/interchange", title: "Interchange & fidelity (OTIO · Lottie · watermark · real-TeX)", order: 110 },
      { from: "docs/manim-helpers.md", slug: "guides/manim-helpers", title: "Manim helper methods", order: 112 },
      { from: "docs/mcp.md", slug: "guides/mcp", title: "MCP server: ecmanim for agents over stdio", order: 115 },
      { from: "docs/measurement.md", slug: "guides/measurement", title: "Measurement, bounds, spaces, safe areas and frame inspection", order: 120 },
      { from: "docs/measurement-comparison.md", slug: "guides/measurement-comparison", title: "Native versus constrained placement", order: 130 },
      { from: "docs/placement.md", slug: "guides/placement", title: "Placement, text reflow and motion checks", order: 140 },
      { from: "docs/metadata.md", slug: "guides/metadata", title: "Video metadata (schema.org · IIIF · provenance)", order: 150 },
      { from: "docs/particles.md", slug: "guides/particles", title: "Particles and particle presets", order: 160 },
      { from: "docs/physics.md", slug: "guides/physics", title: "Physics", order: 170 },
      { from: "docs/plugins.md", slug: "guides/plugins", title: "Plugins", order: 180 },
      { from: "docs/primitives.md", slug: "guides/primitives", title: "Primitives (expressions · timeline · vector numbers · presets · stills)", order: 190 },
      { from: "docs/renderers.md", slug: "guides/renderers", title: "Renderers", order: 200 },
      { from: "docs/service.md", slug: "guides/service", title: "Render service API (@johnhenry/ecmanim/service)", order: 205 },
      { from: "docs/skeletal.md", slug: "guides/skeletal", title: "Skeletal animation (@johnhenry/ecmanim/skeletal)", order: 210 },
      { from: "docs/studio-overlays.md", slug: "guides/studio-overlays", title: "Studio overlays: onion skin and motion paths (@johnhenry/ecmanim/studio)", order: 220 },
      { from: "docs/subtitles.md", slug: "guides/subtitles", title: "ASS/SSA subtitles", order: 230 },
      { from: "docs/timeline.md", slug: "guides/timeline", title: "Timeline: seek, markers, keyframe tracks and media layers", order: 240 },
      { from: "docs/video.md", slug: "guides/video", title: "VideoMobject — external-video ingestion", order: 250 },
      { from: "docs/voiceover.md", slug: "guides/voiceover", title: "Voiceover / TTS-synced narration", order: 260 },
    ],
  },
  {
    section: 'browsermesh',
    repo: 'johnhenry/browsermesh',
    // Pinned to the newest package tag at sync time. Every package tag from one
    // release run points at the same commit, so any of them names the same docs.
    // Bump it after each "version packages" merge in the browsermesh repo, then
    // run `npm run port:docs` (see README "Generated documentation sections").
    // A full commit id also works, for docs that were completed after the tag: this is the release with apps 0.34.0
    // plus the upgrade notes that were merged right after it.
    tag: 'c88243d39f9a8c3c15461a8c6f1611b7a67a4ac8',
    strict: true,
    siteOwned: ['index'],
    pages: [
      { from: "docs/getting-started.md", slug: "getting-started", title: "Getting started", order: 0.5 },
      { from: "docs/concepts.md", slug: "concepts", title: "Concepts", order: 0.6 },
      { from: "docs/guide/tutorial.md", slug: "tutorial", title: "Tutorial: two peers, one message", order: 1, description: "Boot two browsermesh pods over an in-process transport, watch them discover each other with signed hellos, and send one signed message between them." },
      { from: "docs/guide/primitives.md", slug: "primitives", title: "Primitives & networking", order: 2, description: "browsermesh-primitives (wire format, Ed25519 identity, session certificates, CRDTs, capabilities, trust, ACL) and browsermesh-netway (BSD-socket-style virtual networking), the two zero-dependency foundations." },
      { from: "docs/guide/pod.md", slug: "pod", title: "Pod & embed", order: 3, description: "browsermesh-pod (the base class for anything that runs code and holds a key, its signed messaging, its transports and the pod host protocol) and browsermesh-embed (a pod-backed agent widget for a page)." },
      { from: "docs/guide/services.md", slug: "services", title: "Core services", order: 4, description: "browsermesh-core (identity, keyring, trust, signalling), browsermesh-transport (WebRTC, WebSocket and sealed wsh links), browsermesh-sync (CRDT and delta sync, files) and browsermesh-discovery (DHT, naming, membership), the four packages browsermesh-apps builds on." },
      { from: "docs/guide/apps.md", slug: "apps", title: "Application layer", order: 5, description: "browsermesh-apps, the application layer - createMeshNode(), the peer registry and its grants, protocol channels and streams, mesh-native storage, serverless sites, payments, agent tools and the pod host service." },
      { from: "docs/guide/ingress.md", slug: "ingress", title: "HTTP ingress", order: 6, description: "browsermesh-ingress - real HTTP in, a mesh pod answers. A bounded request forwarder as a library and a command, what the operator can see, the defaults, and the traps." },
      { from: "docs/guide/egress.md", slug: "egress", title: "Network egress", order: 7, description: "browsermesh-egress - a pod lends its network to peers that hold a grant. TCP, UDP, name lookups, a fetch form and Wisp, with a grant per destination, budgets, and a plain statement of what the provider sees." },
      { from: "docs/guide/mcp.md", slug: "mcp", title: "MCP over the mesh", order: 8, description: "browsermesh-mcp - a page's WebMCP tools served to another pod over a protocol channel, with a grant per tool, approval at the serving page, and results labelled untrusted." },
      { from: "docs/guide/meshctl.md", slug: "meshctl", title: "meshctl", order: 9, description: "browsermesh-meshctl - a command-line pod that spawns, lists, sends to, snapshots and drains hosted pods over the mesh, and holds realm keys. Commands, flags, the JSON contract, exit codes and limits." },
      { from: "docs/guide/more.md", slug: "more", title: "Objects, realms & priority-mux", order: 10, description: "Three smaller browsermesh packages - browsermesh-objects (wsh remote objects over a protocol channel), browsermesh-realm (signed membership domains, a preview) and browsermesh-priority-mux (priority scheduling for one ordered connection)." },
      { from: "docs/guide/kernel.md", slug: "kernel", title: "Kernel", order: 11, description: "browsermesh-kernel, a capability-secure browser microkernel with tenants, resource handles, IPC, tracing and chaos engineering. No dependencies, standalone." },
      // Only the date of apps 0.34.0 is newer; the README of apps at that commit is about a later release already.
      { from: "docs/guide/upgrading.md", slug: "upgrading", title: "Upgrading", order: 12, ref: '6d7a5e21ab2ddafd5a789cbc6a37ee447f9deba3', refTag: 'c88243d39f9a8c3c15461a8c6f1611b7a67a4ac8' },
      { from: "docs/security.md", slug: "security", title: "What is protected today, and what is implemented", order: 20 },
      { from: "docs/hosted-pods.md", slug: "hosted-pods", title: "Hosted pods: running Pod outside the browser", order: 21 },
      { from: "docs/protocol-channel.md", slug: "protocol-channel", title: "Protocol channels: the seam for layered protocols", order: 22 },
      { from: "docs/capability-notation.md", slug: "capability-notation", title: "Capability notation: wsh keys and mesh scopes", order: 23 },
      { from: "docs/wsh-and-browsermesh.md", slug: "wsh-and-browsermesh", title: "wsh and browsermesh", order: 24 },
      { from: "docs/migration-wsh-peer-link.md", slug: "migration-wsh-peer-link", title: "Migration note: the wsh peer link", order: 25 },
      { from: "examples/README.md", slug: "examples", title: "Examples", order: 30, description: "The 28 runnable browsermesh examples, in dependency order." },
      { from: "examples/TOUR.md", slug: "examples-tour", title: "The tour", order: 31 },
      { from: "docs/design/discovery-records.md", slug: "design/discovery-records", title: "Discovery records: shard checksum, shard parity, who may store, on-demand share release", order: 40 },
      { from: "docs/design/egress-wisp.md", slug: "design/egress-wisp", title: "Egress Wisp: the Wisp protocol over the egress channel, to a granted provider", order: 41 },
      { from: "docs/design/egress.md", slug: "design/egress", title: "Egress: a pod that lends its network access to peers", order: 42 },
      { from: "docs/design/hosted-pods-firecracker.md", slug: "design/hosted-pods-firecracker", title: "Hosted pods: the Firecracker (microVM) lane driver", order: 43 },
      { from: "docs/design/hosted-pods-open-decisions.md", slug: "design/hosted-pods-open-decisions", title: "Hosted pods: open decisions", order: 44 },
      { from: "docs/design/hosted-pods-security-review.md", slug: "design/hosted-pods-security-review", title: "Hosted pods: what a pod can reach on its host (security review)", order: 45 },
      { from: "docs/design/http-ingress.md", slug: "design/http-ingress", title: "HTTP ingress: real HTTP in, a mesh peer answers", order: 46 },
      { from: "docs/design/link-admission.md", slug: "design/link-admission", title: "Link admission: a restricted state for links whose peer is not yet known", order: 47 },
      { from: "docs/design/mcp-over-mesh.md", slug: "design/mcp-over-mesh", title: "MCP across the mesh", order: 48 },
      { from: "docs/design/realms.md", slug: "design/realms", title: "Realms: a portable way to say \"this is the mesh, and this is who may be in it\"", order: 49 },
      { from: "docs/design/routed-confidentiality.md", slug: "design/routed-confidentiality", title: "Confidentiality for routed messages: options", order: 50 },
      { from: "docs/design/stealth-threshold.md", slug: "design/stealth-threshold", title: "StealthAgent: threshold sharing of the group secret", order: 51 },
      { from: "docs/design/wsh-over-mesh.md", slug: "design/wsh-over-mesh", title: "wsh over a mesh link", order: 52 },
      { from: "docs/design/wsh-peer-link.md", slug: "design/wsh-peer-link", title: "wsh as a peer-link transport", order: 53 },
      { from: "docs/design/wsh-services-on-a-pod.md", slug: "design/wsh-services-on-a-pod", title: "wsh services on a pod", order: 54 },
      { from: "docs/api/README.md", slug: "api/index", title: "API reference", order: 100, description: "Every public export of the seventeen browsermesh packages, one index page per package." },
      { from: "docs/api/apps.md", slug: "api/apps", title: "browsermesh-apps API", order: 101 },
      { from: "docs/api/core.md", slug: "api/core", title: "browsermesh-core API", order: 102 },
      { from: "docs/api/discovery.md", slug: "api/discovery", title: "browsermesh-discovery API", order: 103 },
      { from: "docs/api/egress.md", slug: "api/egress", title: "browsermesh-egress API", order: 104 },
      { from: "docs/api/embed.md", slug: "api/embed", title: "browsermesh-embed API", order: 105 },
      { from: "docs/api/ingress.md", slug: "api/ingress", title: "browsermesh-ingress API", order: 106 },
      { from: "docs/api/kernel.md", slug: "api/kernel", title: "browsermesh-kernel API", order: 107 },
      { from: "docs/api/mcp.md", slug: "api/mcp", title: "browsermesh-mcp API", order: 108 },
      { from: "docs/api/meshctl.md", slug: "api/meshctl", title: "browsermesh-meshctl API", order: 109 },
      { from: "docs/api/netway.md", slug: "api/netway", title: "browsermesh-netway API", order: 110 },
      { from: "docs/api/objects.md", slug: "api/objects", title: "browsermesh-objects API", order: 111 },
      { from: "docs/api/pod.md", slug: "api/pod", title: "browsermesh-pod API", order: 112 },
      { from: "docs/api/primitives.md", slug: "api/primitives", title: "browsermesh-primitives API", order: 113 },
      { from: "docs/api/priority-mux.md", slug: "api/priority-mux", title: "browsermesh-priority-mux API", order: 114 },
      { from: "docs/api/realm.md", slug: "api/realm", title: "browsermesh-realm API", order: 115 },
      { from: "docs/api/sync.md", slug: "api/sync", title: "browsermesh-sync API", order: 116 },
      { from: "docs/api/transport.md", slug: "api/transport", title: "browsermesh-transport API", order: 117 },
    ],
  },
  {
    section: 'wsh',
    repo: 'johnhenry/wsh',
    // Pinned to the newest wsh release tag with the repo docs. wsh publishes on
    // every push to main and the workflow tags the release itself. Bump it after
    // a release, then run `npm run port:docs` and `npm run sync:versions`
    // (see README "Generated documentation sections").
    tag: 'v0.68.0',
    strict: true,
    // The landing page is data-driven (versions, entry-point table) and links the pages below.
    siteOwned: ['index'],
    pages: [
      { from: "docs/guide/getting-started.md", slug: "tutorial", title: "Tutorial: the handshake to exec, no network", order: 1 },
      { from: "docs/guide/sessions-and-keys.md", slug: "guide", title: "Client guide: sessions, keys and authentication", order: 2 },
      { from: "docs/guide/server.md", slug: "server", title: "Node server", order: 3 },
      { from: "docs/guide/hosts.md", slug: "hosts", title: "Hosts in a page, relays and remote objects", order: 4 },
      { from: "docs/guide/gateway.md", slug: "gateway", title: "Gateway, forwarding and Wisp", order: 5 },
      { from: "docs/guide/rust.md", slug: "rust", title: "Rust CLI and server", order: 6 },
      { from: "docs/guide/handshake-by-hand.md", slug: "handshake-by-hand", title: "The handshake by hand", order: 7 },
      { from: "docs/reference/security.md", slug: "reference/security", title: "Security model", order: 20 },
      { from: "docs/reference/api.md", slug: "reference/api", title: "API and protocol overview", order: 21 },
      { from: "docs/reference/client.md", slug: "reference/client", title: "Client reference", order: 22 },
      { from: "docs/reference/server.md", slug: "reference/server", title: "Node server reference", order: 23 },
      { from: "docs/reference/hosts.md", slug: "reference/hosts", title: "Hosts reference", order: 24 },
      { from: "docs/reference/gateway.md", slug: "reference/gateway", title: "Gateway reference", order: 25 },
      { from: "docs/reference/relay.md", slug: "reference/relay", title: "Relay and reverse mode", order: 26 },
      { from: "docs/reference/rpc.md", slug: "reference/rpc", title: "RPC channels", order: 27 },
      { from: "docs/reference/objects.md", slug: "reference/objects", title: "Remote objects", order: 28 },
      { from: "docs/reference/mcp.md", slug: "reference/mcp", title: "MCP", order: 29 },
      { from: "docs/reference/browser.md", slug: "reference/browser", title: "Browser", order: 30 },
      { from: "docs/reference/browsermesh.md", slug: "reference/browsermesh", title: "wsh and browsermesh", order: 31 },
      { from: "docs/reference/rust.md", slug: "reference/rust", title: "Rust implementation reference", order: 32 },
      { from: "docs/reference/rust-cli.md", slug: "reference/rust-cli", title: "Rust command-line reference", order: 33 },
      { from: "docs/reference/wsh-server-config.md", slug: "reference/wsh-server-config", title: "wsh-server configuration reference", order: 34 },
      { from: "spec/wsh-v1.md", slug: "spec/wsh-v1", title: "Wire protocol v1", order: 50 },
      { from: "spec/message-matrix.md", slug: "spec/message-matrix", title: "Message matrix: spec versus implementations", order: 51 },
      { from: "spec/capabilities.md", slug: "spec/capabilities", title: "wsh key capabilities: notation and evaluation", order: 52 },
      { from: "spec/objects.md", slug: "spec/objects", title: "The wsh-objects protocol (remote objects)", order: 53 },
      { from: "spec/relay-policy.md", slug: "spec/relay-policy", title: "Relay policy format, version 1", order: 54 },
      { from: "spec/duplex-binding.md", slug: "spec/duplex-binding", title: "wsh over a caller-supplied duplex", order: 55 },
      { from: "spec/wisp-core.md", slug: "spec/wisp-core", title: "A transport-neutral Wisp core with one guard layer", order: 56 },
      { from: "spec/wisp-relay.md", slug: "spec/wisp-relay", title: "The loopback Wisp relay and its policy (wsh #362)", order: 57 },
      { from: "spec/wsh-and-browsermesh.md", slug: "spec/wsh-and-browsermesh", title: "wsh and browsermesh", order: 58 },
      { from: "COMPATIBILITY.md", slug: "compatibility", title: "Compatibility policy", order: 60 },
      { from: "examples/README.md", slug: "examples", title: "Examples", order: 61 },
      { from: "docs/api/README.md", slug: "api/index", title: "API index", order: 100 },
      { from: "docs/api/index.md", slug: "api/client", title: "@johnhenry/wsh API", order: 101 },
      { from: "docs/api/address-guard.md", slug: "api/address-guard", title: "@johnhenry/wsh/address-guard API", order: 102 },
      { from: "docs/api/capabilities.md", slug: "api/capabilities", title: "@johnhenry/wsh/capabilities API", order: 103 },
      { from: "docs/api/duplex.md", slug: "api/duplex", title: "@johnhenry/wsh/duplex API", order: 104 },
      { from: "docs/api/gateway.md", slug: "api/gateway", title: "@johnhenry/wsh/gateway API", order: 105 },
      { from: "docs/api/host.md", slug: "api/host", title: "@johnhenry/wsh/host API", order: 106 },
      { from: "docs/api/identity.md", slug: "api/identity", title: "@johnhenry/wsh/identity API", order: 107 },
      { from: "docs/api/mcp-stdio.md", slug: "api/mcp-stdio", title: "@johnhenry/wsh/mcp-stdio API", order: 108 },
      { from: "docs/api/memory.md", slug: "api/memory", title: "@johnhenry/wsh/memory API", order: 109 },
      { from: "docs/api/objects-types.md", slug: "api/objects-types", title: "@johnhenry/wsh/objects-types API", order: 110 },
      { from: "docs/api/objects.md", slug: "api/objects", title: "@johnhenry/wsh/objects API", order: 111 },
      { from: "docs/api/page.md", slug: "api/page", title: "@johnhenry/wsh/page API", order: 112 },
      { from: "docs/api/pipe-relay.md", slug: "api/pipe-relay", title: "@johnhenry/wsh/pipe-relay API", order: 113 },
      { from: "docs/api/relay-policy.md", slug: "api/relay-policy", title: "@johnhenry/wsh/relay-policy API", order: 114 },
      { from: "docs/api/reverse.md", slug: "api/reverse", title: "@johnhenry/wsh/reverse API", order: 115 },
      { from: "docs/api/server.md", slug: "api/server", title: "@johnhenry/wsh/server API", order: 116 },
      { from: "docs/api/testing.md", slug: "api/testing", title: "@johnhenry/wsh/testing API", order: 117 },
      { from: "docs/api/wisp.md", slug: "api/wisp", title: "@johnhenry/wsh/wisp API", order: 118 },
    ],
  },
  {
    section: 'iteration',
    repo: 'johnhenry/math',
    tag: '@johnhenry/iteration@0.4.0',
    // The landing page stays on the site.
    strict: true,
    siteOwned: ['index'],
    pages: [
      { from: 'packages/iteration/docs/migration/0.2.0.md', slug: 'migrating-to-0-2-0', title: 'Migrating from 0.1 to 0.2.0', order: 1.5 },
      { from: 'packages/iteration/docs/migration/0.3.0.md', slug: 'migrating-to-0-3-0', title: 'Migrating from 0.2 to 0.3.0', order: 1.6 },
      { from: 'packages/iteration/readme.md', slug: 'guide', title: 'Guide', order: 2 },
      { from: 'packages/iteration/docs/installation-usage.md', slug: 'installation', title: 'Installation and usage', order: 3 },
      { from: 'packages/iteration/docs/tutorial/tee.md', slug: 'tee', title: 'Send output to several consumers with tee', order: 4 },
      { from: 'packages/iteration/docs/discussion/python-itertools.md', slug: 'python-itertools', title: "Comparison with Python's itertools", order: 5 },
      { from: 'packages/iteration/docs/reference.md', slug: 'reference', title: 'API reference', order: 100 },
    ],
  },
  {
    section: 'combinatorics',
    repo: 'johnhenry/math',
    tag: '@johnhenry/combinatorics@0.1.3',
    strict: true,
    siteOwned: ['index', 'recipes'],
    pages: [
      { from: 'packages/combinatorics/README.md', slug: 'guide', title: 'Guide and API', order: 2 },
    ],
  },
  {
    section: 'unwrap',
    repo: 'johnhenry/unwrap',
    tag: 'v0.2.0',
    strict: true,
    siteOwned: ['index'],
    pages: [
      { from: 'docs/getting-started.md', slug: 'getting-started', title: 'Getting started', order: 1, description: 'Install @johnhenry/unwrap, open a nested value, change something buried in it, and mask the secrets in a text.' },
      { from: 'docs/redact-and-scan.md', slug: 'redact-and-scan', title: 'Hide and find secrets', order: 2, description: 'redact masks secrets in every layer of a text; scan lists what a log or HAR file holds. What they find, and what they cannot.' },
      { from: 'docs/formats.md', slug: 'formats', title: 'Add your own formats', order: 3, description: 'Name your own IDs with a pattern, read protobuf with its schema, or write a detector.' },
      { from: 'docs/command-line.md', slug: 'command-line', title: 'Command line and MCP', order: 4, description: 'Every command and option of unwrap, its exit codes, and the MCP server for agents.' },
      { from: 'docs/limits.md', slug: 'limits', title: 'Limits', order: 5, description: 'What Unwrap cannot recognise, edit or check, and how far it opens a value.' },
      { from: 'docs/api.md', slug: 'api', title: 'API reference', order: 100, description: 'Every export of @johnhenry/unwrap and @johnhenry/unwrap/render: options, results, and what throws.' },
    ],
  },
];
