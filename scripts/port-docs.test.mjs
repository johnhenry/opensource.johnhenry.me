import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeIndex, rewritePaths, setFrontmatter } from './port-docs.mjs';

// --- normalizeIndex -------------------------------------------------------

test('normalizeIndex: strips a hero block with no internal blank lines (baseline)', () => {
  const raw = [
    '---',
    'title: Foo',
    'hero:',
    '  title: Hero title',
    '  tagline: Something',
    'other: value',
    '---',
    'Body text.',
  ].join('\n');
  const out = normalizeIndex(raw);
  assert.match(out, /^---\ntitle: Foo\nother: value\n---\nBody text\.$/);
  assert.ok(!out.includes('hero:'));
  assert.ok(!out.includes('Hero title'));
});

test('normalizeIndex: strips a hero block containing an internal blank line, leaving the next real key intact', () => {
  const raw = [
    '---',
    'title: Foo',
    'hero:',
    '  title: Hero title',
    '  image:',
    '    file: ../../../assets/logo.png',
    '',
    '  actions:',
    '    - text: Get started',
    '      link: /guides/',
    'other: value',
    '---',
    'Body text.',
  ].join('\n');
  const out = normalizeIndex(raw);
  // The whole hero block — including its internal blank line — must be gone,
  // and it must not swallow the sibling `other:` key.
  assert.ok(!out.includes('hero:'), 'hero: key should be removed');
  assert.ok(!out.includes('actions:'), 'orphaned hero sub-key should not survive');
  assert.ok(!out.includes('Hero title'));
  assert.ok(out.includes('other: value'), 'sibling frontmatter key must survive intact');
  assert.match(out, /^---\ntitle: Foo\nother: value\n---\nBody text\.$/);
});

test('normalizeIndex: strips template: splash alongside a hero block with a blank line', () => {
  const raw = [
    '---',
    'title: Foo',
    'template: splash',
    'hero:',
    '  title: Hero title',
    '',
    '  actions: []',
    'other: value',
    '---',
    'Body text.',
  ].join('\n');
  const out = normalizeIndex(raw);
  assert.ok(!out.includes('template: splash'));
  assert.ok(!out.includes('hero:'));
  assert.ok(!out.includes('actions:'));
  assert.ok(out.includes('other: value'));
});

test('normalizeIndex: hero as the last frontmatter key (no trailing sibling) still strips cleanly', () => {
  const raw = ['---', 'title: Foo', 'hero:', '  title: X', '', '  tagline: Y', '---', 'Body.'].join(
    '\n'
  );
  const out = normalizeIndex(raw);
  assert.equal(out, '---\ntitle: Foo\n---\nBody.');
});

test('normalizeIndex: content without frontmatter passes through unchanged', () => {
  const raw = '# Just a heading\n\nSome body text.';
  assert.equal(normalizeIndex(raw), raw);
});

// --- rewritePaths: srcset ---------------------------------------------------

test('rewritePaths: srcset rewrites every candidate URL, not just the first', () => {
  const body = '<img srcset="/img-1x.png 1x, /img-2x.png 2x, /img-3x.png 3x" src="/img-1x.png">';
  const out = rewritePaths(body, 'ecmanim');
  assert.match(out, /srcset="\/ecmanim\/img-1x\.png 1x, \/ecmanim\/img-2x\.png 2x, \/ecmanim\/img-3x\.png 3x"/);
});

test('rewritePaths: srcset with a single candidate still works (baseline)', () => {
  const body = '<img srcset="/img.png">';
  const out = rewritePaths(body, 'ecmanim');
  assert.equal(out, '<img srcset="/ecmanim/img.png">');
});

test('rewritePaths: srcset respects SHARED_ROOTS per-candidate', () => {
  const body = '<img srcset="/src/shared.png 1x, /logo.png 2x">';
  const out = rewritePaths(body, 'circuit');
  assert.match(out, /srcset="\/src\/shared\.png 1x, \/circuit\/logo\.png 2x"/);
});

// --- rewritePaths: single vs double quotes ---------------------------------

test('rewritePaths: double-quoted href is rewritten (baseline)', () => {
  const body = '<a href="/guides/cli/">CLI</a>';
  assert.equal(rewritePaths(body, 'ai-matey'), '<a href="/ai-matey/guides/cli/">CLI</a>');
});

