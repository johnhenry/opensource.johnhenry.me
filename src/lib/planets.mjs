/**
 * Which Orrery planets use the library of a docs section. The answer comes from orrery/src/registry.ts (each planet's `pkg`
 * and `secondaryPkgs`, and PKG_DOCS), so listing a package on a planet links the two pages in both directions.
 *
 * The registry is read by Node, not by the site's bundler: its `load` functions would pull every planet into the build.
 */
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const url = pathToFileURL(resolve('orrery/src/registry.ts')).href;
export const { playgrounds, PKG_DOCS } = await import(/* @vite-ignore */ url);

/** Planets using any package of a docs section: those about the library first, then those that also use it. */
export function planetsFor(section) {
  const own = playgrounds.filter((p) => PKG_DOCS[p.pkg] === section);
  const also = playgrounds.filter((p) => !own.includes(p) && p.secondaryPkgs?.some((k) => PKG_DOCS[k] === section));
  return { own, also };
}

export const planetById = (id) => playgrounds.find((p) => p.id === id);
