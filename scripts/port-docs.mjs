#!/usr/bin/env node
// Docs importer for the per-library sections of this site.
//
// Two kinds of source:
//
//  - Tag-pinned sync (default; window-algebra, constrain, ecmanim). Each
//    library's reference pages are generated from its own `docs/` at a
//    release tag, fetched from GitHub with a shallow clone. Which pages, their
//    titles and order, and which pages stay site-owned live in
//    scripts/docs-manifest.mjs. `--check` regenerates in memory and fails if
//    any committed page differs (the CI job). No local checkout is read.
//
//  - Legacy per-site import (`--legacy`; aimatey, circuit). Starlight-to-
//    Starlight copy from a local checkout. Needs PROJECTS=<dir> set
//    explicitly, laid out as <org>/<repo>; there is no default path.
//
// Source docs are plain Markdown for a repo viewer, so the sync adds the
// frontmatter, drops the H1 and breadcrumb line the site already renders,
// and rewrites relative links to site URLs (or to the repo at the tag when
// the target is not a site page).

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SYNCED } from './docs-manifest.mjs';

const SITE_ROOT = path.resolve(import.meta.dirname, '..');
const DOCS_ROOT = path.join(SITE_ROOT, 'src/content/docs');
// Legacy sources read a local checkout under $PROJECTS (<org>/<repo>). No default:
// an unset PROJECTS must fail, not silently read someone's home directory.
const PROJECTS = process.env.PROJECTS ?? '';

/**
 * `git` source: read from a ref so a busy working tree is never touched.
 * `dir` source: copy from a checked-out path.
 */
const LEGACY_SOURCES = [
  {
    section: 'aimatey',
    repo: path.join(PROJECTS, '@johnhenry/aimatey'),
    ref: 'origin/main',
    subdir: 'packages/aimatey-docs/src/content/docs',
    // Generated TypeDoc pages; regenerating them needs the whole monorepo
    // built, so the API reference is deliberately out of this pass.
    exclude: (p) => p.startsWith('reference/'),
    // Owned by this site: the section's identity label and its Orrery planet.
    frontmatter: { title: '"aimatey"', planet: 'aimatey' },
    // The api/index.md dead-link patch that used to live here was retired
    // 2026-08-26: ai.matey PR #34 fixed those links properly upstream.
  },
  // ecmanim moved to the tag-pinned sync (docs-manifest.mjs) with the
  // retirement of its own website/; its landing page is now site-owned.
  // andbox and objectify were removed from SOURCES 2026-08-26: both ported
  // from dead `docs-site` branches that will never update again, so every
  // site-side improvement was accreting as another patch here. Their
  // sections are now hand-maintained in this repo like the other
  // hand-authored sections; the final ported content is committed history.
  {
    section: 'circuit',
    repo: path.join(PROJECTS, '@erisera-code/circuit'),
    ref: 'origin/main',
    subdir: 'docs/src/content/docs',
    frontmatter: { title: 'circuit', planet: 'circuit' },
  },
];

// Paths that stay at the site root rather than moving under a section:
// assets mirrored from npm packages by sync-circuit-assets.mjs.
const SHARED_ROOTS = ['/src/', '/ecmanim-dist/'];

/**
 * Each source site was its own root, so a root-absolute path meant "this
 * site". Here it has to mean "this section". Covers markdown links and the
 * HTML src/srcset/href attributes the pages also use — the ecmanim logo is
 * an <img>, not a markdown image, and would silently 404 otherwise.
 *
 * src/href/srcset are matched with either quote style — a source site is
 * under no obligation to use double quotes, and a single-quoted attribute
 * passing through unrewritten would silently keep pointing at the old
 * site's root.
 */
