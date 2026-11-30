# COMPONENT-ARCHITECTURE.md — Aurora single-source-of-truth component library

Authoritative plan. Synthesizes the 5-lens expert board (Design-Systems Architect,
Svelte/SvelteKit Component Architect, Agent-DX, Consistency/Anti-Flicker, Tooling/CI)
into one target architecture for the Aurora component library.

Status: PLAN. Binding once ratified. Keep in sync with `theming.md`, the art direction,
`DESIGN-SYSTEM.md`, and the real code in `packages/svelte` and `packages/tokens`.

Every claim below was verified against the repo (paths, token names, leak counts, test
idioms) — this is not aspirational; it is calibrated to what actually ships today.

---

## 1 · Verdict

**Yes, this is possible, and we are on a good route — but the route is half-built, and
the unfinished half is exactly the half that makes the promise true.** The token↔theme
substrate is genuinely correct-by-construction and needs almost nothing: one
`[data-theme="aurora"]` contract in `packages/tokens/src/lib/aurora.css`, re-exposed as Tailwind
utilities through `@theme inline` in the app's `app.css` (unlayered-wins cascade, SSR cookie
swap, 3-touch theme add). Improving `button.svelte` already updates every call site. But
the single-source-of-truth claim is currently **fiction in three concrete ways I
confirmed in the tree**: (a) the money primitive hardcodes `text-emerald-600 /
text-rose-600` + dead `dark:` classes instead of the `--color-type-*` lane, so amounts
will NOT re-skin on a theme swap; (b) ~575 raw Tailwind-palette utilities across ~65
component files bypass the token system entirely and won't re-theme; (c) the SCALE half
of the contract the design bible *names* (`--sp-1..7`, `--dur-*`, the ease pair,
`--r-chip/-btn/-card/-hero/-pill`, a row-height token) **does not exist in
`aurora.css`** — so spacing/motion/alignment drift is unenforceable and every row
hand-types `px-1 py-1.5 gap-x-2.5 min-h-13`. On top of that there is no barrel (agents
can't discover what exists → they re-derive), no gallery, and `eslint.config.js` *ignores
`packages/svelte/src/lib/components/ui/**` entirely* so the primitives escape all lint. The move is not
"build a new library" — it is **finish the contract, bind the atoms to it, make bypass
fail CI, and give agents one discovery surface**. Strangler-migrate; never big-bang.

---

## 2 · Target architecture

### The four layers

```
┌─────────────────────────────────────────────────────────────────────────┐
│  L0  TOKENS         packages/tokens/src/lib/aurora.css  ([data-theme] contract)    │
│                     + app.css @theme inline  → Tailwind utilities         │
│   color: --color-type-*, --color-severity-*, ink/hairline  ✅ EXISTS      │
│   scale: --sp-1..7, --dur-*, --ease-*, --r-*, --row-h       ❌ TO ADD     │
│   ratify: --color-sphere-* quartet, --color-status-open,                  │
│           --chart-1..5 → brand-free palette                 ❌ TO FIX     │
└───────────────▲───────────────────────────────────────────────────────────┘
                │ tokens are the ONLY legal way to express color/space/type/radius
┌───────────────┴───────────────────────────────────────────────────────────┐
│  L1  PRIMITIVES     packages/svelte/src/lib/components/ui/*                                 │
│   tailwind-variants tv() + cn() + data-slot + $bindable + children snippet │
│   Button · Money→MoneyAmount · StatusChip · Badge · Input · Card · Sheet · │
│   Dialog · Popover · Table · TintedTile · KeyValue · Stack/Row/Grid ·      │
│   DataRow/RulerGrid · HoverCard · Skeleton(+parity) · Disclosure · Meter   │
│   ── styling comes from ONE semantic-variant→token map, never hand-strings │
└───────────────▲───────────────────────────────────────────────────────────┘
                │ composed, never re-derived
┌───────────────┴───────────────────────────────────────────────────────────┐
│  L2  COMPOSITES     the consuming app's own (layout, admin, forms, ...)     │
│   AdminShell · MemberShell · PageHeader(one, canonical) · TransactionRow · │
│   TaskRow · InfoCard(KeyValue-based) · BelegUpload(one) · empty/loading    │
└───────────────▲───────────────────────────────────────────────────────────┘
                │ assembled freely
┌───────────────┴───────────────────────────────────────────────────────────┐
│  L3  SCREENS        the app's routes  — builder agents compose here           │
│   FREE: layout, density, which primitives to assemble, copy voice          │
└────────────────────────────────────────────────────────────────────────────┘

  GALLERY   a dev-only gallery route  — imports L1/L2 from the barrel,
            renders every variant × state on fixture data under [data-theme]. 
            The gallery IS the spec; the component IS the source of truth.
            The frozen HTML plates are DEMOTED to
            historical exemplars once the gallery is load-bearing.
```

### How an improvement auto-propagates

1. A primitive's styling is a **semantic-variant → token record**, not a hand-written
   class string. Change the record (or the token it points at) → every call site updates,
   because every call site is one `import { Money } from '$lib/components/ui'` away.
2. Tokens live in exactly one place per theme. Re-skin = swap `aurora.css` values (or add
   `canary.css`); no component markup changes.
3. The gallery imports the **real modules** from the barrel — never a copy. So the
   catalogue cannot drift from the shipped components: it renders them.

### How the gallery/guide relate to the components

The guide (the design notes + the frozen reference plates) is the **rationale and the lessons**. The
gallery is the **living proof** rendered from the source of truth. The components are the
**truth**. Today only the middle one is missing, and its absence is why the guide and the
code are "two universes." Once the gallery exists, reviewers judge against it, and the
HTML plates become citations of *why*, not sources of *what*.

---

## 3 · The component library

### 3.1 Inventory (build / bind / promote), mapped to the extracted patterns

| Component | Layer | Status today | Action | Pattern source |
|---|---|---|---|---|
| **Button** | L1 | tv() variants, correct | **Extend** with the family: `primary` (gradient-brand+glow), `safe` (green confirm — Überwiesen/Bezahlt), `accent`, `quiet`, `delete-ghost`, `danger`, `disabled-flat` | the art direction |
| **Money → MoneyAmount** | L1 | bare span, emerald/rose + dead `dark:` | **Fix + upgrade**: bind tone to `--color-type-einnahme/-ausgabe` + `--ink-500` muted zero; add `tone` prop (`ink`/`type`/`aggregate`), ruler-cell variant (right-align, `tabular-nums`, U+2212, `--amt-col` track) | the raw card-and-row patterns, ruler section; the art direction |
| **StatusChip** | L1 | correct (`bg-severity-warn/15`) | **Template** — the reference every other atom copies. Add the `sc-warn` ring + status ladder | members-status |
| **TintedTile** (IconTile) | L1 | inline `bg-type-*-tint` in 4+ places | **Build**: `tone` enum → `{bg,fg,tint}` token record; `size`+children; leads every task/ledger/detail row | the art direction "tinted icon tile" |
| **KeyValue / DL.Row** | L1 | hand-rolled `dl>dt.w-28+dd` in 3 InfoCards w/ raw amber/indigo | **Build**: fixed label track + value track, zeros dimmed, `numeric` routes value through MoneyAmount | the art direction label:value |
| **Stack / Row / Cluster / Grid** | L1 | none | **Build**: token-only `gap`, children own no outer margin, `class` escape hatch | the art direction spacing |
| **RulerGrid + DataRow** | L1 | 6 rows hand-roll `grid-cols-[3px_26px_…]` | **Build**: `RulerGrid` owns `--amt-col/--act-col/--col-gap` once on the list; `DataRow` consumes; **track widths are PROPS** (per-plate, never global) | the raw card-and-row patterns, "the grid is the contract" |
| **HoverCard** | L1 | bits-ui tooltip slides/zooms/follows cursor | **Build** flicker-free: fixed anchor, `pointer-events:none`, reserved space, resting value always printed, keyboard parity, mobile prints inline | `dataviz.md` §hover cards |
| **Skeleton (+parity)** | L1 | separate `loading/` dir | **Co-locate** `Foo.skeleton.svelte` sharing Foo's grid + `--row-h`; same dimensions = zero CLS | the art direction |
| **Disclosure / MeterBar / GateLine** | L1 | inline | **Build** thin, token-driven | the art direction |
| **AdminShell / MemberShell** | L2 | `admin/AdminShell` + Sidebar/Topbar exist | **Promote** to canonical barrel exports baking in `.safe-*` + hit-area floors (kills the iPhone "pushed up" class of bug) | the raw shell patterns (`PATTERNS.md`) |
| **PageHeader** | L2 | **TWO systems** (`layout/` + `ui/page-header/`) | **Consolidate** to one; delete loser; repoint | — |
| **BelegUpload** | L2 | **TWO copies** (`forms/` + `admin/transactions/fields/`) | **Consolidate** to one | — |
| **InfoCard** (Project/Member/Customer) | L2 | 3 divergent hand-rolled DLs | **Rebuild** on KeyValue; drop raw palette | the art direction |

### 3.2 The use-case-agnostic API convention (non-negotiable)

Primitives are named by **function, never by screen**. `TintedTile`, not
`TaskRowDashboardIcon`. Every primitive follows the shape the existing `button.svelte`
and `field-class.ts` already model:

```
Props:  tone / variant / size  (semantic enum → token record, NOT a class string)
        + a children snippet    (composition stays free)
        + class?: string        (cn() passthrough — the escape hatch every primitive keeps)
Styling: tv() variants resolving to token utilities only (no raw palette, no raw hex)
Layout:  the primitive owns its OWN geometry; it never sets outer margin on itself
```

This is what keeps agents flexible: they compose freely at L2/L3 with `tone`/`size` +
children + `class`, and never re-derive the atom.

### 3.3 Migration path (strangler, never big-bang)

Refactoring the ~200 `admin/` components at once is not worth it pre-launch and would
stall feature work. Instead:

1. **Build the primitive + bind it to tokens.**
2. **Migrate the highest-traffic surfaces first**: dashboard → transactions → members →
   inbox. These four are where drift is most visible and most propagating.
3. **Consolidate the known duplicates** (2× PageHeader, 2× BelegUpload) as the reference
   "improve once → everywhere" example. Per the no-backward-compat-pre-launch rule: delete
   the loser cleanly, repoint imports, no shim.
4. **Lint new code** to the primitives; leave the long tail to migrate opportunistically
   behind gallery screenshot diffs.

---

## 4 · Flexible agents WITH guardrails — "standardize the atoms, free the composition"

The boundary is explicit and written into a tracked file (CLAUDE.md / a components
README, never an untracked folder, or CI agents won't see it).

**What agents get fed (the starting kit):**
- The **barrel** import surface: `import { Button, MoneyAmount, StatusChip, DataRow, KeyValue, TintedTile } from '$lib/components/ui'`.
- A generated, **tracked** `COMPONENTS.md` manifest: each component, its props, and a
  one-line "use when."
- The **gallery** route (renders the real components in every state).
- This section's constrained/free contract.

**CONSTRAINED (correct-by-construction, cannot bypass):**
- Color/space/type/radius/motion → **tokens only**. No raw Tailwind palette
  (`emerald-600`), no raw `#hex`, no arbitrary `min-h-[..px]`/`duration-[..]`.
- The semantic atoms: `MoneyAmount`, `StatusChip`, `SphereBadge`, `TintedTile`, the
  amount ruler, `KeyValue`.
- The primitive variant APIs (pick a `variant`, don't restyle).
- Skeleton-for-async (every stateful region reserves its filled dimensions).

**FREE (compose boldly):**
- Screen layout, information density, which primitives to assemble, card composition,
  copy voice (keep the intentional Bavarian charm).
- Per-plate `--amt-col` / `--act-col` widths (these are explicitly per-plate in the bible;
  primitives ACCEPT them as props and must never hardcode a global width).

Flexibility and consistency only coexist when the line is explicit. Implicit lines make
agents either over-constrain (redesign primitives) or under-constrain (raw hex).

---

## 5 · Correct-by-construction for the pain points

A documented rule is re-violated every build; a token/primitive that only permits the
correct value cannot be. Each pain becomes construction, not guideline.

### Space (margins/paddings/gaps)
- **Add `--sp-1..7` (4/8/12/16/20/24/28) to `aurora.css`**, exposed via `@theme` so
  Tailwind emits `p-sp-4`, `gap-sp-3`. The bible (DESIGN-SYSTEM.md line 55, "no 18, no 22") names these — the theme omits them. Expose ONLY these steps so an
  in-between is **unrepresentable**.
- **`Stack` / `Row` / `Cluster` / `Grid`**: the only spacing input is a token step
  (`gap={4}` → `--sp-4`); children never set their own outer margin (parent owns rhythm).

### Alignment (text/number)
- **`MoneyAmount` is a ruler CELL**, not a formatted span: right-aligned, `tabular-nums`,
  non-breaking space before €, real U+2212, sitting in a fixed `--amt-col` track. Ragged
  €-columns are the explicit forbidden tell.
- **`RulerGrid` + `DataRow`**: the trailing amount/action tracks are set ONCE on the list
  container as `--amt-col`/`--act-col`/`--col-gap` CSS vars and consumed by every row via
  `grid-template-columns`. Today `TransactionRow` and `TaskRow` hand-roll *different*
  grids inline — the ruler desyncs on one careless edit. Widths are **props** (per-plate),
  so dense 4-digit ledgers don't clip.
- **Status track:** a list with a lifecycle status gives it its own fixed
  track left of the amount — the trailing cluster is `Status · Betrag`, and on the
  phone the amount over the pill. The classes live once in
  `ui/list-status-track.ts` (`STATUS_TRACK`, `AMOUNT_TRACK`, `TRAILING`; the member
  panel's `@lg:` twins; `INVOICE_STATUS_TRACK`), consumed by `TransactionRow`, the
  member Auslagen panel and the invoice list.

### Radius
- **Add `--r-chip:7 / --r-btn:9 / --r-card:10 / --r-hero:14 / --r-pill:999 / --r-phone:42`**
  to `aurora.css` (currently only `--radius:10px` exists; the scale is derived by
  multiplier, not named). Named tokens make "chips are 7, buttons are 9" enforceable.

### Motion + flicker
- **Add `--dur-fast:120ms / --dur:200ms / --dur-overlay:260ms` + the ease pair.** Central
  swap enables `prefers-reduced-motion` in one place.
- **Zero-CLS by construction**: standardize a `--row-h` token (kill the `min-h-13` vs
  `min-h-[52px]` divergence) and co-locate `Foo.skeleton.svelte` sharing Foo's grid +
  `--row-h`, so loading and loaded states are identical dimensions.
- **Flicker-free `HoverCard`**: fixed anchor, `pointer-events:none`, reserved space,
  resting value always printed — replaces the bits-ui tooltip that follows the cursor.
- **Optimistic-settle**: one shared transition util; reserved amount/action tracks mean a
  settling "Freigeben" button can't reflow its neighbours.
- Generalize the **server-resolved-initial-state** discipline the theme system already
  proves (static `data-theme` in `app.html` + cookie, no FOUC) to other stateful UI.

---

## 6 · Enforcement

The repo already ships correctness as **Vitest meta-tests + CI grep**, not prose
(`guardrails.test.ts`, `aurora-pageshell-allowlist`, `migration-journal-integrity`, the
`check-internal-del.sh` grep, the `@vercel/blob` `no-restricted-imports` block). Reuse
that exact idiom — heavyweight infra (Storybook-first, snapshot farms) won't be maintained
by a solo dev team for a 20-person Verein.

**Fix-then-fence (hard sequencing — never flip the lint first):**

1. **Un-ignore `packages/svelte/src/lib/components/ui/**`** in `eslint.config.js` (line 53). Right now the
   primitives escape even the existing guards — the single biggest hole.
2. **`tokens-only.test.ts`** (Vitest meta-test, DB-free, PR-time): scan `src/**/*.svelte`
   for `(text|bg|border|ring|fill|from|to|via)-(emerald|rose|slate|amber|violet|blue|pink|indigo|sky|...)-[0-9]` and raw `#hex`, asserting against a **shrink-only allowlist**. Theme
   CSS files + the registry swatch array are the only exemptions. Ship as **warn**, burn
   down the ~575 hits, then flip to **error**.
3. **Money-through-primitive grep**: ban a re-derived `Intl.NumberFormat('de-DE', {currency:'EUR'})` outside `money.svelte`; point offenders at `MoneyAmount`/`formatMoney`.
4. **"No hand-rolled row grid"** meta-test once `DataRow` lands (ban inline
   `grid-cols-[..]` in row components).
5. **Per-primitive token-contract test**: each variant emits its expected token classes
   (extends `guardrails.test.ts`).
6. **Contract-completeness test**: every token named in the DESIGN-SYSTEM canonical block
   resolves in `aurora.css` (catches a future omission like today's missing `--sp-*`).
7. **Barrel-completeness test**: every `ui/*/index.ts` is re-exported from `ui/index.ts`.

**Visual-regression + no-layout-shift** (over the gallery, not per-screen):
- `@gallery`-tagged Playwright `toHaveScreenshot` at desktop+mobile, **pinned to the CI
  container image** with masked dynamic data (unpinned screenshot tests cry wolf and get
  disabled — the team already disabled axe color-contrast, a cultural warning sign).
- A CLS/layout-shift assertion on state transitions (the "flicker on state change" pain).

**a11y**:
- `@axe-core/playwright` over the gallery (every primitive × state). Because the gallery
  renders concrete resolved tokens, **re-enable color-contrast there** — closing the exact
  gap the current suppression left open.

**Escape hatch**: pair the palette ban with a narrow, reviewed `eslint-disable-next-line`
+ reason for legitimate one-offs, so agents route *through* the library, not around it.

---

## 7 · Gallery & Storybook

> **Annotation 2026-09-15, updated 2026-09-29 — this section is superseded in
> its central sentence.** It says "Do NOT start with Storybook — Svelte 5 +
> Tailwind v4 support is still rough and it adds a parallel build". Both were
> measured and no longer hold:
>
> - **Peer compatibility:** Storybook 10.6.0 with `@storybook/sveltekit`
>   installs against Svelte 5, Vite 8 and Tailwind 4 with **zero** peer
>   warnings and builds on the first attempt.
> - **No second pipeline:** the preset reads this repo's `vite.config.ts`. It
>   is the same Tailwind v4 and `aurora.css` chain, not one beside it. The
>   existing JSDoc prop comments become the API table through svelte2tsx
>   without a word rewritten.
>
> The rest of the section still holds: the gallery renders `$lib` instead of
> copying markup, and a `*.stories`-shaped manifest per component is exactly
> the route the build took. The **dev-only SvelteKit route** described below
> was never built; the Kit-Handbuch was (see `README.md` → "Kit-Handbuch").
> The section stays because the design archive annotates time documents
> rather than deleting them (the design archive's own rule) — it records a decision
> that was well argued when it was made.

**Custom gallery NOW. Storybook LATER (build phase). This ordering is deliberate.**

- **Gallery**: a dev-only SvelteKit route (tree-shaken
  from prod, assert its absence from the prod bundle) that **imports the real components
  from the barrel** and renders each in its variant × state matrix
  (rest/hover/focus/disabled, loading/empty/error/success, desktop+mobile) inside a
  `[data-theme]` wrapper with a **live theme toggle**, driven by the fixture dataset,
  grouped by the art direction vocabulary (Shell / Cards+Rows / Status+Chips / Money /
  Dataviz).
- **Stays in sync by construction**: it renders `$lib`, never copies markup or snapshots.
  Add a `@gallery` Playwright smoke pass so a broken component surfaces (otherwise the
  gallery rots like the HTML plates).
- **Storybook only after** the custom gallery + lint are load-bearing, and only when
  external contributors or per-component arg-isolation actually materialize. Structure the
  gallery from a small `*.stories`-shaped per-component manifest so the later Storybook
  migration is a renderer swap, not a re-catalogue. Do NOT start with Storybook — Svelte 5
  + Tailwind v4 support is still rough and it adds a parallel build.
- **Demote the frozen HTML plates** to historical exemplars once the gallery is
  load-bearing, or they keep sending builders back to re-deriving from HTML.

---

## 8 · Phased roadmap

Ordered. Each phase is independently shippable and reviewed against the board.

**Phase 0 — Ratify the token contract (token-only PR; unblocks everything).**
Resolve the `theming.md` debt so primitives don't bake in known-wrong tokens:
re-point `--chart-1..5` off the brand-gradient stops to a brand-free categorical palette
(a known fix in `theming.md`); add + ratify the `--color-sphere-{ideeller,vermoegen,zweckbetrieb,wirtschaftlich}`
quartet; promote `--neutral-open` → `--color-status-open`; **add the SCALE tokens**
(`--sp-1..7`, `--dur-fast/--dur/--dur-overlay`, ease pair, `--r-chip/-btn/-card/-hero/-pill/-phone`,
`--row-h`) and wire them through `app.css @theme`. Add the contract-completeness test.
Values change in every theme file at once; names stay frozen.

**Phase 1 — Discovery layer (zero behavior change).**
`packages/svelte/src/lib/components/ui/index.ts` (pure, side-effect-free re-exports) + curated
the app's own component barrel; generated tracked `COMPONENTS.md` manifest; barrel-
completeness meta-test. Verify bundle size doesn't regress.

**Phase 2 — Fix the drifting atoms onto tokens (proves the thesis).**
`money.svelte` → `MoneyAmount` (type/ink tokens, `tone` prop, drop emerald/rose + dead
`dark:`); `SphereBadge` → `--color-sphere-*`; invoice/customer status badges →
`--color-severity-*`. Re-baseline affected snapshots (intended one-time reskin). Collapse
the 4 duplicate formatters into one exported `formatCents`; repoint money sites.

**Phase 3 — Enforcement (warn → burn down → error).**
Un-ignore `ui/**`; add `tokens-only.test.ts` + the money-formatter grep as **warn**; burn
down the ~575 palette hits + delete the ~189 dead `dark:` utilities; flip to **error**.

**Phase 4 — The alignment/flicker centerpiece.**
`RulerGrid` + `DataRow` (track widths as props); refactor `TransactionRow`, `TaskRow`,
ledger/queue rows onto it; add the "no hand-rolled row grid" test. `--row-h` +
co-located skeleton parity. `Stack/Row/Cluster/Grid`. `KeyValue`. `TintedTile`. Extend
`buttonVariants` with the button family of the art direction's component vocabulary. Migrate ONE InfoCard + one ledger surface as the
reference conversion.

**Phase 5 — Gallery.**
Dev-only `_gallery` route importing the barrel; variant × state matrix on the fixture data with a
live theme toggle; `@gallery` Playwright smoke. Demote HTML plates to exemplars.

**Phase 6 — Flicker-free HoverCard + shells.**
Build the fixed-anchor `HoverCard`; retrofit cashflow/saldo/Beitrag viz + any jumping
tooltips. Promote `AdminShell`/`MemberShell` as canonical barrel exports baking in
`.safe-*` + hit-area floors.

**Phase 7 — Canary theme (the propagation proof).**
A canary theme in the consuming app's theme folder (full contract, deliberately shifted values); register it; a
Playwright test rendering the gallery under aurora AND canary asserting token-bound
elements differ AND no element computes to a Tailwind-default palette color.

**Phase 8 — Visual-regression + a11y + strangler tail.**
`@gallery` `toHaveScreenshot` + CLS assertion (pinned to CI image); axe over the gallery
with color-contrast re-enabled. Consolidate remaining duplicates (2× PageHeader, 2×
BelegUpload). Migrate dashboard/transactions/members/inbox onto the primitives; lint new
code; opportunistic long tail. Revisit Storybook only if external contributors appear.

---

### Cross-cutting risks (from the board)

- **Big-bang is fatal.** Fix-then-fence with a shrinking allowlist; migrate top-traffic
  surfaces only; lint new code. A lint flipped to `error` before the sweep red-bars ~65
  files and blocks all work.
- **Sequencing dependency**: `SphereBadge` and chart series **cannot be fenced** until
  Phase 0 ratifies `--color-sphere-*` and re-points `--chart-1..5` — enforce the contract
  only after it is *true*.
- **Don't over-constrain.** Keep primitives function-named with `tone`/`size` + children +
  `cn()` passthrough; accept `--amt-col`/`--act-col` as props (never global) or dense
  ledgers clip and agents fight the primitive.
- **Wrap, never fork** shadcn/bits-ui — a fork rots on the next sync and reintroduces
  drift.
- **The gallery must import `$lib`**, never copy markup, or it becomes a third source of
  truth that drifts worse than today.
- **The guide lives in a tracked file** — anything agents need at build time (the
  manifest, the constrained/free contract) must live in **tracked** files.
- **Money tone + snapshot re-baseline** is an intended one-time reskin, not a regression —
  verify against the frozen amount-color rule before merge.
