// The data behind the backoff animation. Every delay comes from backoff(); the jitter uses a seeded random source, so the
// picture is the same each time.
//   node scripts/animations/backoff-data.mjs
import "temporal-polyfill/global";
import { backoff } from "@johnhenry/temporals";

const options = { base: { seconds: 1 }, factor: 2, max: { seconds: 30 }, attempts: 7 };
const seconds = (delays) => delays.map((d) => d.total("seconds")).toArray();

/** mulberry32: a small seeded random source. */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const max = options.max.seconds;
export const plain = seconds(backoff(options));
export const CLIENTS = 8;
/** Per client, its delays. */
export const jittered = Object.fromEntries(["full", "equal"].map((jitter) =>
  [jitter, Array.from({ length: CLIENTS }, (_, i) => seconds(backoff({ ...options, jitter, random: seeded(i + 1) })))]));

if (import.meta.main) console.log(JSON.stringify({ plain, jittered }, null, 2));
