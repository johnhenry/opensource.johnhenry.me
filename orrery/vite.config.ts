import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

/**
 * Versions of the packages a planet loads into an andbox Worker from esm.sh (a Worker has no bundler and no import map), read
 * from node_modules, so the Worker runs the versions the page bundles. Declared in src/types.d.ts.
 */
const CDN_PACKAGES = [
  '@johnhenry/jth-runtime', '@johnhenry/jth-stdlib', '@johnhenry/jth-html', '@johnhenry/jth-eval', '@johnhenry/spintax',
  '@johnhenry/temporals', 'temporal-polyfill',
];
const cdnVersions = Object.fromEntries(CDN_PACKAGES.map((name) =>
  [name, JSON.parse(readFileSync(resolve(__dirname, 'node_modules', name, 'package.json'), 'utf8')).version]));

export default defineConfig({
  // Served at the domain root by default; the docs site builds it with --base=/orrery/ (hash routing, no rewrites needed).
  base: process.env.ORRERY_BASE || '/',
  define: { __CDN_VERSIONS__: JSON.stringify(cdnVersions) },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 4000,
    // ecmanim's Node-only fallbacks do `await import("@napi-rs/canvas")` (a native
    // .node addon). Never reached in the browser; keep rollup from bundling it.
    rollupOptions: {
      external: [/^@napi-rs\/canvas/],
      // Two pages: the app, and the Untrusted Desk planet's strict-CSP frame (workbench/tt.html), a separate document whose <meta> CSP
      // forbids inline script, so it needs a real built entry under the same base (served at <base>workbench/tt.html).
      input: { main: resolve(__dirname, 'index.html'), 'workbench-tt': resolve(__dirname, 'workbench/tt.html') },
    },
  },
  optimizeDeps: {
    exclude: ['@johnhenry/ecmanim', '@johnhenry/dialback', '@johnhenry/math-grapher'],
    include: ['isomorphic-git', 'buffer', '@johnhenry/laya', '@johnhenry/math-grapher > @modelcontextprotocol/sdk/server/mcp.js', '@johnhenry/math-grapher > zod', '@johnhenry/math-grapher > @johnhenry/math'],
  },
});
