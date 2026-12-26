// Renders the animations of the temporals section into public/temporals: a GIF, and a still for reduced motion.
//   npm run animations                all of them
//   npm run animations -- rrule dst   only these
const names = process.argv.slice(2);
for (const name of names.length ? names : ['dst', 'month-end', 'rrule', 'intervals', 'meeting-slots', 'backoff']) await import(`./${name}.mjs`);