export function rewritePaths(body, section) {
  const prefix = (href) =>
    href.startsWith('//') || SHARED_ROOTS.some((r) => href.startsWith(r))
      ? null
      : `/${section}${href}`;

  return body
    .replace(/\]\((\/[^)\s]*)\)/g, (whole, href) => {
      const next = prefix(href);
      return next ? `](${next})` : whole;
    })
    .replace(/\b(src|href)=(?:"(\/[^"]*)"|'(\/[^']*)')/g, (whole, attr, dq, sq) => {
      const quote = dq !== undefined ? '"' : "'";
      const href = dq !== undefined ? dq : sq;
      const next = prefix(href);
      return next ? `${attr}=${quote}${next}${quote}` : whole;
    })
    .replace(/\bsrcset=(?:"([^"]*)"|'([^']*)')/g, (whole, dq, sq) => {
      const quote = dq !== undefined ? '"' : "'";
      const value = dq !== undefined ? dq : sq;
      // A candidate is `url` or `url descriptor` (e.g. `/img-2x.png 2x`); each
      // one is a separate URL and must be rewritten independently, not just
      // the first, or later candidates 404 post-port.
      const rewritten = value
        .split(',')
        .map((candidate) => {
          const trimmed = candidate.trim();
          const spaceIdx = trimmed.search(/\s/);
          const url = spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx);
          const descriptor = spaceIdx === -1 ? '' : trimmed.slice(spaceIdx);
          if (!url.startsWith('/')) return trimmed;
          const next = prefix(url);
          return next ? `${next}${descriptor}` : trimmed;
        })
        .join(', ');
      return `srcset=${quote}${rewritten}${quote}`;
    });
}

/**
 * A section's index page becomes that section's landing page. Source index
 * pages often use `template: splash`, which suppresses the sidebar — wrong
 * for a section inside a larger site, so it's dropped along with the hero
 * block that only renders under it.
 */
export function normalizeIndex(raw) {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return raw;
  const [, frontmatter, body] = match;
  const cleaned = frontmatter
    .split('\n')
    .filter((line) => !/^template:\s*splash\s*$/.test(line))
    .join('\n')
    .replace(/^hero:\n(?:(?:[ \t]+.*)?\n?)*/m, '');
  return `---\n${cleaned.trimEnd()}\n---\n${body}`;
}

/**
 * Sets frontmatter keys on a page: replaces the line of a key that exists,
 * appends one that does not. Values are written verbatim (pass quotes if the
 * YAML needs them). Used for the few keys this site owns on a ported index
 * page (`planet:` links the page to its Orrery planet; the title carries the
 * section's identity label) so a re-import does not clobber them.
 */
export function setFrontmatter(raw, entries) {
  const match = raw.match(/^---\n([\s\S]*?)\n---(\n?[\s\S]*)$/);
  if (!match) return raw;
  const [, frontmatter, rest] = match;
  const lines = frontmatter.split('\n');
  for (const [key, value] of Object.entries(entries)) {
    const i = lines.findIndex((l) => l.startsWith(`${key}:`));
    if (i >= 0) lines[i] = `${key}: ${value}`;
    else lines.push(`${key}: ${value}`);
  }
  return `---\n${lines.join('\n')}\n---${rest}`;
}

function listFiles(repo, ref, subdir) {
  const out = execFileSync('git', ['ls-tree', '-r', '--name-only', ref, subdir], {
    cwd: repo,
    encoding: 'utf8',
  });
  return out.split('\n').filter((p) => /\.mdx?$/.test(p));
}

const PUBLIC_ROOT = path.join(SITE_ROOT, 'public');