test('rewritePaths: single-quoted href is rewritten', () => {
  const body = "<a href='/guides/cli/'>CLI</a>";
  assert.equal(rewritePaths(body, 'ai-matey'), "<a href='/ai-matey/guides/cli/'>CLI</a>");
});

test('rewritePaths: single-quoted src is rewritten', () => {
  const body = "<img src='/logo.png'>";
  assert.equal(rewritePaths(body, 'ecmanim'), "<img src='/ecmanim/logo.png'>");
});

test('rewritePaths: mixed single- and double-quoted attributes in the same doc', () => {
  const body = `<a href='/guides/'>G</a><img src="/logo.png">`;
  const out = rewritePaths(body, 'ai-matey');
  assert.equal(out, `<a href='/ai-matey/guides/'>G</a><img src="/ai-matey/logo.png">`);
});

test('rewritePaths: markdown links are still rewritten', () => {
  const body = '[CLI](/guides/cli/)';
  assert.equal(rewritePaths(body, 'ai-matey'), '[CLI](/ai-matey/guides/cli/)');
});

// --- setFrontmatter -------------------------------------------------------

test('setFrontmatter: replaces an existing key in place and appends a missing one', () => {
  const raw = ['---', 'title: "aimatey Documentation"', 'description: "d"', '---', 'Body.'].join('\n');
  const out = setFrontmatter(raw, { title: '"aimatey"', planet: 'aimatey' });
  assert.equal(out, ['---', 'title: "aimatey"', 'description: "d"', 'planet: aimatey', '---', 'Body.'].join('\n'));
});

test('setFrontmatter: leaves a page with no frontmatter untouched and does not duplicate an existing value', () => {
  assert.equal(setFrontmatter('No frontmatter.', { planet: 'x' }), 'No frontmatter.');
  const raw = ['---', 'title: T', 'planet: x', '---', 'B'].join('\n');
  assert.equal(setFrontmatter(raw, { planet: 'x' }), raw);
});

// --- tag-pinned sync ------------------------------------------------------

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildSynced,
  fetchFileAt,
  fetchTag,
  findAssetDrift,
  findDrift,
  pageUrl,
  renderPage,
  rewriteRelativeLinks,
  stripLeadHeading,
} from './port-docs.mjs';
import { SYNCED } from './docs-manifest.mjs';
import { crossLinkMap, rewriteCrossLinks, splitFrontmatter } from './port-docs.mjs';

const linkCtx = (over = {}) => {
  const problems = [];
  return {
    ctx: {
      from: 'docs/api/a.md',
      map: new Map([['docs/api/b.md', '/sec/api/b/'], ['docs/api/README.md', '/sec/api/']]),
      repo: 'o/r',
      tag: 'v1.0.0',
      exists: (p) => ['docs/api/b.md', 'docs/other.md', 'docs/api/README.md', 'src', 'src/x.mjs'].includes(p),
      isDir: (p) => p === 'src',
      problems,
      ...over,
    },
    problems,
  };
};

test('pageUrl: index slugs collapse to the directory', () => {
  assert.equal(pageUrl('s', 'index'), '/s/');
  assert.equal(pageUrl('s', 'api/index'), '/s/api/');
  assert.equal(pageUrl('s', 'api/state'), '/s/api/state/');
});

test('rewriteRelativeLinks: site pages, anchors, repo files, directories', () => {
  const { ctx, problems } = linkCtx();
  const out = rewriteRelativeLinks(
    'See [b](./b.md#x), [index](README.md), [o](../other.md#h), [src](../../src/) and [f](../../src/x.mjs).',
    ctx
  );
  assert.equal(
    out,
    'See [b](/sec/api/b/#x), [index](/sec/api/), [o](https://github.com/o/r/blob/v1.0.0/docs/other.md#h), ' +
      '[src](https://github.com/o/r/tree/v1.0.0/src) and [f](https://github.com/o/r/blob/v1.0.0/src/x.mjs).'
  );
  assert.deepEqual(problems, []);
});

test('rewriteRelativeLinks: tags with @ and / keep a readable URL', () => {
  const { ctx } = linkCtx({ tag: '@o/r@1.2.3' });
  assert.equal(
    rewriteRelativeLinks('[o](../other.md)', ctx),
    '[o](https://github.com/o/r/blob/@o/r@1.2.3/docs/other.md)'
  );
});

