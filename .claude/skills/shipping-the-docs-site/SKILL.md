---
name: shipping-the-docs-site
description: Builds, caches and measures Aurora's composed docs site (Atlas at /, the Storybook Handbook at /handbook/, the agent files at both roots) for speed and correctness. Use when changing apps/docs/vercel.json, apps/docs/package.json, .storybook/main.ts, manager.ts or preview.css, the compose or check scripts, a size budget, fonts, generated-data loading, docgen or the Storybook version, or when the site loads slowly, a link breaks only when deployed, or someone asks to measure, cache or upgrade the docs site.
---

# Shipping the docs site

One static site: the Atlas at `/`, the Handbook at `/handbook/`, the agent files at both roots
(`AGENT_FILES` in `apps/docs/scripts/agent-files.mjs`: the copy and both checks read that list, so
a new one is a line there and its line in `llms.txt`). `pnpm -C apps/docs site:atlas` is the deploy build
(`vercel.json` `buildCommand`): public `kit:gen`, the Atlas build and `check-atlas-public`,
the Handbook build, `site-compose.ts`, `check-handbook-ids.ts`, `check-site.ts`,
`check-llm-readiness.ts` and the Handbook budgets. The scripts live in `apps/docs/scripts/`. Prove a change on this composed output,
never on one site served alone at its own root: base-path bugs exist only in the composition.

## Rules

- **`immutable` only on content-hashed files.** `/assets/(.*)` and `/handbook/assets/(.*)` get
  `public, max-age=31536000, immutable`. Everything unhashed (HTML, `index.json`,
  `sb-manager/*`, `sb-addons/*`, the agent files) keeps Vercel's default revalidation: an
  immutable manager would pair an old manager with a new preview for a year. `nosniff`,
  `Referrer-Policy` and `frame-ancestors 'self'` apply to every path.
- **Publish the full build.** `storybook build --test` drops docs pages, doc blocks and
  docgen; it is for test builds only, never for the deployed Handbook.
- **Every byte that regressed once has a budget**: `check-handbook-budgets.mjs` (manager CSS
  and no `data:font`, preview CSS, preview entry, largest page chunk, one chunk per dataset,
  Tailwind sentinels) and `check-atlas-budgets.mjs`. The budgets that grow with every page
  (the Handbook's preview CSS, preview entry and largest page chunk, Atlas's single file and
  CSS share) are a baseline in `apps/docs/site-budgets.json` plus 10 % room; every line prints
  the room left.
  The fixed budgets are limits in the same file.
- **A red budget: never raise a number whose growth nobody can name**, also when you are asked to
  just raise it. Find what grew first: every entry has a `why` that names the file or folder;
  compare the built file with main's (for CSS, a widened `@source` is the usual cause). You cannot
  find it: leave the number, say what you looked at and hand the question back; the red check is
  right. You can name it and it is wanted: trim nothing to fit. Record the entry the failing line in
  CI prints: `bytes` is the size as measured (the check adds the 10 % itself), also for a budget that
  was a `limit`. Your reason goes into its `why`: the check fails on a number changed without it.
- **Numbers come from the same method before and after**, written into the pull request.
- **Upgrade the Storybook major in its own pull request, from a stable release, never a
  beta.** The checklist is in [references/storybook-major.md](references/storybook-major.md).

## What a reader pays for

- **Generated data:** one chunk per dataset (`kit-data-<name>`), imported only by the module
  that reads it and loaded by the block that shows it. No eager glob over `generated/*.json`
  and no barrel import: `datasetChunkGuard` (`apps/docs/scripts/dataset-chunks.ts`) fails the
  build otherwise.
- **Fonts:** no base64 font in any CSS. The manager declares only the latin and latin-ext
  faces of the cut the package ships (read from `packages/svelte/src/lib/styles/fonts.css`,
  never retyped), serves them as files and preloads the latin face. The preview template's
  Nunito is overridden, so it is never fetched.
- **Tailwind:** Vite's root is the docs app, and `preview.css` names its sources with
  `@source`; the budget's sentinel classes prove no class was lost.
- **axe** never runs for readers (`initialGlobals.a11y.manual: true`); it loads on a click.
- **Docs pages** mount specimens only; data chapters are React blocks.
- **Story globs** stay static and narrow (`apps/docs/.storybook/handbook-stories.ts`):
  Storybook reads them statically, and every matched file costs build time and index size.
