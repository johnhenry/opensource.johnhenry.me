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
| fileable | `fileable/` | 70° — shares with objectify: the two are near-exact duals (objectify turns a directory tree into structured data; fileable turns structured JSX into a directory tree, and fileable's own `eject` command runs objectify's exact direction) |
| servable | `servable/` | 70° — shares with fileable/objectify: servable carries a real optional peerDependency on `@johnhenry/fileable` and can mount a fileable `Dir`/`File` tree as static routes (`Group from=`) — a genuine technical link, verified in `package.json`, not just thematic |
| hostable | `hostable/` | 70° — shares with servable/fileable/objectify: hostable has a real, non-optional npm dependency on `@johnhenry/servable` (`"@johnhenry/servable": "file:../servable"`) — it re-exports most of servable's primitives directly and compiles through servable's own `compile()`. Third package in the `fileable → servable → hostable` lineage, so this hue-share chains all three. |
| andbox | `andbox/` | 95° |
| packfile | `packfile/` | 95° — shares with andbox: packfile has a real npm dependency on `@johnhenry/andbox`, whose `createVirtualModuleRegistry()` resolves JS module specifiers for packfile's `createBlobPreview()` |
| aimatey-middleware-andbox | `aimatey-middleware-andbox/` | 95° — shares with andbox/packfile: a stated peer dependency on `andbox` (its README requires `npm install andbox` separately, and calls `createSandbox()` directly) |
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
| domable | `domable/` | 13° — no genuine technical link to an existing section (no `@johnhenry/*` dependency either direction, verified in `package.json`), so it takes a new ≈15°-spaced stop splitting the 0°(tester)–25°(ai-matey) gap, the same fallback leserve used |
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
| sitefile | `sitefile/` | 35° — same fallback (no `package.json` dependency on or from any section; packfile is a devDependency for an interop test); splits the 25°(ai-matey)–45°(circuit) gap ≈10°/10° |
| sigil | `sigil/` | 270° — same fallback (no dependencies of any kind; nothing depends on it); splits the 260°(jth)–280°(ecmanim) gap ≈10°/10° |
| constrain | `constrain/` | 310° — same fallback (no `package.json` dependency on or from any family section; window-algebra and ecmanim are named only as optional companions, with no import either way); splits the 300°(raijin)–320°(math/laya-js) gap ≈10°/10° |
| iteration | `iteration/` | 330° — same fallback (no `package.json` dependency on or from any family section; ships from the math monorepo but is not a dependency of `@johnhenry/math`); splits the 320°(math/laya-js)–340°(wsh) gap ≈10°/10° |
| combinatorics | `combinatorics/` | 330° — shares with iteration: sibling package in the same monorepo, and the home of the `product`/`permutations`/`combinations` generators; also no `package.json` dependency on a family section |
| unwrap | `unwrap/` | 202° — no `package.json` dependency on or from any section, and no ordinary 20° gap left, so it splits the 195°(spintax)–208°(leserve) gap 7°/6°. Provisional: the first stop closer than 10° to its neighbours |

This table must match `src/styles/circuit-bridge.css` exactly — that file is
the source of truth for what actually renders (see `Head.astro`, which sets
`data-tool` from the first URL path segment); this table exists so the
registry can be read without digging through CSS.

The registry is a 20°-spaced grid (the arc `[122°, 219°]`, once reserved
for a closed product, is open). There are 17 grid stops with ≥20° spacing between them, and the wheel
was genuinely full at that count — no further stop was ≥20° from every
existing neighbor. Three sections added after the wheel filled (browsermesh,
fileable, css-signals) each hue-shared an existing stop instead of repacking
the whole grid tighter; see "when the registry is full" below for the policy
that produced that choice. Two more (packfile, letterpress) followed the same
hue-share policy, and one (leserve) had no existing section with a genuine
technical link to share with, so it took that policy's other stated
fallback — a new stop at ≈15° spacing instead of the grid's usual 20° —
inside the `195°–220°` gap. Four more (servable, hostable, servant, dialback)
also followed the hue-share policy: servable and hostable both join
fileable/objectify's stop (servable via a real optional peerDependency on
`@johnhenry/fileable`, hostable via a real hard dependency on
`@johnhenry/servable` — chaining the whole `fileable → servable → hostable`
lineage onto one hue), servant joins leserve/letterpress's stop (a real hard
dependency on `@johnhenry/leserve`), and dialback joins browsermesh/wsh's
stop (real optional peerDependencies on two browsermesh packages, consumed
by its own `dialback/browsermesh` transport). 18 distinct hue values total
across the family's first 25 sections — unchanged since leserve's addition,
since every section added between leserve and dialback hue-shared rather
than taken a new stop. Four more sections added together after that
(domable, hashish, http-converter, signalle) broke that streak: none of
the four carries a real `package.json` dependency (direct, dev, or
optional peer) on any existing family section in either direction, so
none had a genuine technical link to hue-share with. Each took its own new
fallback stop instead — domable, hashish, and http-converter split the
registry's three remaining 25°-wide gaps at ≈13°/12° (the same split
leserve used), and signalle, once those three gaps were spoken for, split
an ordinary 20° grid gap at ≈10°/10° instead. One more (aimatey-middleware-
andbox) followed the ordinary hue-share policy: a real, stated peer
dependency on `andbox`, so it joins andbox/packfile's stop rather than
taking a new one. 22 distinct hue values total — unchanged by this last
addition, since it shared rather than took a new stop.

