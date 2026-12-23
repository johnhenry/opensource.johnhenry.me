// The pure parts of the /status/ page's data module. No network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadFleetStatus, parsePackument, parseRepository, shapeRepos, shapeRows } from '../src/lib/fleet-status.mjs';

test('parseRepository reads the forms npm packages use', () => {
  for (const field of [
    'git+https://github.com/o/r.git',
    'https://github.com/o/r',
    'git://github.com/o/r.git',
    'git+ssh://git@github.com/o/r.git',
    'git@github.com:o/r.git',
    'github:o/r',
    'o/r',
    { type: 'git', url: 'git+https://github.com/o/r.git', directory: 'packages/a' },
  ]) {
    assert.equal(parseRepository(field), 'o/r', JSON.stringify(field));
  }
  assert.equal(parseRepository('https://github.com/o/socket.io.git'), 'o/socket.io');
  for (const field of [undefined, null, {}, 42, '', 'https://gitlab.com/o/r', 'gitlab:o/r', 'https://github.com/o', '../..']) {
    assert.equal(parseRepository(field), null, JSON.stringify(field));
  }
});

test('parsePackument takes the latest release, and survives a malformed document', () => {
  const doc = {
    'dist-tags': { latest: '1.2.0' },
    time: { '1.2.0': '2026-03-04T05:06:07.000Z' },
    versions: { '1.2.0': { repository: { url: 'git+https://github.com/o/r.git' } } },
  };
  assert.deepEqual(parsePackument(doc), { version: '1.2.0', published: '2026-03-04', repo: 'o/r' });
  for (const bad of [null, {}, 'nope', { 'dist-tags': { latest: 3 } }]) {
    assert.deepEqual(parsePackument(bad), { version: null, published: null, repo: null });
  }
});

const node = (state, prs, createdAt) => ({
  issues: { totalCount: 2 },
  pullRequests: { totalCount: prs, nodes: createdAt ? [{ createdAt }] : [] },
  defaultBranchRef: { target: { url: 'https://github.com/o/r/commit/abc', statusCheckRollup: state ? { state } : null } },
});

test('GraphQL results become rows, sorted by package name, sharing a repo', () => {
  const github = shapeRepos(
    ['o/r', 'o/quiet', 'o/gone', 'o/refused'],
    {
      data: { r0: node('FAILURE', 3, '2026-01-01T12:00:00Z'), r1: node(null, 0), r2: null, r3: node(null, 0) },
      errors: [
        { type: 'NOT_FOUND', path: ['r2'] },
        { type: 'FORBIDDEN', path: ['r3', 'defaultBranchRef', 'target', 'statusCheckRollup'] },
      ],
    },
    new Date('2026-01-11T13:00:00Z')
  );
  const info = (repo) => ({ version: '1.0.0', published: '2026-01-01', repo });
  const npm = new Map([
    ['b', info('o/r')],
    ['a', info('o/r')],
    ['c', info('o/quiet')],
    ['d', info('o/gone')],
    ['e', info('o/refused')],
    ['f', info(null)],
  ]);
  const packages = Object.fromEntries(['f', 'e', 'd', 'c', 'b', 'a'].map((n) => [n, { section: 's' }]));
  const rows = shapeRows(packages, npm, github);
  const cells = (r) => [r.name, r.ci, r.ciUrl, r.issues, r.prs, r.oldestPr];
  const checks = 'https://github.com/o/r/commit/abc/checks';
  assert.deepEqual(rows.map(cells), [
    ['a', 'fail', checks, 2, 3, 10],
    ['b', 'fail', checks, 2, 3, 10],
    ['c', 'none', null, 2, 0, ''],
    ['d', null, null, null, null, null],
    ['e', null, null, 2, 0, ''],
    ['f', null, null, null, null, null],
  ]);
});

const packages = { '@johnhenry/a': { section: 'x' } };
const empty = {
  name: '@johnhenry/a',
  section: 'x',
  version: null,
  published: null,
  repo: null,
  ci: null,
  ciUrl: null,
  issues: null,
  prs: null,
  oldestPr: null,
};

for (const [label, fetch] of [
  ['the network is down', async () => Promise.reject(new TypeError('fetch failed'))],
  ['the server errors', async () => new Response('oops', { status: 503 })],
  ['the package is missing', async () => new Response('{}', { status: 404 })],
  ['the body is not JSON', async () => new Response('<html>', { status: 200 })],
]) {
  test(`everything is n/a, without throwing, when ${label}`, async () => {
    for (const token of ['t', '']) {
      const rows = await loadFleetStatus(packages, { fetch, token, warn: () => {}, retryDelay: 0 });
      assert.deepEqual(rows, [empty]);
    }
  });
}

test('npm works and GitHub does not: repo is kept, the rest is n/a, and the token is not logged', async () => {
  const doc = { 'dist-tags': { latest: '1.0.0' }, versions: { '1.0.0': { repository: 'github:o/r' } } };
  const warnings = [];
  const fetch = async (url) => (url.includes('graphql') ? new Response('{"message":"Bad credentials"}', { status: 401 }) : Response.json(doc));
  const [row] = await loadFleetStatus(packages, { fetch, token: 'SECRET', warn: (m) => warnings.push(m), retryDelay: 0 });
  assert.deepEqual(row, { ...empty, version: '1.0.0', repo: 'o/r' });
  assert.equal(warnings.length, 1);
  assert.doesNotMatch(warnings.join(), /SECRET/);
});

test('without a token GitHub is not called', async () => {
  const urls = [];
  const fetch = async (url) => {
    urls.push(url);
    return Response.json({ 'dist-tags': { latest: '1.0.0' }, repository: 'o/r' });
  };
  await loadFleetStatus(packages, { fetch, token: '', warn: () => {}, retryDelay: 0 });
  assert.deepEqual(urls, ['https://registry.npmjs.org/@johnhenry%2Fa']);
});