- **Head:** real titles ("Aurora Handbook" and the Atlas's own), a description, the favicon,
  link-preview tags and a `rel="alternate"` link to the agent index. `site-compose.ts` owns the
  Handbook's `<title>` and fails when a marker it edits is missing.

## The deployment

- One Vercel project, `aurora-atlas`, connected to this repository: Root Directory `apps/docs`,
  "Include source files outside of the Root Directory" on (the build reads `packages/`, `scripts/`
  and the root lockfile), Framework Preset Other, Node 24.x, production branch `main`. The
  commands, headers and redirects come from `apps/docs/vercel.json`, never from the dashboard.
  Production: https://aurora-atlas-delta.vercel.app, the Handbook under `/handbook/`.
- A failed build leaves the last good site online, so an old site looks healthy. Did a merge
  arrive? The status `Vercel` on main's commit says so
  (`gh api repos/{owner}/{repo}/commits/main/status`); no such status at all means the project is
  not connected to this repository. The log:
  `vercel ls aurora-atlas`, then `vercel inspect <url> --logs`.
- "The specified Root Directory does not exist" in that log: the project clones another
  repository. Settings, Git shows which.
- **The build host's variables stay out of the bundle.** Vercel sets its system variables a second
  time as `VITE_VERCEL_*` (commit author, message, branch, URLs), and Vite inlines the whole env
  object, every `VITE_` variable with it, wherever code reads `import.meta.env` with a bracket or
  as a whole. `envPrefix` keeps them out: the Handbook (`apps/docs/.storybook/main.ts`) admits
  `STORYBOOK_` alone, the Atlas (`atlas-config.ts`) `ATLAS_CLIENT_`, which nothing sets.
  `check-atlas-public.mjs` fails on the name of a host variable in any public file, and on the
  value `build-host-probe`, which CI's `site` job gives to one of them. By hand:
  `VITE_VERCEL_GIT_COMMIT_MESSAGE=build-host-probe pnpm -C apps/docs site:atlas`, in a shallow
  clone like the host's.

## Measuring delivery

- Size: the budget scripts on a fresh build (raw bytes the browser parses).
- Headers: on a deployment, never localhost (no compression, no headers there).
  `node scripts/atlas-smoke-headers.mjs https://<deployment>` asks the host; a `source`
  pattern that matches nothing is still valid JSON, so only the host proves a header. Only
  `main` deploys (`git.deploymentEnabled` in `apps/docs/vercel.json`, and `ignoreCommand` may
  skip a build): a pull request has no deployment, so run the smoke check against the
  production URL after the merge, or against a preview you deploy by hand.
- Load: Lighthouse (`pnpm dlx lighthouse <url> --only-categories=performance`) with its
  default mobile throttling (simulated slow 4G: 150 ms RTT, 1.6 Mbps), cold, then warm with
  `--disable-storage-reset`; the Atlas home, an Atlas component page and a Handbook page;
  LCP, CLS, TBT, request count, transferred bytes.
- This repository's lab targets, borrowed from the Core Web Vitals thresholds (which Google
  defines on field data at the 75th percentile): median LCP at most 2.5 s warm, CLS at most
  0.1. A navigation run has no interaction and so no INP; its lab proxy is TBT, recorded and
  compared before and after, with no target of its own.
- At least 3 runs per side, interleaved, medians and ranges: a single run hides stalls.

## Check your work

```sh
pnpm test:fast tests/unit/kit-site-delivery.test.ts tests/unit/kit-handbook-budgets.test.ts
pnpm -C apps/docs kit:build && pnpm -C apps/docs handbook:check   # Handbook alone: delivery and budgets
pnpm -C apps/docs site:atlas                                      # the deploy build and every composed check
node scripts/atlas-smoke-headers.mjs https://<deployment>         # after a header change is deployed
```

Green is every command exiting 0. A header change is done only when the smoke check passes on
the production URL after the merge (or on a preview deployed by hand before it).

## Sources

- Vercel's default `public, max-age=0, must-revalidate`; `max-age=31536000, immutable` for
  content-hashed assets: https://vercel.com/docs/caching/cache-control-headers
- `vercel.json` `headers` and `source` patterns:
  https://vercel.com/docs/project-configuration/vercel-json#headers
- A long `max-age` only for versioned URLs: https://web.dev/articles/http-cache
- `storybook build --test` removes docs blocks, MDX entries, autodocs and docgen:
  https://storybook.js.org/docs/api/main-config/main-config-build
- Story globs are analysed statically: https://storybook.js.org/docs/api/main-config/main-config-stories
- Core Web Vitals thresholds (LCP 2.5 s, CLS 0.1 at the 75th percentile):
  https://web.dev/articles/vitals
- TBT as the lab proxy for INP, not a substitute for it: https://web.dev/articles/tbt
- Lighthouse throttling, the slow 4G preset: https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md
- Vercel `git.deploymentEnabled`:
  https://vercel.com/docs/project-configuration/git-configuration#git.deploymentenabled
- Fonts: preload what the first paint needs and avoid inlined font data:
  https://web.dev/articles/font-best-practices
