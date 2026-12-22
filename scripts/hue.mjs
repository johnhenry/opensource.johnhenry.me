// Picks the accent hue of a new docs section. The rule is in README.md,
// "Choosing a section's hue".
//
//   npm run hue -- <section>
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (p) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), 'utf8');

/** The hues a section may use. This list does not grow: sections share. */
export const STOPS = [
  0, 13, 25, 35, 45, 58, 70, 83, 95, 105, 115, 125, 135, 145, 155, 165, 175, 185,
  195, 202, 208, 220, 230, 240, 250, 260, 270, 280, 290, 300, 310, 320, 330, 340, 350,
];

/** Section -> hue, from the registry in circuit-bridge.css. */
export function readHues(css = read('src/styles/circuit-bridge.css')) {
  return Object.fromEntries(
    [...css.matchAll(/^:root\[data-tool='([^']+)'\]\s*\{\s*--hue:\s*(\d+);/gm)].map((m) => [m[1], Number(m[2])])
  );
}

/** Section names, from the sidebar in astro.config.mjs. */
export function readSections(config = read('astro.config.mjs')) {
  return [...config.matchAll(/\bdirectory: '([^']+)'/g)].map((m) => m[1]);
}

/** Degrees between two hues, the short way round. */
export const distance = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/** The least-used stop; of those, the one furthest from the sidebar neighbours' hues. */
export function pickHue(section, hues, stops = STOPS) {
  const others = Object.keys(hues).filter((s) => s !== section);
  const order = [...others, section].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
  const at = order.indexOf(section);
  const near = [order[at - 1], order[at + 1]].filter(Boolean).map((s) => hues[s]);
  const uses = (stop) => others.filter((s) => hues[s] === stop).length;
  const contrast = (stop) => Math.min(360, ...near.map((h) => distance(stop, h)));
  return [...stops].sort((a, b) => uses(a) - uses(b) || contrast(b) - contrast(a) || a - b)[0];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const section = process.argv[2];
  if (!/^[a-z0-9-]+$/.test(section ?? '')) {
    console.error('Usage: npm run hue -- <section>');
    process.exit(1);
  }
  const hues = readHues();
  if (section in hues) {
    console.log(`${section} already has ${hues[section]}°.`);
  } else {
    const hue = pickHue(section, hues);
    const shared = Object.keys(hues).filter((s) => hues[s] === hue);
    console.log(`${hue}°${shared.length ? `, shared with ${shared.join(', ')}` : ''}. Add this to src/styles/circuit-bridge.css:\n`);
    console.log(`:root[data-tool='${section}'] { --hue: ${hue}; }`);
  }
}