test('rewriteRelativeLinks: leaves external links, anchors, code spans and fences alone', () => {
  const { ctx, problems } = linkCtx();
  const body = [
    '[ext](https://example.com/a.md) [anchor](#x) `f[n](missing)`',
    '```js',
    'call[x](nowhere.md)',
    '```',
  ].join('\n');
  assert.equal(rewriteRelativeLinks(body, ctx), body);
  assert.deepEqual(problems, []);
});

test('rewriteRelativeLinks: a missing target or one outside the repo is reported, not imported', () => {
  const { ctx, problems } = linkCtx();
  rewriteRelativeLinks('[a](./gone.md) [b](../../../x.md)', ctx);
  assert.equal(problems.length, 2);
  assert.match(problems[0], /does not exist/);
  assert.match(problems[1], /leaves the repository/);
});

test('stripLeadHeading: drops H1, breadcrumb and Contents list, keeps the rest', () => {
  const raw = '# Title\n\n[Docs](./README.md) › Title\n\nIntro.\n\n## Contents\n\n- [A](#a)\n- [B](#b)\n\n## A\n\nText.\n';
  assert.equal(stripLeadHeading(raw), 'Intro.\n\n## A\n\nText.\n');
});

test('stripLeadHeading: drops an H1 that follows a leading HTML comment', () => {
  assert.equal(stripLeadHeading('<!-- GENERATED, do not edit -->\n\n# Title\n\nIntro.\n'), '<!-- GENERATED, do not edit -->\n\nIntro.\n');
});

test('renderPage: frontmatter, provenance comment and body', () => {
  const out = renderPage({
    page: { from: 'docs/x.md', title: 'T "q"', order: 3, description: 'D' },
    repo: 'o/r',
    tag: 'v1',
    source: '# X\n\nBody\n',
    rewrite: (b) => b,
  });
  assert.match(out, /^---\ntitle: "T \\"q\\""\ndescription: "D"\nsidebar:\n  order: 3\n---\n\n<!-- Generated by scripts\/port-docs\.mjs from o\/r @ v1 \(docs\/x\.md\)\./);
  assert.ok(out.endsWith('\n\nBody\n'));
});

test('manifest: unique slugs, no generated/siteOwned overlap, no local paths', () => {
  for (const sec of SYNCED) {
    const slugs = sec.pages.map((p) => p.slug);
    assert.equal(new Set(slugs).size, slugs.length, `${sec.section}: duplicate slug`);
    for (const s of sec.siteOwned) assert.ok(!slugs.includes(s), `${sec.section}: ${s} overlaps`);
    assert.match(sec.repo, /^[\w.-]+\/[\w.-]+$/);
    assert.ok(sec.tag, `${sec.section}: tag required`);
  }
  assert.ok(!/\/home\/|~\/Projects|process\.env\.HOME/.test(fs.readFileSync(new URL('./docs-manifest.mjs', import.meta.url), 'utf8')));
});