Styling comes from [`@erisera-code/circuit`](https://github.com/erisera-code/circuit)
via `src/styles/circuit-bridge.css`, which maps Circuit's tokens onto Starlight's
own CSS variables. Circuit's rules hold: neutrals never rotate with the accent, and
semantic and syntax colors are fixed — only `--hue` changes per section.

### Adding a new library's docs section

Two ways content gets into `src/content/docs/<name>/`:

- **Hand-author it directly**, like most sections here (css-signals, fileable, objectify, andbox, leserve, packfile,
  letterpress, domable, hashish, http-converter, signalle, mport,
  html-modules, and most of the rest). This is the default.
- **Sync it from the library's own `docs/`** (window-algebra, constrain, browsermesh, wsh and
  ecmanim). The library repo is the source of truth for its reference pages;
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

When the hue registry has no free arc left — no candidate hue is ≥20° from
every existing stop, the spacing this table's 17 grid stops already use —
don't repack the grid. The established policy (used for browsermesh,
fileable, css-signals, packfile, letterpress, servable, hostable, servant,
and dialback) is to hue-share with an existing section that has a genuine
*technical* link to the new one, not just a thematic one, and to record that
link as a one-line comment both in `circuit-bridge.css` next to the shared
`--hue` rule and in this README's table. If no existing section has a real
technical link to share with, that's the signal to fall back to the other
stated option — relaxing grid spacing to ~15° — rather than forcing a
thematically-flimsy hue-share. leserve took that fallback: it had no real
dependency on, or wasn't depended on by, any existing section, so it took
its own new ≈15°-spaced stop instead of piggybacking on an unrelated one.
(letterpress then shared leserve's new stop, once leserve's real
devDependency made that link genuine — the fallback stop a new section
creates can itself become a future hue-share target the same way any other
stop can; servant later joined the same stop for the same reason, a real
hard dependency on `@johnhenry/leserve`.)

