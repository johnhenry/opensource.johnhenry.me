# opensource.johnhenry.me

Documentation hub for John Henry's open-source JavaScript libraries and tools.

One [Astro Starlight](https://starlight.astro.build/) site, one section per project.
It replaces the six per-tool docs subdomains that previously lived on `erisera.com`
(those are retired). Commercial products remain at [erisera.com](https://erisera.com).

## Structure

Each project gets a directory under `src/content/docs/`, and the sidebar
autogenerates from it. The first path segment also selects the section's accent
hue (see `src/styles/circuit-bridge.css`).

| Section | Directory | Hue |
|---|---|---|
| tester | `tester/` | 0° |
| aimatey | `aimatey/` | 25° (family default — see `circuit-bridge.css`) |
| Circuit | `circuit/` | 45° |
| objectify | `objectify/` | 70° |
| fileable | `fileable/` | 70° — shares with objectify. The pairing was made when objectify was described as turning a directory tree into structured data; objectify actually turns TypeScript or Python classes into versioned command-line tools backed by SQLite (see `objectify/`), so the two have no technical link |
| servable | `servable/` | 70° — shares with fileable/objectify: servable carries a real optional peerDependency on `@johnhenry/fileable` and can mount a fileable `Dir`/`File` tree as static routes (`Group from=`) — a genuine technical link, verified in `package.json`, not just thematic |
| hostable | `hostable/` | 70° — shares with servable/fileable/objectify: hostable has a real, non-optional npm dependency on `@johnhenry/servable` (`"@johnhenry/servable": "file:../servable"`) — it re-exports most of servable's primitives directly and compiles through servable's own `compile()`. Third package in the `fileable → servable → hostable` lineage, so this hue-share chains all three. |
| andbox | `andbox/` | 95° |
| packfile | `packfile/` | 95° — shares with andbox: packfile has a real npm dependency on `@johnhenry/andbox`, whose `createVirtualModuleRegistry()` resolves JS module specifiers for packfile's `createBlobPreview()` |
| aimatey-middleware-andbox | `aimatey-middleware-andbox/` | 95° — shares with andbox/packfile: a peer dependency on `@johnhenry/andbox` (installed separately with `npm install @johnhenry/andbox`; it calls `createSandbox()` directly) |
| Optical Artifact Transport | `oat/` | 115° |
| isomorphic-jj | `isomorphic-jj/` | 135° |
| temporals | `temporals/` | 155° |
| css-signals | `css-signals/` | 155° — shares with temporals: both are built on the Temporal API (temporals turns it into lazy sequences/ranges/recurrence rules; css-signals' `date()` source reads Temporal to publish the current time in any IANA zone as CSS custom properties) |
| semantic-chunker | `semantic-chunker/` | 175° |
| spintax | `spintax/` | 195° |
| leserve | `leserve/` | 208° — no genuine technical link to an existing section (its only dependencies are non-family packages), so it takes the ≈15°-spacing fallback in the former 195°–220° gap instead of a flimsy share |
| letterpress | `letterpress/` | 208° — shares with leserve: letterpress carries an explicit devDependency on `@johnhenry/leserve`, and its own usage examples run entirely through leserve's `serve()` |
| servant | `servant/` | 208° — shares with leserve/letterpress: servant has a real, non-optional npm dependency on `@johnhenry/leserve` (its `toWebRequest()` conversion, from `@johnhenry/leserve/node-request`), and was extracted from leserve's own `controls.mjs`/`event.mjs` in the first place |
| http-fields | `http-fields/` | 220° |
| Agent Query (mcp-query, a2a-query, acp-query, mcp-gate) | `agent-query/` | 240° |
| jth | `jth/` | 260° |
| ecmanim | `ecmanim/` | 280° |
| raijin | `raijin/` | 300° |
| Math (`@johnhenry/math`, math-plus, math-grapher) | `math/` | 320° |
| laya-js | `laya-js/` | 320° — shares with Math: `@johnhenry/laya` has a real, non-optional npm dependency on `@johnhenry/math-plus-safetensors` (every checkpoint is read through its `openSafetensors`), and `@johnhenry/tensor-backend` mirrors `math-plus-tensor-core`'s dtype names and `HostTensor` layout |
| wsh | `wsh/` | 340° |
| browsermesh | `browsermesh/` | 340° — shares with wsh: browsermesh-netway's `GatewayBackend` is a real wsh-proxied backend, not just a thematic pairing |
| dialback | `dialback/` | 340° — shares with browsermesh/wsh: dialback carries real optional peerDependencies on `@johnhenry/browsermesh-netway` and `@johnhenry/browsermesh-primitives`, consumed by its own dedicated `dialback/browsermesh` transport module (per-agent Ed25519 identity in place of a shared secret) — a genuine technical link, not just thematic |
| domable | `domable/` | 13° — no genuine technical link to an existing section (no `@johnhenry/*` dependency either direction, verified in `package.json`), so it takes a new ≈15°-spaced stop splitting the 0°(tester)–25°(aimatey) gap, the same fallback leserve used |
| hashish | `hashish/` | 58° — same fallback as domable, no real dependency either direction; splits the 45°(Circuit)–70°(objectify) gap |
| http-converter | `http-converter/` | 83° — same fallback; splits the 70°(objectify)–95°(andbox) gap |
| signalle | `signalle/` | 145° — same fallback, but the registry's three remaining 25°-wide gaps were already claimed by domable/hashish/http-converter above, so signalle instead splits an ordinary 20° grid gap (135°(isomorphic-jj)–155°(temporals)) roughly in half — a tighter ≈10°/10° squeeze than the other three's ≈13°/12° |
| html-modules | `html-modules/` | 165° — same fallback as signalle: no real dependency either direction (on any existing section, or on mport/window-algebra, added with it); splits the ordinary 20° 155°(temporals/css-signals)–175°(semantic-chunker) gap ≈10°/10° |
| mport | `mport/` | 230° — same fallback; splits the 220°(http-fields)–240°(agent-query) gap ≈10°/10° |
| window-algebra | `window-algebra/` | 290° — same fallback; splits the 280°(ecmanim)–300°(raijin) gap ≈10°/10° |
| inspectable | `inspectable/` | 125° — same fallback (no `package.json` dependency on, from, or among the three sections added with it); splits the 115°(oat)–135°(isomorphic-jj) gap ≈10°/10° |
| dataflow | `dataflow/` | 250° — same fallback; splits the 240°(agent-query)–260°(jth) gap ≈10°/10° |
| patchbay | `patchbay/` | 350° — same fallback; splits the 340°(wsh/browsermesh/dialback)–360°(tester, 0°) gap ≈10°/10° |
| obfo | `obfo/` | 185° — same fallback (no `package.json` dependency on or from any section); splits the 175°(semantic-chunker)–195°(spintax) gap ≈10°/10° |
| sitefile | `sitefile/` | 35° — same fallback (no `package.json` dependency on or from any section; packfile is a devDependency for an interop test); splits the 25°(aimatey)–45°(circuit) gap ≈10°/10° |
| sigil | `sigil/` | 270° — same fallback (no dependencies of any kind; nothing depends on it); splits the 260°(jth)–280°(ecmanim) gap ≈10°/10° |
| constrain | `constrain/` | 310° — same fallback (no `package.json` dependency on or from any family section; window-algebra and ecmanim are named only as optional companions, with no import either way); splits the 300°(raijin)–320°(math/laya-js) gap ≈10°/10° |
| iteration | `iteration/` | 330° — same fallback (no `package.json` dependency on or from any family section; ships from the math monorepo but is not a dependency of `@johnhenry/math`); splits the 320°(math/laya-js)–340°(wsh) gap ≈10°/10° |
| combinatorics | `combinatorics/` | 330° — shares with iteration: sibling package in the same monorepo, and the home of the `product`/`permutations`/`combinations` generators; also no `package.json` dependency on a family section |
| unwrap | `unwrap/` | 202° |
| svgvs | `svgvs/` | 0° |
| apple-foundation-models | `apple-foundation-models/` | 25° — shares with aimatey |
| safe-fragment | `safe-fragment/` | 105° |
| domkit | `domkit/` | 13° — shares with domable |
| canvas-fx | `canvas-fx/` | 13° — shares with domkit |
| data-plot | `data-plot/` | 13° — shares with domkit |
| webwire | `webwire/` | 208° — shares with leserve |

This table must match `src/styles/circuit-bridge.css` exactly
(`scripts/hue.test.mjs` checks it) — that file is
the source of truth for what actually renders (see `Head.astro`, which sets
`data-tool` from the first URL path segment); this table exists so the
registry can be read without digging through CSS.

The reasons in the table that mention gaps, splits, shares and fallbacks come
from the rule used before 2026-12-22. They are history, not guidance. The rule
is now [Choosing a section's hue](#choosing-a-sections-hue).

Styling comes from [`@erisera-code/circuit`](https://github.com/erisera-code/circuit)
via `src/styles/circuit-bridge.css`, which maps Circuit's tokens onto Starlight's
own CSS variables. Circuit's rules hold: neutrals never rotate with the accent, and
semantic and syntax colors are fixed — only `--hue` changes per section.

### Adding a new library's docs section

Three ways content gets into `src/content/docs/<name>/`:

- **Hand-author it directly**, like most sections here (css-signals, fileable, objectify, andbox, leserve, packfile,
  letterpress, domable, hashish, http-converter, signalle, mport,
  html-modules, and most of the rest). This is the default.
- **Sync it from the library's own `docs/`** (window-algebra, constrain, ecmanim, browsermesh, wsh,
  iteration, combinatorics and unwrap). The library repo is the source of truth for its reference pages;
  the site generates them from a **release tag**, so a page cannot drift
  from what shipped. See "Generated documentation sections" below.
- **Legacy per-site import** (`node scripts/port-docs.mjs --legacy`, needs
  `PROJECTS=<dir>` laid out as `<org>/<repo>`; no default path): copies a
  library's own Starlight site. Only `aimatey` and `circuit` still use it.
  `andbox` and `objectify` were removed on 2026-08-26 when their upstream
  `docs-site` branches went dead, and ecmanim's own `website/` is retired in
  favour of this site. Do not add new entries.

  Decision rule: a library with maintained `docs/` gets a manifest entry;
  one without is hand-authored.

### Choosing a section's hue

```bash
npm run hue -- <section>
```

Add the line it prints to `src/styles/circuit-bridge.css`, and a row to the
table above.

1. **Sections share hues.** The stops in `scripts/hue.mjs` are the only hues in
   use, and the list does not grow. Two sections with the same hue need no link
   between them.
2. **A new section takes the least-used stop.** If several are tied, it takes
   the one furthest from the hues of its two neighbours in the sidebar, so the
   colour changes when you move to the next section.
3. **A section keeps its hue.** Adding one never moves another.

`npm test` fails when a section has no hue, or one that is not on the list.

This works because a reader sees one section's hue at a time, and a hue carries
no meaning. The rule before this wanted every hue to be distinct, or shared only
with a package-level link. It ran out of room at the 35th hue
([#119](https://github.com/johnhenry/opensource.johnhenry.me/issues/119)).

A planet in the Orrery has its own `hue` in `orrery/src/registry.ts`. It may use
its section's hue, but does not have to.

### Install blocks and package versions

Library pages render their install block with `src/components/Install.astro`
(`<Install pkg="@johnhenry/safe-fragment" />`, in an `.mdx` page) rather than a
hand-written `npm install` fence. It renders tabs for npm, JSR (only when every
listed package is on JSR) and CDN (only for packages that run in a browser), from
`src/data/package-versions.json`. Props: `peers` adds third-party packages to the
npm command, `global` makes it `npm install -g` with no JSR/CDN tab, `dev` adds
`--save-dev`. The family page `/browser/` (`src/content/docs/browser.mdx`) renders
the browser-support table from the same file.

- **New package:** add an entry to `packages` with `section`, `status`
  (`ready` / `partial` / `node`), `summary` (why), and for partial packages
  `entries` (browser entry points to map) and `nodeEntries`.
- **After a release:** `npm run sync:versions` refreshes npm/JSR versions and
  regenerates each raw-CDN import map (crawling the package's module graph on
  jsDelivr, so dependency entries are included) and the esm.sh URLs. Then
  `npm run verify:cdn` loads every snippet a page renders in headless Chromium
  and records the result under `verified`. The CDN tab appears only for a
  package set whose exact versions passed, so a bump hides it until verified.
  `verify:cdn` uses an installed Playwright, falling back to the Orrery's.
- Put `<Install>` and components only in site-owned pages (the manifest's
  `siteOwned` list). Generated pages are plain `.md`, and the legacy-imported
  section `aimatey` is re-imported as `.md` too (`circuit`'s pages are `.mdx`).
- The `aimatey` and `circuit` pages were corrected in this repo in 2026-12 and
  their upstream docs do not have those corrections yet. A legacy re-import
  would overwrite them: port the edits upstream first.

## Generated documentation sections

`window-algebra`, `constrain`, `ecmanim`, `browsermesh`, `wsh`, `iteration`, `combinatorics` and `unwrap` take their reference pages from
each repo's `docs/` at a pinned release tag. Never edit a generated page here:
it opens with a comment naming its source repo, tag and path, and the CI job
below fails if it no longer matches.

The site-owned manifest, `scripts/docs-manifest.mjs`, decides everything the
library repo does not:

| Field | Meaning |
| --- | --- |
| `repo`, `tag` | GitHub `owner/name` and the release tag to import (`v0.3.1`, `@johnhenry/ecmanim@0.17.0`), or a full commit id |
| `pages` | `from` (path in the repo), `slug` (path under the section), `title`, `order` (sidebar), optional `description`. `ref` (a full commit id) with `refTag` (the section's `tag`, repeated) takes one page from a later commit; the sync fails when the two tags differ, so remove both at the next release |
| `pending` / `live` | listed but not generated yet; `live` means a hand-mirrored page already exists at that slug, so links to it point at the site |
| `files` | files served as they are under the section (`from`, `to`), such as a library's `llms.txt`; the copy lives in `public/<section>/` and `--check` compares it too. `ref` names a full commit id to read a file from while the pinned tag does not have it; once the tag has it, the sync fails until `ref` is removed |
| `siteOwned` | pages that exist only here (landing page, getting started with `<Install>`, short topic pages); the sync never touches them |
| `strict` | when `true`, `--check` also fails on any page that is neither generated nor site-owned |

What the sync does to each page: adds the frontmatter from the manifest, drops
the source's `# H1`, breadcrumb line and `## Contents` list (Starlight renders
its own), and rewrites relative links. A link to another imported page becomes
a site URL (anchors kept); a link to anything else in the repo becomes a
GitHub URL at the tag; a link whose target does not exist at the tag, or leaves
the repo, stops the run, so upstream link rot is not imported. Code fences and
inline code are left alone. Sources are fetched with
`git clone --depth 1 --branch <tag>` from GitHub; no local checkout is read.

```sh
npm run port:docs                        # regenerate every enabled page
node scripts/port-docs.mjs --only=constrain   # one section
npm run check:docs-sync                  # CI check: fail if committed pages drift
```

Workflow after a library release:

1. Bump the section's `tag` in `scripts/docs-manifest.mjs`; add, rename or
   enable pages (`pending` off) if the library's `docs/` changed shape.
2. `npm run port:docs`, review the diff, then `npm run sync:versions` and
   `npm run verify:cdn`.
3. `npm run build`, `npm run check:links`, `npm test`; commit the manifest and
   the regenerated pages together.

`.github/workflows/docs-sync.yml` runs `npm run check:docs-sync` on every PR
and push that touches the importer, the manifest or the docs; it needs no
secrets. Removing a page from the manifest deletes its generated file on the
next `port:docs`; hand-written files are never deleted.

Every section is `strict`: every page under them is either generated from
the pinned tag or listed in `siteOwned`, so a hand-edited or forgotten page fails
`check:docs-sync`. A source page's own frontmatter is dropped; its `description` is
used when the manifest gives none. Absolute GitHub links to a page that this site
also generates (for example the shared contract in Constrain's docs) become site
links.

**browsermesh** is a monorepo whose packages are tagged separately
(`@johnhenry/browsermesh-<pkg>@<version>`), and one release run tags every
published package at the same commit, so any of those tags names the same docs.
The section pins the newest package tag at sync time (currently
`@johnhenry/browsermesh-core@0.14.2`). Bump it after each browsermesh "version
packages" merge: pick the newest `@johnhenry/browsermesh-*` tag
(`git ls-remote --tags https://github.com/johnhenry/browsermesh | grep browsermesh-`),
edit `tag` in the manifest, run `npm run port:docs`, then `npm run sync:versions`.
Its guide pages keep the old site slugs (`tutorial`, `primitives`, `pod`, ...), so
URLs and anchors did not change; `index` stays site-owned and lists the pages.

**wsh** pins its own release tag (`v<version>`; currently `v0.67.3`). wsh publishes
to npm on every push to `main` and the workflow tags the release, so the pin names
a version that is on npm. Bump it after a release that changes the docs: pick the
newest tag (`git ls-remote --tags https://github.com/johnhenry/wsh | grep -v rust-`),
edit `tag` in the manifest, run `npm run port:docs`, then `npm run sync:versions`.
The section is generated from `docs/guide/*`, `docs/reference/*`, `docs/api/*`, the
nine `spec/*.md` pages, `COMPATIBILITY.md` and `examples/README.md`. The old guide
pages keep their slugs (`tutorial` is the repo's getting-started, `guide` is
sessions-and-keys; `server`, `hosts`, `gateway`, `rust` are unchanged), and
`handshake-by-hand` is new. `api` is now the generated API index. Headings that
moved between pages are mapped in `src/components/Head.astro` (a server redirect
cannot carry a fragment). `index` stays site-owned.

When a generated page is renamed or removed, add an entry to `redirects` in
`astro.config.mjs` so old links keep working (`/constrain/models-and-lifecycle/`,
`/constrain/relationships-and-recipes/` and `/ecmanim/guides/render-service/` are
examples).

A section serves an `llms.txt` when its library has one: the file belongs in the
library's repo, beside the tests that run its code, and the site only copies it.
Today that is ecmanim (`/ecmanim/llms.txt`). For another library, add the file
there first, then a `files` entry here.

## Status page at /status/

`src/pages/status.astro` is one plain HTML table with a row per package in
`src/data/package-versions.json`: npm version, last publish date, repo, CI state
on the default branch, open issues, open pull requests and the age of the oldest
one. CI, issue and pull request figures are per repository.

The table is a snapshot taken when the site builds (`src/lib/fleet-status.mjs`).
Versions, dates and repo names come from the npm registry; the rest comes from
GitHub's GraphQL API and needs `GITHUB_TOKEN` or `GH_TOKEN`. Anything that
cannot be fetched shows as "n/a" and does not fail the build. Each row's "check
latest" link gets that package's live npm version in the browser.

To refresh the whole table, run `npm run status:publish`, which starts the Deploy
workflow on `main` with the `gh` CLI. Every merge to `main` refreshes it too.
There is no scheduled refresh.

## Develop

```sh
npm install
npm run dev      # local dev server
npm run build    # static build to dist/
```

## Deploy

Merges to `main` are built and deployed by `.github/workflows/deploy.yml`, which
runs on a self-hosted runner carrying the `opensource-deploy` label. The job runs
`npm ci`, `npm run build` and `npm run check:links`, then uploads `dist/` as a
production deployment of the `opensource` Cellar Pages project, and finally
checks that https://opensource.johnhenry.me/ returns 200. It runs on `push` to
`main` only (never `pull_request`), because the runner holds the deploy
credential; it can also be started by hand with `workflow_dispatch`.

The deploy endpoint and its scoped API key live in the runner's environment, not
in the repository or the workflow file. A broken build fails the job before
anything is uploaded, so the live site keeps serving the previous deployment.

The site is static. CI builds it on Node 26 (see `deploy.yml`); `.node-version`,
`.nvmrc` and `engines.node` say 26 too, like the Orrery's own requirement.

## Orrery (live playground) at /orrery

`orrery/` is a self-contained Vite app that runs every library in the browser. `npm run build` builds it into
`public/orrery/` (via `npm run build:orrery`), so it ships with the site at https://opensource.johnhenry.me/orrery/.
It is hash-routed and built with `--base=/orrery/`, so no server rewrites are needed.

Docs sections and planets link to each other from one list: each planet's `pkg` and `secondaryPkgs` in
`orrery/src/registry.ts`. A planet's header links to the docs of every package listed, and the index page of each of those
sections links back to the planet. `planet: <id>` in a page's frontmatter picks the main planet, on any page.
`scripts/orrery-links.test.mjs` fails when a planet uses a package it doesn't list, or a section has no planet and isn't
marked as having none.

Eight planets can also talk to an optional Node companion for real servers (leserve, servant, dialback, wsh,
letterpress, objectify, the agent protocols switchboard and Apple on-device). Run it locally with:

```bash
npm run orrery:node     # http://localhost:7777 (+ :7778 leserve, :7779 servant)
```

then open the Orrery and its Settings page (`/orrery/#/settings`) and press Connect (or Connect to companion on a planet). It never contacts the
companion on its own. See `orrery/README.md`
and `orrery/server/README.md`.
