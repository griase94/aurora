# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Builders:** people and coding agents who build screens of line-of-business applications in
  Svelte 5 and Tailwind 4. They pick a component, set its props, and expect the result to hold at
  every width, in Light and Dark, and in their app's brand.
- **The people who use those screens:** they enter data, look records up, decide and commit, often
  repeatedly, on a phone or at a desk, with a pointer, a finger, a keyboard or a screen reader. They
  never see the name Aurora; a defect here reaches them in every app at once.
- **Maintainers:** people and agents who change Aurora itself, review it and release it.

## Product Purpose

Aurora gives an application its interface layer: design tokens, accessible components and the
engines behind them (list queries, dates, numbers, money). An app brings its logo, its colours and
its words; Aurora brings the rest. It succeeds when a builder reaches for a shipped part instead of
hand-rolling one, when a screen is right without local styling, and when an improvement reaches
every app through a version bump.

Two surfaces belong to it:

- **The components**, as they stand in an app's screens. This is the product.
- **The Handbook** (`apps/docs`), the documentation site: when to use what and how, one page per
  component, with **Aurora Atlas**, the live showcase, beside it. It serves the builder who is
  choosing or checking a part.

## Positioning

Brands are data. A brand fills the slots of one contract, or is generated from two colours, and is
measured for contrast before it ships; no component is restyled to fit an app. The same facts that
people read in the Handbook ship to agents inside the package: a machine-readable catalogue, notes,
skills and screen templates.

## Operating Context

- Apps pin a version and install packed tarballs from a release; all packages share one version.
  The contract is [docs/CONSUMING.md](docs/CONSUMING.md).
- An app sets locale, time zone, currency, messages and router once at its root. In SvelteKit an
  adapter supplies the router; the core does not depend on SvelteKit.
- Builders work from the package's own `AGENTS.md`, `CHARTER.md`, `kit.json` and skills, the
  Handbook, and the types.
- A change reaches apps only through a release, with a migration note, and a codemod where one can
  do the work.

## Capabilities and Constraints

- Components for actions, fields, lists and tables, navigation, overlays, status and feedback, and
  page frames; whole-screen templates; tokens as CSS, a Tailwind theme and DTCG JSON.
- One small chart ships, the Sparkline beside a figure. For a full chart the tokens and the rules it
  has to pass do.
- Svelte 5 and Tailwind 4 are peers. The app frame needs Chrome 129, Firefox 133 or Safari 18.4.
- Pre-release: any `0.x` minor may change an API. Deprecated names keep working until a cleanup
  release removes them together.
- The API follows [the charter](packages/svelte/CHARTER.md); a component never depends on one app.
- Terms: a **brand** is a value per slot of the brand contract; a **look axis** is a choice about
  the look with named values and `custom`, made for an app or a part of it; **density** says how much
  room controls and rows take; a **tone** says how a thing stands, never what it is.

## Brand Commitments

- The library is called Aurora; the showcase is Aurora Atlas, the documentation the Handbook.
- The name and the default brand are the library's. An app shows its own brand.
- The words on a screen are the app's, in its language and voice. Aurora's own few words come from
  a message pack the app picks or overrides.
- The library's documentation is written in English.

## Evidence on Hand

- Every component live in the Handbook and Atlas, from this repository.
- Working consumer apps in `examples/`, built from the packed tarballs, and shipped screen
  templates in `packages/svelte/templates/`.
- Sample data is fabricated and plainly made up.
- Contrast is measured pair by pair for the shipped brands, with the known gaps listed in the contract
  (`packages/tokens/src/lib/brand/contract.ts`); axe runs over the Handbook's stories in
  Light and Dark.
- Absent, and not to be invented: customer names, testimonials, adoption figures, benchmarks, a
  public address for the site.

## Product Principles

1. **The default works untouched.** A builder who sets nothing gets a good screen. A wrong default is
   the library's defect, not the app's homework.
2. **A range is a choice, not a patch.** Where good answers differ between apps, Aurora offers named
   values and a custom one. Restyling a component is never the way.
3. **Not fitted to one app.** What only one app needs belongs to that app.
4. **Say what is missing.** A control that cannot act explains why; a waiting form names the gap.
5. **One source for people and agents.** A rule stands once and is generated, linked or guarded
   everywhere else.

## Accessibility & Inclusion

- WCAG 2 AA contrast blocks a change: 4.5:1 for text, 3:1 for marks that carry meaning. The outline
  of a field at rest is a documented choice an app makes; see [DESIGN.md](DESIGN.md).
- Everything works by keyboard alone, with a visible focus, and nothing works by hover only.
- Touch targets are at least 44 px. Components render without sideways scroll at 320 px.
- `prefers-reduced-motion`, `prefers-contrast` and forced colours are answered by the library.
- Layout follows the writing direction, so right-to-left languages mirror it.
- Time limits can be lengthened or turned off; nothing lives only in a toast.
- The canon and where each number is held:
  [Foundations/Accessibility](apps/docs/src/lib/kit/foundations/Accessibility.mdx).