servable, hostable, servant, and dialback are a good illustration that a
hue-share arc isn't limited to two sections: servable and hostable both
joined fileable/objectify's 70° stop (verified via real `package.json`
dependencies, not guessed — servable's optional peerDependency on fileable,
hostable's hard dependency on servable), and dialback joined browsermesh/
wsh's 340° stop (real optional peerDependencies on `@johnhenry/
browsermesh-netway`/`@johnhenry/browsermesh-primitives`, consumed by its own
`dialback/browsermesh` transport module) — four sections now share the 70°
stop (objectify, fileable, servable, hostable), three share 208° (leserve,
letterpress, servant), and three share 340° (wsh, browsermesh, dialback);
the registry never repacked.

domable, hashish, http-converter, and signalle were added together and are
the first case where *none* of a batch of new sections had a real
technical link to share — each was checked individually (their own
`package.json` files carry no `@johnhenry/*` dependency of any kind, and
no existing section depends on any of them either), so each took its own
independent fallback stop rather than forcing a share with an unrelated
section. The registry's three remaining 25°-wide gaps (0°–25°, 45°–70°,
70°–95° — every other gap was already at the standard 20° or tighter) each
absorbed one new stop at the same ≈13°/12° split leserve used: domable at
13°, hashish at 58°, http-converter at 83°. That used up every gap wider
than 20°, so signalle — with the same "no real link" finding — had nowhere
generous left to land, and instead splits an ordinary 20° grid gap
(135°–155°) roughly in half, at 145°, a tighter ≈10°/10° squeeze than the
policy's usual ~15° target. This is a new wrinkle worth naming explicitly:
the ~15°-spacing fallback assumes a generous gap is available when it's
needed; once every such gap is claimed, a later no-link addition must
squeeze an ordinary grid gap instead, which is tighter than the fallback's
original ~15° figure but still the honest, non-repacking choice — hues
carry no rendered meaning beyond distinctness, so a ~10° gap is visually
fine, just a smaller margin for whatever fallback stop needs to land
between 135° and 155° next.

mport, window-algebra, and html-modules were added together and hit the
same situation as signalle, three times at once. Every gap in the wheel
was already 20° or less, so no candidate is ≥20° from every existing stop
(verified by computing all 22 gaps), and none of the three has a genuine
technical link to share with: no `package.json` dependency of any kind on
an existing section in either direction, and none on each other either —
their own READMEs' `## Family` sections say they compose only through a
page's import map and custom elements, never a dependency. Each therefore
splits an ordinary 20° grid gap ≈10°/10°, as signalle did, and the three
gaps were picked far apart (165°, 230°, 290°) so the new sections sit
≥60° from each other. 25 distinct hue values total. The next no-link
addition has only 20° gaps left to split: nine of them (25°–45°, 95°–115°,
115°–135°, 175°–195°, 240°–260°, 260°–280°, 300°–320°, 320°–340°,
340°–360°), after which a real repack, or a policy change, is needed.

dataflow, inspectable, and patchbay were added together (2026-10-09, built
for a spatial-notebook application) and took the same fallback. safe-fragment
had meanwhile taken 105° (95°–115°), leaving eight ordinary 20° gaps. None
of the three carries a `package.json` dependency of any kind on an existing
section, none is depended on, and they don't depend on each other: their
READMEs' `## Family` sections describe how an app composes them (andbox
holds the values, inspectable previews them, dataflow decides when cells
run, patchbay draws the canvas), not a dependency. Each splits an ordinary
20° gap ≈10°/10°, in gaps spread ≥100° from each other: inspectable 125°,
dataflow 250°, patchbay 350°. Five ordinary 20° gaps remain (25°–45°,
175°–195°, 260°–280°, 300°–320°, 320°–340°).

obfo (adopted 2026-10-10 from the unscoped `obfo`, for an application's form panes)
took the same fallback: it has no dependencies, nothing depends on it, and
its `## Family` section (signalle, dataflow) describes composition in an
app. It splits the 175°–195° gap at 185°. Four ordinary 20° gaps remain
(25°–45°, 260°–280°, 300°–320°, 320°–340°).

sitefile (adopted 2026-11-06, a new package never published under any name)
took the same fallback: it has no runtime dependencies, nothing depends on it,
and its `## Family` section (fileable, packfile) describes the file formats
they exchange. It splits the 25°–45° gap at 35°. Three ordinary 20° gaps
remain (260°–280°, 300°–320°, 320°–340°).

sigil (adopted 2026-11-07 from the unscoped `liedenticon`) took the
same fallback: it has no dependencies, nothing depends on it, and its
`## Family` section says it is a leaf. It splits the 260°–280° gap at 270°.
Two ordinary 20° gaps remain (300°–320°, 320°–340°).

constrain (2026-12, `@johnhenry/constrain` 0.1.0) took the same fallback: no
dependency on or from any family section. It splits the 300°–320° gap at 310°.
One ordinary 20° gap remains (320°–340°).

iteration and combinatorics (2026-12) took that last gap at 330°.

unwrap (2026-12, a new package never published under any name) has no
dependencies, and nothing depends on it. No 20° gap was left, so it splits one
of the four widest remaining gaps (195°–208°, 13° wide) at 202°. That is
provisional: the registry now needs a repack or a policy change before the next
section.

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
  sections (`aimatey`, `circuit`) are re-imported as `.md` too.

## Generated documentation sections

`window-algebra`, `constrain`, `ecmanim`, `browsermesh` and `wsh` take their reference pages from
each repo's `docs/` at a pinned release tag. Never edit a generated page here:
it opens with a comment naming its source repo, tag and path, and the CI job
below fails if it no longer matches.

The site-owned manifest, `scripts/docs-manifest.mjs`, decides everything the
library repo does not:

| Field | Meaning |
| --- | --- |
| `repo`, `tag` | GitHub `owner/name` and the release tag to import (`v0.3.1`, `@johnhenry/ecmanim@0.17.0`) |
| `pages` | `from` (path in the repo), `slug` (path under the section), `title`, `order` (sidebar), optional `description` |
| `pending` / `live` | listed but not generated yet; `live` means a hand-mirrored page already exists at that slug, so links to it point at the site |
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
`.nvmrc` and `engines.node` still say 24, a leftover from the previous host, and
should be raised together with the Orrery's Node 26 requirement.

## Orrery (live playground) at /orrery

`orrery/` is a self-contained Vite app that runs every library in the browser. `npm run build` builds it into
`public/orrery/` (via `npm run build:orrery`), so it ships with the site at https://opensource.johnhenry.me/orrery/.
It is hash-routed and built with `--base=/orrery/`, so no server rewrites are needed.

Six planets can also talk to an optional Node companion for real servers (leserve, servant, dialback, wsh,
letterpress, Apple on-device). Run it locally with:

```bash
npm run orrery:node     # http://localhost:7777 (+ :7778 leserve, :7779 servant)
```

then open the Orrery and its Settings page (`/orrery/#/settings`) to point it at that URL. See `orrery/README.md`
and `orrery/server/README.md`.
