---
title: "Limitations"
description: "What fileable doesn't do, and the cases where eject doesn't round-trip."
sidebar:
  order: 8
---

- **Node.js 26 or later** for the package and the CLI.
- **No JSX compiler is bundled.** `.tsx`/`.jsx` templates need `typescript` 5.x/6.x or `esbuild` in your project.
  TypeScript 7 doesn't count.
- **No rollback.** A loose build that fails partway leaves what it had written.
- **No asset processing.** No resizing, transcoding or minifying.
- **Archives:** a `.wbn` has no directory entries, so an empty `<Dir>` isn't kept. A loose symlink can't point into
  a `zip` or `wbn` container, and containers don't nest.
- **Symlinks** need Developer Mode or elevated permissions on Windows; otherwise the file is copied with a warning
  (an error with `--strict`).
- **Unknown props are ignored.** A misspelled `onconflict` doesn't protect the file.
- **`eject` doesn't record file modes.**
- **Globs are not sorted.** `glob()`, `useCollection()` and `<Dir from>` can return files in another order after an
  update, as from 0.2.1 to 0.2.2. Sort in the template if the order matters.
- **Not a UI runtime.** A tree is rendered once, to disk or an archive; there is no hydration, and builds are not
  distributed or parallel across machines.