/** Copies a source site's public assets under public/<section>/, matching the path rewrite. */
function copyAssets(repo, ref, assetDir, section) {
  const files = execFileSync('git', ['ls-tree', '-r', '--name-only', ref, assetDir], {
    cwd: repo,
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean);

  for (const file of files) {
    const target = path.join(PUBLIC_ROOT, section, path.relative(path.dirname(assetDir), file));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(
      target,
      execFileSync('git', ['show', `${ref}:${file}`], {
        cwd: repo,
        maxBuffer: 128 * 1024 * 1024,
      })
    );
  }
  return files.length;
}

// Everything below is guarded so importing this module (e.g. from tests, to
// exercise the pure functions above in isolation) never touches the
// filesystem or runs the destructive rmSync calls — only running the file
// directly does.
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
function legacyMain() {
  if (!PROJECTS) {
    console.error('--legacy needs PROJECTS=<dir> (a directory laid out as <org>/<repo>); there is no default.');
    process.exit(1);
  }
  // Validate every source before touching anything. The per-section rmSync
  // below is destructive, so a single bad entry (a moved repo, a deleted
  // branch) must fail the whole run up front — not after earlier sections have
  // already been wiped. A missing cwd makes execFileSync throw ENOENT with a
  // message indistinguishable from "git is not installed", which is how a
  // stale repo path once deleted 29 pages and then lied about why.
  const problems = [];
  for (const { section, repo, ref, subdir } of LEGACY_SOURCES) {
    if (!fs.existsSync(repo)) {
      problems.push(`${section}: repo path does not exist: ${repo}`);
      continue;
    }
    try {
      listFiles(repo, ref, subdir);
    } catch (err) {
      problems.push(`${section}: git ls-tree ${ref} ${subdir} failed in ${repo}: ${err.message}`);
    }
  }
  if (problems.length) {
    console.error('Refusing to run — fix these LEGACY_SOURCES entries first:\n');
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }

  let total = 0;
  let patchesApplied = 0;
  let assetCount = 0;
  for (const { section, repo, ref, subdir, exclude, patches, assets, frontmatter } of LEGACY_SOURCES) {
    const dest = path.join(DOCS_ROOT, section);
    fs.rmSync(dest, { recursive: true, force: true });

    if (assets) assetCount += copyAssets(repo, ref, assets, section);

    const files = listFiles(repo, ref, subdir);
    let count = 0;

    for (const file of files) {
      const rel = path.relative(subdir, file);
      if (exclude?.(rel)) continue;

      const raw = execFileSync('git', ['show', `${ref}:${file}`], {
        cwd: repo,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      });

      const isIndex = rel === 'index.md' || rel === 'index.mdx';
      let staged = isIndex ? normalizeIndex(raw) : raw;
      if (isIndex && frontmatter) staged = setFrontmatter(staged, frontmatter);

      // Patches repair links that were already broken upstream, so they run
      // before the section prefix is applied and fail loudly if the upstream
      // text they target has changed.
      for (const patch of patches ?? []) {
        if (patch.file !== rel) continue;
        if (!patch.find.test(staged)) {
          throw new Error(
            `Patch for ${section}/${rel} did not match — upstream content changed, re-check it.`
          );
        }
        staged = staged.replace(patch.find, patch.replace);
        patchesApplied += 1;
      }

      const content = rewritePaths(staged, section);

      const target = path.join(dest, rel);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
      count += 1;
    }

    console.log(`${section.padEnd(10)} ${String(count).padStart(3)} pages  (${ref})`);
    total += count;
  }

  console.log(
    `\n${total} pages imported, ${assetCount} asset(s) copied, ` +
      `${patchesApplied} upstream link fix(es) applied.`
  );
}

// ---------------------------------------------------------------------------
// Tag-pinned sync
// ---------------------------------------------------------------------------

const GENERATED_MARK = 'Generated by scripts/port-docs.mjs';

/** Clone base; tests point it at a local directory of bare/non-bare repos. */
const gitBase = () => process.env.PORT_DOCS_GIT_BASE ?? 'https://github.com';

/** Shallow-clones `repo` at `tag` (or at a full commit id) into a fresh temp dir and returns its path. */
export function fetchTag(repo, tag, base = gitBase()) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'port-docs-'));
  const git = (...args) => execFileSync('git', ['-c', 'advice.detachedHead=false', ...args], { stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8' });
  const url = `${base}/${repo}.git`;
  try {
    if (/^[0-9a-f]{40}$/.test(tag)) { // `clone --branch` takes no commit id
      git('init', '--quiet', dir);
      git('-C', dir, 'fetch', '--quiet', '--depth', '1', url, tag);
      git('-C', dir, 'checkout', '--quiet', 'FETCH_HEAD');
    } else {
      git('clone', '--quiet', '--depth', '1', '--branch', tag, url, dir);
    }
  } catch (err) {
    fs.rmSync(dir, { recursive: true, force: true });
    throw new Error(`could not fetch ${repo} at tag ${tag}: ${(err.stderr || err.message).trim()}`);
  }
  return dir;
}

/** The bytes of one file of `repo` at a commit id (a tag clone does not have it). */
export function fetchFileAt(repo, commit, file, base = gitBase()) {
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`${repo}: ref must be a full commit id, not ${commit}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'port-docs-'));
  const git = (...args) => execFileSync('git', ['-C', dir, ...args], { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
  try {
    git('init', '--quiet');
    git('fetch', '--quiet', '--depth', '1', `${base}/${repo}.git`, commit);
    return git('show', `FETCH_HEAD:${file}`);
  } catch (err) {
    throw new Error(`could not read ${file} of ${repo} at ${commit}: ${String(err.stderr || err.message).trim()}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Site URL of a section page: `api/index` -> `/sec/api/`, `x` -> `/sec/x/`. */
export function pageUrl(section, slug) {
  const clean = slug === 'index' ? '' : slug.replace(/(^|\/)index$/, '$1');
  return `/${section}/${clean}${clean && !clean.endsWith('/') ? '/' : ''}`;
}

/**
 * Rewrites relative links in a source page. `map` is source path -> site URL
 * for every enabled page. Anything else that exists in the repo points at
 * GitHub at the tag; a link whose target is missing is an error (reported by
 * the caller), so upstream link rot cannot be imported silently.
 */
export function rewriteRelativeLinks(body, { from, map, repo, tag, exists, isDir, problems }) {
  const repoUrl = `https://github.com/${repo}`;
  const resolve = (href) => {
    const m = href.match(/^([^#?]*)([?#].*)?$/);
    const [, rawPath, rest = ''] = m;
    if (!rawPath) return null; // pure anchor
    const target = path.posix
      .normalize(path.posix.join(path.posix.dirname(from), rawPath))
      .replace(/(.)\/$/, '$1');
    if (target.startsWith('..')) {
      problems.push(`${from}: link leaves the repository: ${href}`);
      return null;
    }
    const anchor = rest.startsWith('#') ? rest : '';
    if (map.has(target)) return map.get(target) + anchor;
    if (!exists(target)) {
      problems.push(`${from}: link target does not exist at ${tag}: ${href}`);
      return null;
    }
    const kind = isDir(target) ? 'tree' : 'blob';
    return `${repoUrl}/${kind}/${encodeURIComponent(tag).replace(/%40/g, '@').replace(/%2F/g, '/')}/${target}${rest}`;
  };

  let inFence = false;
  const out = body
    .split('\n')
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
      if (inFence) return line;
      const fix = (href) =>
        /^([a-z][a-z0-9+.-]*:|\/\/|#|\/)/i.test(href) ? href : (resolve(href) ?? href);
      // Inline code is text, not a link: `MIGRATIONS[n](state)` must survive.
      const spans = [];
      const masked = line.replace(/(`+)[^`]*?\1/g, (m) => `\u0000${spans.push(m) - 1}\u0000`);
      return masked
        .replace(/(\]\()(<?)([^)\s>]+)(>?)((?:\s+"[^"]*")?\))/g, (_, a, lt, href, gt, c) => `${a}${lt}${fix(href)}${gt}${c}`)
        .replace(/^(\s*\[[^\]]+\]:\s*)(\S+)/, (_, a, href) => `${a}${fix(href)}`)
        .replace(/\u0000(\d+)\u0000/g, (_, i) => spans[Number(i)]);
    })
    .join('\n');
  return out;
}

/** Removes the leading H1, the `[Parent](...) › Title` breadcrumb and a `## Contents` list; the site renders its own. */
export function stripLeadHeading(raw) {
  let body = raw.replace(/^﻿/, '');
  // The H1 may follow HTML comments (a "generated by" banner): keep those, drop the heading.
  body = body.replace(/^(\s*(?:<!--[\s\S]*?-->\s*)*)# .*\n+/, '$1');
  body = body.replace(/^\[[^\]\n]*\]\([^)\n]*\) › [^\n]*\n+/, '');
  // A hand-kept on-page table of contents; Starlight renders its own.
  body = body.replace(/^## Contents\n+(?:[-*] .*\n)+\n*/m, '');
  return body;
}

const yaml = (v) => JSON.stringify(v);

/**
 * Absolute GitHub links to a page that this site also generates (a sibling
 * library's docs pointing at, say, Constrain's shared contract) become site
 * links. Keys are `<owner/repo>/<path in repo>`.
 */
export function crossLinkMap(sections = SYNCED) {
  const map = new Map();
  for (const sec of sections) {
    for (const p of sec.pages) {
      if (p.pending && !p.live) continue;
      map.set(`${sec.repo}/${p.from}`, pageUrl(sec.section, p.slug));
    }
  }
  return map;
}

export function rewriteCrossLinks(body, crossMap) {
  return body.replace(
    /https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/blob\/[^/\s)]+\/([^)\s#]+)(#[^)\s]*)?/g,
    (whole, repo, file, anchor = '') => {
      const url = crossMap.get(`${repo}/${file}`);
      return url ? url + anchor : whole;
    }
  );
}

/**
 * Splits a source page's own YAML frontmatter from its body. Only a
 * single-line `description:` is read; the rest is dropped because the site
 * builds its frontmatter from the manifest.
 */
export function splitFrontmatter(raw) {
  const text = raw.replace(/^\uFEFF/, '');
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { description: undefined, body: text };
  const d = m[1].match(/^description:\s*(.*)$/m);
  let description;
  if (d) {
    const v = d[1].trim();
    try {
      description = /^["']/.test(v) ? (v.startsWith('"') ? JSON.parse(v) : v.slice(1, -1)) : v;
    } catch {
      description = v;
    }
  }
  return { description, body: m[2] };
}

/** Full text of one generated page. */
export function renderPage({ page, repo, tag, source, rewrite }) {
  const { description: sourceDescription, body } = splitFrontmatter(source);
  const description = page.description ?? sourceDescription;
  const fm = ['---', `title: ${yaml(page.title)}`];
  if (description) fm.push(`description: ${yaml(description)}`);
  fm.push('sidebar:', `  order: ${page.order}`, '---');
  const note =
    `<!-- ${GENERATED_MARK} from ${repo} @ ${tag} (${page.from}). ` +
    `Do not edit here: change the source page, or scripts/docs-manifest.mjs. -->`;
  return `${fm.join('\n')}\n\n${note}\n\n${rewrite(stripLeadHeading(body)).trimEnd()}\n`;
}

/**
 * Builds { relativePath -> content } for every enabled page of every synced
 * section, cloning each repo once, and { path under public/ -> bytes } for
 * every file a section serves as it is. The fetchers are injectable for tests.
 */
export function buildSynced(sections = SYNCED, { fetch = fetchTag, fetchFile = fetchFileAt, only } = {}) {
  const files = new Map();
  const assets = new Map();
  const problems = [];
  const cleanup = [];
  const crossMap = crossLinkMap(sections);
  try {
    for (const sec of sections) {
      if (only && !only.includes(sec.section)) continue;
      const slugs = new Set();
      for (const p of sec.pages) {
        if (slugs.has(p.slug)) problems.push(`${sec.section}: duplicate slug ${p.slug}`);
        slugs.add(p.slug);
        if (sec.siteOwned.includes(p.slug)) problems.push(`${sec.section}: ${p.slug} is both generated and siteOwned`);
      }
      const enabled = sec.pages.filter((p) => !p.pending);
      if (!enabled.length && !sec.files?.length) continue;
      const dir = fetch(sec.repo, sec.tag);
      cleanup.push(dir);
      const map = new Map(
        sec.pages.filter((p) => !p.pending || p.live).map((p) => [p.from, pageUrl(sec.section, p.slug)])
      );
      const exists = (rel) => fs.existsSync(path.join(dir, rel));
      const isDir = (rel) => fs.statSync(path.join(dir, rel)).isDirectory();
      for (const page of enabled) {
        const file = path.join(dir, page.from);
        if (!fs.existsSync(file)) {
          problems.push(`${sec.section}: ${page.from} does not exist at ${sec.tag}`);
          continue;
        }
        // One page from a later commit, for as long as the section stays at the tag that it was chosen for.
        if (page.ref && page.refTag !== sec.tag) {
          problems.push(`${sec.section}: ${page.from} has a ref for ${page.refTag}, the section is at ${sec.tag} now: remove both from the manifest`);
          continue;
        }
        const source = page.ref ? fetchFile(sec.repo, page.ref, page.from).toString('utf8') : fs.readFileSync(file, 'utf8');
        const rewrite = (b) =>
          rewriteCrossLinks(
            rewriteRelativeLinks(b, { from: page.from, map, repo: sec.repo, tag: sec.tag, exists, isDir, problems }),
            crossMap
          );
        files.set(
          `${sec.section}/${page.slug}.md`,
          renderPage({ page, repo: sec.repo, tag: page.ref ?? sec.tag, source, rewrite })
        );
      }
      for (const { from, to, ref } of sec.files ?? []) {
        const file = path.join(dir, from);
        const tagged = fs.existsSync(file);
        if (tagged && ref) problems.push(`${sec.section}: ${sec.tag} has ${from} now: remove its ref from the manifest`);
        else if (tagged) assets.set(`${sec.section}/${to}`, fs.readFileSync(file));
        else if (ref) assets.set(`${sec.section}/${to}`, fetchFile(sec.repo, ref, from));
        else problems.push(`${sec.section}: ${from} does not exist at ${sec.tag}`);
      }
    }
  } finally {
    for (const d of cleanup) fs.rmSync(d, { recursive: true, force: true });
  }
  return { files, assets, problems };
}

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]
  );
}

/** Drift between generated pages and what is committed. Returns a list of messages. */
export function findDrift(files, sections = SYNCED, docsRoot = DOCS_ROOT) {
  const drift = [];
  for (const [rel, content] of files) {
    const target = path.join(docsRoot, rel);
    if (!fs.existsSync(target)) drift.push(`missing: ${rel}`);
    else if (fs.readFileSync(target, 'utf8') !== content) drift.push(`differs from its source tag: ${rel}`);
  }
  for (const sec of sections) {
    const known = new Set([
      ...sec.pages.filter((p) => !p.pending).map((p) => `${sec.section}/${p.slug}.md`),
      // Live pending pages are hand-mirrored files awaiting regeneration.
      ...sec.pages.filter((p) => p.pending && p.live).flatMap((p) => [`${sec.section}/${p.slug}.md`, `${sec.section}/${p.slug}.mdx`]),
      ...sec.siteOwned.flatMap((s) => [`${sec.section}/${s}.md`, `${sec.section}/${s}.mdx`]),
    ]);
    for (const file of walk(path.join(docsRoot, sec.section))) {
      const rel = path.relative(docsRoot, file).split(path.sep).join('/');
      if (known.has(rel)) continue;
      const generated = /\.mdx?$/.test(rel) && fs.readFileSync(file, 'utf8').includes(GENERATED_MARK);
      if (generated) drift.push(`stale generated page (no longer in the manifest): ${rel}`);
      else if (sec.strict) drift.push(`unmanaged page (not generated, not siteOwned): ${rel}`);
    }
    for (const p of sec.pages.filter((q) => q.pending && q.live)) {
      const base = path.join(docsRoot, sec.section, p.slug);
      if (!fs.existsSync(`${base}.md`) && !fs.existsSync(`${base}.mdx`)) {
        drift.push(`page marked live is missing: ${sec.section}/${p.slug}`);
      }
    }
    for (const s of sec.siteOwned) {
      const base = path.join(docsRoot, sec.section, s);
      if (!fs.existsSync(`${base}.md`) && !fs.existsSync(`${base}.mdx`)) {
        drift.push(`siteOwned page is missing: ${sec.section}/${s}`);
      }
    }
  }
  return drift;
}

/** The same for files served as they are. */
export function findAssetDrift(assets, publicRoot = PUBLIC_ROOT) {
  return [...assets].flatMap(([rel, content]) => {
    const target = path.join(publicRoot, rel);
    if (!fs.existsSync(target)) return [`missing: public/${rel}`];
    return fs.readFileSync(target).equals(content) ? [] : [`differs from its source: public/${rel}`];
  });
}

function syncMain(argv) {
  const check = argv.includes('--check');
  const onlyArg = argv.find((a) => a.startsWith('--only='));
  const only = onlyArg ? onlyArg.slice(7).split(',') : undefined;
  const { files, assets, problems } = buildSynced(SYNCED, { only });
  if (problems.length) {
    console.error('Cannot generate the synced pages:\n');
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  const sections = only ? SYNCED.filter((s) => only.includes(s.section)) : SYNCED;
  if (check) {
    const drift = [...findDrift(files, sections), ...findAssetDrift(assets)];
    if (drift.length) {
      console.error('Committed docs have drifted from the pinned release tags:\n');
      for (const d of drift) console.error(`  - ${d}`);
      console.error('\nRun `npm run port:docs` and commit the result (or fix scripts/docs-manifest.mjs).');
      process.exit(1);
    }
    console.log(`port:docs --check: ${files.size} generated page(s) and ${assets.size} file(s) match their pinned sources.`);
    return;
  }
  for (const [rel, content] of files) {
    const target = path.join(DOCS_ROOT, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
  for (const [rel, content] of assets) {
    const target = path.join(PUBLIC_ROOT, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
  // Generated pages that left the manifest are removed; hand-written files never are.
  for (const d of findDrift(files, sections).filter((m) => m.startsWith('stale generated page'))) {
    fs.rmSync(path.join(DOCS_ROOT, d.split(': ')[1]));
    console.log(`removed ${d.split(': ')[1]}`);
  }
  for (const sec of sections) {
    const n = [...files.keys()].filter((k) => k.startsWith(`${sec.section}/`)).length;
    const pend = sec.pages.filter((p) => p.pending).length;
    console.log(`${sec.section.padEnd(15)} ${String(n).padStart(3)} generated, ${String(pend).padStart(3)} pending  (${sec.tag})`);
  }
}

if (isMain) {
  const argv = process.argv.slice(2);
  if (argv.includes('--legacy')) legacyMain();
  else syncMain(argv);
}
