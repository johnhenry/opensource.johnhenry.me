# ORRERY

An interactive, browser-native tour of the [@johnhenry open-source ecosystem](https://opensource.johnhenry.me/).
Forty-six planets, and nothing is a screenshot: every planet imports the real npm package and runs it live in your browser.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static output in dist/
```

## The planets

| Planet | Package | What you can do |
|---|---|---|
| Signal Sky | `@johnhenry/css-signals` | Pointer, keys, clock, scroll, random, gamepad and mic become typed CSS variables. The styling loop has no JavaScript in it. |
| Spintax Forge | `@johnhenry/spintax` | Expand `{a\|b}` templates lazily, count millions of variants, roll random ones, stream them. |
| Temporal Loom | `@johnhenry/temporals` | Build "every second Tuesday" rules and see them on a calendar, list, and interval timeline. |
| Hashish Lab | `@johnhenry/hashish` | Watch MinHash signatures band into LSH buckets and find near-duplicate text as you type. |
| Math Observatory | `@johnhenry/math` | Mandelbrot and Julia sets from `ComplexNumber`, 4D rotors spinning a tesseract, a symbolic plotter with derivatives, Taylor series and integrals. |
| Ecmanim Stage | `@johnhenry/ecmanim`, `@johnhenry/constrain` | Manim-style Scenes rendered to canvas with the source shown beside them. Download a WebM. A "Legible labels" tab places crowded chart labels with ecmanim's placement hook, switching live between native, stacking and Constrain (`createTopLeftSolver` through `adaptTopLeftSolver`), with the `inspectFrame` overlap and clipping report, leader lines, a rejected-pin demo and a side-by-side table. |
| jth Stack Machine | `@johnhenry/jth-compiler` | Write a stack language, watch it compile to JavaScript, step through the stack animation. |
| Iteration Pipes | `@johnhenry/iteration` | Assemble transducer pipelines and watch tokens flow through them, including bounded async concurrency. |
| Chunker Scope | `@johnhenry/semantic-chunker` | Split text at topic boundaries with eleven cut strategies and a similarity seismograph. |
| Header Fields | `@johnhenry/http-fields` | Parse and re-serialize RFC 8941 / 9651 structured headers with a typed tree and a normalisation diff. |
| Andbox Cell | `@johnhenry/andbox` | Run code in a Worker sandbox with gated host capabilities, rate limits and a kill switch; `mode: 'iframe'` renders real DOM in an opaque-origin frame; `network` with a visitor-editable `allowedHosts` and a live request log. |
| Tester Console | `@johnhenry/tester` | A real TAP suite runs in-browser against the sibling packages. Write your own generator tests. |
| Signalle Loom | `@johnhenry/signalle` | Fine-grained signals shown as a live dependency graph. Watch exactly which nodes re-run. |
| Domable Prism | `@johnhenry/domable` | HTML text, DOM nodes and React-shaped objects converted every direction, plus hyperscript (with 0.0.2's listener, `.prop`, style-object props) and custom elements. |
| HTTP Converter | `@johnhenry/http-converter` | Raw HTTP, HAR, cURL and fetch() translated into each other with auto-detection. |
| Unwrap Decoder | `@johnhenry/unwrap` | Paste an opaque string and see every layer inside it named and opened. Edit a buried value and the whole string is rebuilt, compression and signature included. Twelve examples, from login links and SAML to certificates and stack traces. Mask the secrets in a log, and list what it holds. |
| Optical Transport | `@johnhenry/oat-sender`, `oat-receiver` | Fountain-coded QR frames carry a signed artifact; loopback receiver decodes at 70% frame loss. |
| Browsermesh Swarm | `@johnhenry/browsermesh-primitives`, `-pod` | Open two tabs: they discover each other, merge CRDTs, verify signed chat, enforce paint grants. |
| Raijin Ledger | `@johnhenry/raijin-*` | 4–7 in-page PBFT validators, fee-ordered mempool, leader crashes, partitions and recovery. |
| Jujutsu Timeline | `@johnhenry/isomorphic-jj` | Change IDs survive rewrites on an animated DAG; op-log time travel; conflicts as data. |
| Form Lab | `@johnhenry/obfo` | An editable form read as a nested object as you type (`observe`, `cast: "auto"`), `fill()` from JSON with a round-trip check, `formFromObject()` generating a form, and the cast rules computed live. Plots an array of rows in Data Plot Studio. |
| Vector Knife | `@johnhenry/svgvs` | Cut an SVG along draggable lines and curves (`splitSvg`, `describeCuts`): several cuts at once, overlap, crop, `prune` and `cut` to remove what a piece does not show, open or drop your own SVG file, read the code of the input and of every piece, download each piece as a separate file, and a check that every piece is the original document, character for character, behind a clip. |
| Domkit Workshop | `@johnhenry/domkit` | Live `<code-editor>` (form-associated), `<infinite-combo-box>` with a paged, abortable search function, `<stylable-select>`, an `<attribute-cycler>` tone switcher, `<hot-key>`, `<drill-menu>` and `<swipe-input>`, each with its attributes editable. |
| Data Plot Studio | `@johnhenry/data-plot` | Edit the `<table>` a `<data-plot>` reads and the chart follows: dots, bars, lines, legends and Chernoff faces, switchable channels and layers, and a width slider that reflows with no redraw. Takes Tensor Bench's loss curve. |
| JSX Studio | `@johnhenry/fileable`, `servable`, `hostable` | JSX → file tree with hashes, → request dispatcher, → multi-host gateway. Run requests in-page. |
| Untrusted Desk | `@johnhenry/window-algebra`, `constrain`, `safe-fragment`, `html-modules` | A tiling desk of untrusted notes: window-algebra windows (undo/redo with focus/raise kept out of history and a visible undo stack, keyboard-movable floating windows, pop-out, persistence, two-tab sync), **linked windows** (`@johnhenry/constrain/window-algebra`: a Shift-release turns a drop into a link, linked drags and resizes carry their partners, an equal-width group rule, an overlay that explains each link, Alt or a switch to bypass them), safe-fragment under a switchable profile with an XSS preset, and a strict-CSP, Trusted Types frame; the components are html-modules. The import-map and no-bundler story lives on the Import Router planet. |
| Constraint Loom | `@johnhenry/constrain` | Drag rectangles held together by recipes (`align`, `matchSize`, `adjacent`, `inside`, `centerIn`, `aspectRatio`, `span`) with their edges and gaps drawn. `simulate()` previews every drag before it commits, `explainConflict()` and simulated repairs handle an impossible layout, history gives undo/redo, and the shared `ok / outcome / reason / category` result is shown live. |
| Trio Desk | `@johnhenry/window-algebra`, `constrain`, `ecmanim` | One desk, three libraries, one result contract. Floating window-algebra windows each host a live ecmanim scene (a chart with six crowded labels, a title card, an orbit with moving labels). Constrain links the windows (equal widths, aligned tops, a gap; Shift-release to link, Alt to bypass) and places the labels inside each scene (`createTopLeftSolver` through ecmanim's placement hook, switchable against stacking and native), so dragging or resizing a window moves its partners and every scene re-lays out its labels, with the `inspectFrame` overlap and clip counts live. Scene state lives in each window's `data`, so one scrubber and Replay walk windows, links and scenes together. The `ok / outcome / reason / category` result from all three libraries is shown side by side, with a refusal you can provoke. Scenes pause when their window is off screen and run capped at 20 fps. |
| Import Router | `@johnhenry/mport` | Routing scenarios (outage, race, circuit breaker, lockfile pinning, prefer, tampered mirror, `router.import()` failover) with timelines, health and the compiled import map + lockfile, on a simulated or the real network; a no-bundler Preact + htm app in a strict-CSP frame that allows its import map only by mport's hash, with tamper controls and a CDN up/down/broken switch; mport's examples run in-page as proofs. |
| Agent Query | `@johnhenry/mcp-query`, `mcp-gate` | In-page MCP server, reactive cache inspector, policy gate with approvals, wire timeline. |
| Laya Playground | `@johnhenry/laya` | Typed questions answered by an on-device model on WebGPU. Laya plays Snake. Demo mode if no model. |
| Circuit Gallery | `@erisera-code/circuit` | Spin the hue dial: accent moves, neutrals/semantic/syntax hold. Every token, both themes, contrast. |
| Aimatey Router | `@johnhenry/aimatey-*` | One chat, three mock backends, real middleware chain, streaming, animated fallback and retry. |
| Objectify Bench | `@johnhenry/objectify` | Write a class, get a versioned CLI with JSON args, diffs, rewind and fork. A labelled in-browser emulation; the real SQLite store through the companion. |
| Letterpress Press | `@johnhenry/letterpress` | Routes as tagged template literals; a composer fires requests and highlights the literal that matched. |
| Packfile Vault | `@johnhenry/packfile` | Pack a file tree into a gzipped web bundle, inspect its sections, unpack and serve it in an iframe. |
| Tool by Code | `@johnhenry/aimatey-middleware-andbox` | A mock LLM with no tool calling writes code; the middleware extracts, adapts and runs it in a sandbox, fully traced. |
| Tensor Bench | `@johnhenry/math-plus-*` | Live-trained autograd MLP with its computation graph, FFT and filters, image kernels (CPU/WebGPU), units. |
| Grapher Cells | `@johnhenry/math-grapher` | A notebook over the real reactive-cell MCP server, with a dependency graph and an agent console. |
| Patchbay Notebook | `@johnhenry/patchbay`, `dataflow`, `window-algebra`, `andbox`, `inspectable` | A spatial notebook: cells are floating windows on a pan/zoom canvas, wires are dependencies with live run states (running, done, error, waiting, skipped, stale), code runs in a Worker and only lazy previews come back. |
| Leserve Wire | `@johnhenry/leserve` | Edit a `(request) => Response` handler, fire requests, see the raw HTTP wire. Real Node via the companion. |
| Servant Hall | `@johnhenry/servant` | Fetch-event server script with a middleware chain, HTTP and WebSocket panels, and a dispatch trace. |
| Dialback Tunnel | `@johnhenry/dialback` | The browser is the agent behind the NAT; public requests are tunnelled back down its own socket. |
| Web Shell | `@johnhenry/wsh` | Ed25519 handshake viewer, xterm PTY, QMux stream inspector, files (list/write/rename/transfer), MCP tools, trust-on-first-use host keys and session recording. Against the companion it talks to the real `@johnhenry/wsh/server` host. |
| Agent Protocols Switchboard | `@johnhenry/mcp-query` | MCP, an A2A-style task lifecycle (a labelled stand-in) and a companion probe feed one shared human-approval inbox. |
| Apple On-Device | `@johnhenry/apple-foundation-models` | Status, chat and the full API surface; live only on macOS 26 Apple Silicon with the package installed. |

The home page is an animated orrery driven by `@johnhenry/css-signals`. The whole site is themed with
[Circuit](https://opensource.johnhenry.me/circuit/) design tokens (`@erisera-code/circuit`).

## Hosting under a sub-path

The site is hash-routed and every asset is emitted relative to Vite's `base`, so it works at any path with no
server rewrites. The docs site at opensource.johnhenry.me builds it with `npm run build:subpath` (base `/orrery/`,
output `../public/orrery`). Deep links look like `/orrery/#/hashish?q=…`.

## Optional Node companion

Eight planets have a server side: Leserve, Servant, Dialback, Web Shell, Apple On-Device, Letterpress (its notes API),
Objectify (a real SQLite store) and the Agent Protocols Switchboard (an agent-card probe and a task endpoint).
They work everywhere with a clearly labelled in-page stand-in. To use the real servers on your machine:

```bash
npm run node      # http://localhost:7777, plus 7778 (leserve), 7779 (servant) and 7780 (wsh)
```

Then press **Connect to companion** on a planet, or **Connect** in Settings. The site contacts no local address before that,
because browsers ask the visitor to allow it. The connection lasts for the browser tab. Safari can't connect
from the deployed site: it blocks an https page from contacting `http://localhost`. Use Chrome there, or run the
Orrery locally with `npm run dev`. On connect, a planet reads
`GET /orrery.json` and switches to live mode when it answers. Demos live in `server/demos/*.mjs`;
a demo that fails to mount is reported in the manifest and never takes the companion down. See `server/README.md`.

## Cross-room handoffs

Planets talk to each other through a small bus (`src/bus.ts`): Math → Ecmanim (export a rotor, Julia set or graph as a Scene),
Spintax → Hashish and Chunker (generated corpora), Domable → JSX Studio (scaffold as files), HTTP Converter → Header Fields
(structured headers), Tensor Bench and Form Lab → Data Plot Studio (a loss curve, an array of rows). Every planet is deep-linkable (`#/<planet>?k=v`) with a copy-link button, ⌘K jumps between planets,
a source drawer shows each planet's module, and the Tester Console's results appear as badges on the planets.

## What's next

[ROADMAP.md](./ROADMAP.md) is the plan from the September 2026 deep dive over every library, with a status note per item: the P0 fixes and the seven tier-1 synergies have shipped, and the level-ups per planet and the site-wide mechanisms that are still open are listed there. [PLAN.md](./PLAN.md) is the original build plan, kept as history.

## Architecture

Vite + vanilla TypeScript, no framework. `src/registry.ts` lists the planets; each planet is one module in
`src/playgrounds/` exporting a `Playground` with a `mount(host)` that returns a cleanup function.
`src/main.ts` is a hash router that sets Circuit's `--hue` per planet and lazy-loads the module.