test('buildSynced + findDrift: generates from a tagged repo and detects drift', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-test-'));
  const docsRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-docs-'));
  try {
    const repo = path.join(base, 'o', 'lib.git');
    fs.mkdirSync(path.join(repo, 'docs'), { recursive: true });
    fs.writeFileSync(path.join(repo, 'docs', 'a.md'), '# A\n\nSee [b](b.md).\n');
    fs.writeFileSync(path.join(repo, 'docs', 'b.md'), '# B\n\nText\n');
    const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { stdio: 'ignore' });
    git('init', '-q');
    git('add', '.');
    git('commit', '-q', '-m', 'x');
    git('tag', 'v1.0.0');
    // The tag must win over later commits on the branch.
    fs.writeFileSync(path.join(repo, 'docs', 'a.md'), '# A\n\nchanged after the tag\n');
    git('commit', '-q', '-am', 'later');

    const sections = [{
      section: 'lib', repo: 'o/lib', tag: 'v1.0.0', strict: true, siteOwned: ['index'],
      pages: [
        { from: 'docs/a.md', slug: 'a', title: 'A', order: 1 },
        { from: 'docs/b.md', slug: 'b', title: 'B', order: 2, pending: true, live: true },
      ],
    }];
    const fetch = (r, t) => fetchTag(r, t, base);
    const { files, problems } = buildSynced(sections, { fetch });
    assert.deepEqual(problems, []);
    assert.deepEqual([...files.keys()], ['lib/a.md']);
    assert.match(files.get('lib/a.md'), /See \[b\]\(\/lib\/b\/\)\./);
    assert.ok(!files.get('lib/a.md').includes('changed after the tag'));

    // Nothing committed yet: missing page, missing siteOwned and live pages.
    assert.ok(findDrift(files, sections, docsRoot).some((d) => d.startsWith('missing: lib/a.md')));
    fs.mkdirSync(path.join(docsRoot, 'lib'));
    fs.writeFileSync(path.join(docsRoot, 'lib', 'a.md'), files.get('lib/a.md'));
    fs.writeFileSync(path.join(docsRoot, 'lib', 'index.md'), 'x');
    fs.writeFileSync(path.join(docsRoot, 'lib', 'b.md'), 'x');
    assert.deepEqual(findDrift(files, sections, docsRoot), []);

    fs.writeFileSync(path.join(docsRoot, 'lib', 'a.md'), files.get('lib/a.md') + 'hand edit\n');
    fs.writeFileSync(path.join(docsRoot, 'lib', 'stray.md'), 'x');
    const drift = findDrift(files, sections, docsRoot);
    assert.ok(drift.some((d) => d.includes('differs from its source tag: lib/a.md')));
    assert.ok(drift.some((d) => d.includes('unmanaged page') && d.includes('stray.md')));
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
    fs.rmSync(docsRoot, { recursive: true, force: true });
  }
});

test('pages: one page from a later commit, only for the tag it was chosen for', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-test-'));
  try {
    const repo = path.join(base, 'o', 'lib.git');
    fs.mkdirSync(repo, { recursive: true });
    const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }).trim();
    const commit = (text) => { for (const f of ['a.md', 'b.md']) fs.writeFileSync(path.join(repo, f), `# T\n\n${text}, see [the source](x.js).\n`); fs.writeFileSync(path.join(repo, 'x.js'), ''); git('add', '.'); git('commit', '-q', '-m', text); };
    git('init', '-q');
    commit('first');
    git('tag', 'v1');
    commit('second');
    const ref = git('rev-parse', 'HEAD');
    git('tag', 'v2');
    const build = (tag, page) => buildSynced(
      [{ section: 'lib', repo: 'o/lib', tag, strict: true, siteOwned: [], pages: [{ from: 'a.md', slug: 'a', title: 'A', order: 1, ...page }, { from: 'b.md', slug: 'b', title: 'B', order: 2 }] }],
      { fetch: (r, t) => fetchTag(r, t, base), fetchFile: (r, c, f) => fetchFileAt(r, c, f, base) }
    );
    const pinned = build('v1', { ref, refTag: 'v1' });
    assert.deepEqual(pinned.problems, []);
    assert.match(pinned.files.get('lib/a.md'), new RegExp(`@ ${ref} [^]*second, see \\[the source\\]\\([^)]*/v1/x\\.js`)); // its links stay at the tag
    assert.match(pinned.files.get('lib/b.md'), /@ v1 [^]*first/);
    assert.match(build('v2', { ref, refTag: 'v1' }).problems[0], /a\.md has a ref for v1, the section is at v2 now: remove both/);
    assert.match(build('v1', { ref }).problems[0], /remove both/);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('files: served as they are from the tag, or from a pinned commit until the tag has them', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-test-'));
  const publicRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-public-'));
  try {
    const repo = path.join(base, 'o', 'lib.git');
    fs.mkdirSync(repo, { recursive: true });
    const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }).trim();
    const commit = (name, text) => { fs.writeFileSync(path.join(repo, name), text); git('add', '.'); git('commit', '-q', '-m', name); };
    git('init', '-q');
    commit('README.md', '# Lib\n');
    git('tag', 'v1');
    commit('llms.txt', '# Lib\n\n[a](docs/a.md)\n');
    const ref = git('rev-parse', 'HEAD');
    git('tag', 'v2');
    commit('llms.txt', 'later\n');

    const build = (tag, file) => buildSynced(
      [{ section: 'lib', repo: 'o/lib', tag, strict: true, siteOwned: [], pages: [], files: [{ from: 'llms.txt', to: 'llms.txt', ...file }] }],
      { fetch: (r, t) => fetchTag(r, t, base), fetchFile: (r, c, f) => fetchFileAt(r, c, f, base) }
    );
    const text = (b) => b.assets.get('lib/llms.txt')?.toString();

    assert.deepEqual(build('v1', {}).problems, ['lib: llms.txt does not exist at v1']);
    const pinned = build('v1', { ref });
    assert.deepEqual(pinned.problems, []);
    assert.equal(text(pinned), '# Lib\n\n[a](docs/a.md)\n'); // byte for byte: no banner, no rewritten links
    assert.equal(text(build('v2', {})), text(pinned));
    assert.match(build('v2', { ref }).problems[0], /v2 has llms\.txt now: remove its ref/);
    assert.throws(() => build('v1', { ref: 'main' }), /full commit id/);

    assert.deepEqual(findAssetDrift(pinned.assets, publicRoot), ['missing: public/lib/llms.txt']);
    fs.mkdirSync(path.join(publicRoot, 'lib'));
    fs.writeFileSync(path.join(publicRoot, 'lib', 'llms.txt'), text(pinned));
    assert.deepEqual(findAssetDrift(pinned.assets, publicRoot), []);
    fs.appendFileSync(path.join(publicRoot, 'lib', 'llms.txt'), 'hand edit\n');
    assert.deepEqual(findAssetDrift(pinned.assets, publicRoot), ['differs from its source: public/lib/llms.txt']);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
    fs.rmSync(publicRoot, { recursive: true, force: true });
  }
});

