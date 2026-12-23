// Build-time data for /status/ (src/pages/status.astro): one row per package,
// from the npm registry and, when GITHUB_TOKEN or GH_TOKEN is set, GitHub's
// GraphQL API.
//
// Nothing here may fail the build. A value that cannot be fetched is `null` in
// the row, and the page renders `null` as "n/a". The token is only ever put in
// the Authorization header: never log it, a request, or an error object.

const REGISTRY = 'https://registry.npmjs.org';
const GRAPHQL = 'https://api.github.com/graphql';

const REQUEST_TIMEOUT_MS = 15_000;
const PHASE_BUDGET_MS = 90_000; // all of npm, then all of GitHub, however the network behaves
const NPM_CONCURRENCY = 8;
const REPOS_PER_QUERY = 20;

/**
 * "owner/repo" for a package.json `repository` field that points at GitHub,
 * otherwise null.
 */
export function parseRepository(field) {
  const raw = typeof field === 'string' ? field : field?.url;
  if (typeof raw !== 'string') return null;
  const m =
    /^(?:github:|(?:git\+)?(?:https?|git|ssh):\/\/(?:[^/@]+@)?(?:www\.)?github\.com\/|git@github\.com:)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?(?:#.*)?$/.exec(
      raw.trim()
    );
  if (!m || /^\.+$/.test(m[1]) || /^\.+$/.test(m[2])) return null;
  return `${m[1]}/${m[2]}`;
}

/** What a full registry document says about the `latest` release. */
export function parsePackument(doc) {
  const version = doc?.['dist-tags']?.latest;
  const release = typeof version === 'string' ? doc.versions?.[version] : undefined;
  const time = typeof version === 'string' ? doc.time?.[version] : undefined;
  return {
    version: typeof version === 'string' ? version : null,
    published: typeof time === 'string' && !Number.isNaN(Date.parse(time)) ? time.slice(0, 10) : null,
    repo: parseRepository(release?.repository ?? doc?.repository),
  };
}

export function buildQuery(repos) {
  const fields = repos.map((full, i) => {
    const [owner, name] = full.split('/');
    return `r${i}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { ...Status }`;
  });
  return `query { ${fields.join(' ')} }
fragment Status on Repository {
  issues(states: OPEN) { totalCount }
  pullRequests(states: OPEN, first: 1, orderBy: { field: CREATED_AT, direction: ASC }) { totalCount nodes { createdAt } }
  defaultBranchRef { target { ... on Commit { url statusCheckRollup { state } } } }
}`;
}

const CI = { SUCCESS: 'pass', FAILURE: 'fail', ERROR: 'fail', PENDING: 'pending', EXPECTED: 'pending' };
const count = (n) => (Number.isInteger(n) ? n : null);

/**
 * GraphQL response for `buildQuery(repos)` -> Map of repo to
 * { ci, ciUrl, issues, prs, oldestPr }. `ci` is 'none' only when GitHub
 * answered without error and there is no status: a refused field is null, not
 * "none".
 */
export function shapeRepos(repos, response, now = new Date()) {
  const errors = Array.isArray(response?.errors) ? response.errors : [];
  return new Map(
    repos.map((full, i) => {
      const r = response?.data?.[`r${i}`];
      const failed = (field) => errors.some((e) => e?.path?.[0] === `r${i}` && e.path[1] === field);
      const commit = r?.defaultBranchRef?.target;
      const state = commit?.statusCheckRollup?.state;
      let ci = null;
      if (r && commit && !failed('defaultBranchRef')) ci = state ? (CI[state] ?? null) : 'none';
      const created = Date.parse(r?.pullRequests?.nodes?.[0]?.createdAt);
      const prs = count(r?.pullRequests?.totalCount);
      return [
        full,
        {
          ci,
          ciUrl: ci && ci !== 'none' && typeof commit.url === 'string' ? `${commit.url}/checks` : null,
          issues: count(r?.issues?.totalCount),
          prs,
          // '' means "there is no open PR", which the page leaves blank.
          oldestPr: prs === 0 ? '' : Number.isNaN(created) ? null : Math.max(0, Math.floor((now - created) / 86_400_000)),
        },
      ];
    })
  );
}

export function shapeRows(packages, npm, github) {
  return Object.keys(packages)
    .sort((a, b) => a.localeCompare(b, 'en'))
    .map((name) => {
      const info = npm.get(name);
      const repo = info?.repo ?? null;
      const gh = repo ? github.get(repo) : undefined;
      return {
        name,
        section: packages[name].section,
        version: info?.version ?? null,
        published: info?.published ?? null,
        repo,
        ci: gh?.ci ?? null,
        ciUrl: gh?.ciUrl ?? null,
        issues: gh?.issues ?? null,
        prs: gh?.prs ?? null,
        oldestPr: gh?.oldestPr ?? null,
      };
    });
}

/** JSON from `url`, or null. Retries network errors, 429 and 5xx. */
async function getJson(url, init, { fetch, deadline, retryDelay }) {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (deadline.aborted) return null;
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.any([deadline, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]) });
      if (res.ok) return await res.json();
      if (res.status !== 429 && res.status < 500) return null;
    } catch {
      // Network error, timeout or unreadable body: try again.
    }
    await new Promise((r) => setTimeout(r, retryDelay * (attempt + 1)));
  }
  return null;
}

async function pool(items, size, work) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (queue.length) await work(queue.shift());
    })
  );
}

/**
 * Rows for every package in `packages` (package-versions.json's object).
 * Never rejects.
 */
export async function loadFleetStatus(packages, options = {}) {
  const {
    token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN,
    fetch = globalThis.fetch,
    now = new Date(),
    warn = console.warn,
    retryDelay = 500,
  } = options;

  const npm = new Map();
  const npmDeadline = AbortSignal.timeout(PHASE_BUDGET_MS);
  await pool(Object.keys(packages), NPM_CONCURRENCY, async (name) => {
    const doc = await getJson(`${REGISTRY}/${name.replace('/', '%2F')}`, {}, { fetch, deadline: npmDeadline, retryDelay });
    if (doc) npm.set(name, parsePackument(doc));
  });
  if (npm.size < Object.keys(packages).length) {
    warn(`status: no npm registry data for ${Object.keys(packages).length - npm.size} package(s); shown as n/a`);
  }

  const github = new Map();
  const repos = [...new Set([...npm.values()].map((p) => p.repo).filter(Boolean))].sort();
  if (!token) {
    warn('status: GITHUB_TOKEN/GH_TOKEN not set; CI, issue and PR columns are n/a');
  } else {
    const deadline = AbortSignal.timeout(PHASE_BUDGET_MS);
    for (let i = 0; i < repos.length; i += REPOS_PER_QUERY) {
      const batch = repos.slice(i, i + REPOS_PER_QUERY);
      const response = await getJson(
        GRAPHQL,
        {
          method: 'POST',
          headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'fleet-status' },
          body: JSON.stringify({ query: buildQuery(batch) }),
        },
        { fetch, deadline, retryDelay }
      );
      if (!response?.data || response.errors?.length) {
        const why = [...new Set((response?.errors ?? []).map((e) => e?.type ?? 'error'))].join(', ') || 'no response';
        warn(`status: GitHub query incomplete (${why}); affected cells are n/a`);
      }
      for (const [repo, status] of shapeRepos(batch, response, now)) github.set(repo, status);
    }
  }

  return shapeRows(packages, npm, github);
}