test('fetchTag: a full commit id works like a tag', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-test-'));
  const repo = path.join(base, 'o', 'lib.git');
  const git = (...args) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { encoding: 'utf8' }).trim();
  let dir;
  try {
    fs.mkdirSync(repo, { recursive: true });
    git('init', '--quiet');
    fs.writeFileSync(path.join(repo, 'a.md'), 'one');
    git('add', '.');
    git('commit', '--quiet', '-m', 'one');
    const commit = git('rev-parse', 'HEAD');
    fs.writeFileSync(path.join(repo, 'a.md'), 'two');
    git('commit', '--quiet', '-am', 'two');
    git('config', 'uploadpack.allowAnySHA1InWant', 'true');
    dir = fetchTag('o/lib', commit, base);
    assert.equal(fs.readFileSync(path.join(dir, 'a.md'), 'utf8'), 'one');
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('fetchTag: an unknown tag is a clear error', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-test-'));
  try {
    assert.throws(() => fetchTag('o/none', 'v9', base), /could not fetch o\/none at tag v9/);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('splitFrontmatter: drops the source frontmatter and reads its description', () => {
  const { description, body } = splitFrontmatter('---\ntitle: X\ndescription: "A \\"b\\" c"\n---\n\n# X\n\nBody\n');
  assert.equal(description, 'A "b" c');
  assert.equal(body, '\n# X\n\nBody\n');
  assert.deepEqual(splitFrontmatter('# X\n'), { description: undefined, body: '# X\n' });
});

test('renderPage: a source description is used when the manifest has none; the manifest wins otherwise', () => {
  const base = { repo: 'o/r', tag: 'v1', source: '---\ndescription: From source\n---\n# X\n\nBody\n', rewrite: (b) => b };
  assert.match(renderPage({ ...base, page: { from: 'a', title: 'T', order: 1 } }), /description: "From source"/);
  assert.match(renderPage({ ...base, page: { from: 'a', title: 'T', order: 1, description: 'Mine' } }), /description: "Mine"/);
  assert.doesNotMatch(renderPage({ ...base, page: { from: 'a', title: 'T', order: 1 } }), /^title: "X"|\ndescription: From/m);
});

test('rewriteCrossLinks: a GitHub link to a page this site generates becomes a site link', () => {
  const map = crossLinkMap([{ section: 'c', repo: 'o/c', pages: [{ from: 'docs/shared-contract.md', slug: 'shared-contract' }] }]);
  const out = rewriteCrossLinks(
    '[a](https://github.com/o/c/blob/main/docs/shared-contract.md#x) [b](https://github.com/o/c/blob/main/docs/other.md)',
    map
  );
  assert.equal(out, '[a](/c/shared-contract/#x) [b](https://github.com/o/c/blob/main/docs/other.md)');
});
