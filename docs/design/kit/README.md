# Aurora Design Guide — the front door

Everything in this folder is one thing: the **Aurora** design language for the
reference app, a club bookkeeping app — the shared taste, tokens, rules, data and copy
voice that every mockup plate, every shipped screen, every email and every chart
must obey. Read the docs in the order below; when two ever disagree, the
precedence rule at the bottom of this file decides.

## What Aurora is (one paragraph)

Aurora is **calm, editorial, accounting-grade software that happens to be
beautiful.** Pure-white cards float on a barely-there pink→lavender→blue wash so
the brand is *ambient light in the room*, never paint on the furniture; warm
gray-violet ink (never pure black) does the reading; one soft violet-tinted
shadow lifts every card to the same quiet altitude; hairlines — not borders — do
the dividing. Money is always integer-cents, de-DE formatted (`1.234,56 €`, real
`−`), and right-aligned on one tabular ruler. The discipline that makes it read
as premium instead of templated is **ruthless restraint with pink**: the brand
gradient is spent only on identity (logo, avatar, the shell create-affordance)
and exactly one content CTA — never on a number, status, severity or chart
series. Three colour tracks that never mix: **ink** = structure, **`--type-*`** =
money, **`--sev-*`** = severity, **brand** = identity + one CTA. The voice is
warm German with a Bavarian wink in the copy, sober and correct in the chrome.
The bar is „nothing less than world-class," measured against a set of frozen
reference screens.

---

## Reading order & what each doc is

Read top to bottom the first time. After that, jump by task.

1. **`README.md`** (this file) — the index + the open reconciliation items. Start here.
2. **`DESIGN-SYSTEM.md`** — the **contract & workflow**. The canonical `:root`
   token block to clone verbatim, the golden rule ("clone, don't reinvent"), the
   PRESERVE-AND-POLISH rule, the plate skeleton, the render + status protocol.
   *This is the mechanics.* Read it before you touch a plate.
3. **The art direction** (kept with the first application, not published in
   this repository; this guide and `DESIGN-SYSTEM.md` carry its rules) — the
   **taste bible**. What
   *good* looks like and why: the look thesis, the aesthetic principles, the
   type/spacing/radius/motion scales, colour + accessibility law (WCAG-AA floor),
   the LOOK+WHEN component vocabulary, the UX doctrine, and the FORBIDDEN gate
   (the AI-templated tells — any one = reject). *This is the judgement bar.*
4. **`EMAIL-DESIGN.md`** — Aurora **in email**. Emails are not web screens
   (no `var()`, no gradients, no grid — mail clients strip them), so this doc
   gives the mail-safe SOLID-HEX palette, table-layout technique, the type scale,
   and the winking-but-correct copy rules. Read before building any mail plate.
5. **`dataviz.md`** — the Aurora **chart doctrine** (taste). Form-by-job, the
   cut-purple semantic palette, the non-negotiables (one axis, thin marks,
   hairline grid), **mobile is hover-free**, robust-at-real-scale, and the nine
   LOCKED chart plates. Mechanics live in the bundled `dataviz` skill; *taste*
   lives here.
6. **`theming.md`** — the **bridge** between the mockup kit and the shipping app
   (the consuming app's theme folder). Token architecture (names are frozen, values are the
   theme), how to add a theme, and the reconciliation table that maps the plate's
   shorthand tokens (`--type-*`, `--sev-*`) onto the app's namespaced names
   (`--color-type-*`, `--color-severity-*`). Read before persisting a plate
   decision into the app.
7. **The fixture dataset** (kept with the first application, not published in
   this repository) — the **one canonical demo dataset**. The single
   internally-consistent club story (20 Mitglieder, Buchungsjahr
   2026, Stand 30.06.) with exact numbers for every chart, tile and email. If a
   plate's number disagrees with this file, **this file wins — re-render the
   plate.** Includes the reconciliation checklist and the superseded-numbers table.

### Precedence when docs disagree

- **Numbers / demo data:** the fixture dataset wins — re-render the plate.
- **Token values / names:** `DESIGN-SYSTEM.md` canonical block is authoritative
  for the plate; `theming.md` + `packages/tokens/src/lib/aurora.css` are authoritative for
  the shipping app.
- **Judgement / "is this good?":** the art direction wins on taste;
  `DESIGN-SYSTEM.md` wins on mechanics. Charts: the `dataviz` skill wins on
  method, `dataviz.md` wins on judgement.
- **Frozen exemplars are gold:** the frozen web exemplars and the nine LOCKED `chart-*` plates (`dataviz.md`) are frozen references,
  not raw material. "Board treats highest N as latest" applies only to a screen
  you are *actively iterating*, never to these frozen targets. (Note the two
  frozen sets version differently on purpose: web exemplars freeze at **v3** — ignore
  v5–v9 experiments; the chart set freezes at each plate's *named* version, which
  ranges v3–v9. Always cite the exact plate name.)

---

## Open reconciliation items

These are cross-doc conflicts or repo changes that need a real decision — they
are **not** fixed inline because each is load-bearing. Resolve on the persistence
PR (or a design-director ruling) and then sync all docs at once.

1. **Sphäre swatch quartet — ratified-with-money-hues vs. unratified-keep-money-hues-out.**
   `dataviz.md`'s palette section ("The cut-purple palette") presents the four `--sphere-*` hues as "validated once, frozen"
   and sets three of them to the **money `--type-*` hues** (Ideeller `#1f9e76` =
   `--type-einnahme`; Vermögensverwaltung `#a64d79` = `--type-ausgabe`;
   Wirtschaftlich `#7c3aed` = `--type-spende`; Zweckbetrieb `#3b82f6` new blue).
   But the art direction says the quartet is **UNRATIFIED** and must
   **not reuse the money `--type-*` hues** (money/sphere cross-talk), and
   `DESIGN-SYSTEM.md` + `theming.md` both call it unratified. **Decision needed:**
   accept dataviz's money-hue quartet (and amend the art direction), or pick a
   distinct non-brand, non-money quartet. Until resolved, the standing rule holds:
   never render all four spheres with one brand-gradient swatch.

2. **Resolved 21.10.2026: the plate tokens follow the app.** The
   `--chart-1..5` slots are gone from `packages/tokens/src/lib/aurora.css`, and Dark
   (the app's Nacht) ships in the app for every surface. The plate stylesheet's
   token blocks (Light and Nacht) are now generated from `aurora.css` by
   `pnpm kit:gen` between `kit:gen tokens … begin/end` markers, and a drift
   test fails when they disagree. The plate stylesheet and its test stay with
   the plates in the app; plate-only tokens (rulers, shorthands) stay
   hand-written below the markers.

3. **`--type-*` ↔ `--color-type-*` (and `--sev-*` ↔ `--color-severity-*`) rename
   on persistence** (`theming.md`). The plate shorthand collapses the app's
   `--color-<category>-…` prefix. Same tokens, same values — apply the mapping
   table when moving any plate decision into a component; don't inline a shorthand
   name in shipping code.

4. **dataviz.md invents chart tokens absent from the canonical block.** It uses
   `--warn` / `--over` (should map to `--sev-warn` / `--sev-critical`) plus
   `--dataviz-growth[-strong]`, `--dataviz-deficit[-strong/-tint]`,
   `--dataviz-crosshair` (`#c7c0d2`), `--dataviz-halo` (`#fff`) and `--dv-bar`,
   none of which exist in `DESIGN-SYSTEM.md`'s canonical `:root` (only
   `--dataviz-paid` / `--dataviz-track` do). This breaks the O4 token contract
   ("every named token must exist in the canonical block"). Either add these to
   the canonical block (and to the app contract as `--color-dataviz-*`) or rename
   them onto existing tokens.

5. **dataviz.md per-chart example numbers are superseded.** The per-chart
   walkthroughs still quote pre-reconciliation figures that the fixture dataset
   marks wrong: Freigrenze `15.750 € · 31,5 %` → **`2.630 € · 5,3 %`**; Beiträge
   ring `17 von 20 · 85 %` → **`14 von 20 · 70 %`**; Saldo hero `13.480,00 €` →
   **`13.480,45 €`**; Sphären totals → the fixture dataset's Sphären table. Re-render the affected LOCKED
   chart plates against the fixture dataset, then sync the numbers quoted in dataviz.md's "Robust at real scale" and "Per-chart look + when" sections.

6. **Spacing / motion / type tokens named in the art direction but not in the canonical
   block.** The art direction references `--sp-1…--sp-7`, `--dur-fast/--dur/
   --dur-overlay`, and a fixed type ramp, and says "`DESIGN-SYSTEM.md` holds the
   authoritative token values" — but the canonical `:root` block omits them.
   Either add them to the canonical block or downgrade the prose to "scale, not
   token." (`--amt-col` / `--act-col` are correctly per-plate — leave those out.)

7. **The § 64 AO Freigrenze of 50.000 € is a design placeholder, not the statute.**
   The fixtures flag that the real statutory figure since 2021 is **45.000 €**;
   the kit keeps 50.000 € to match the locked Freigrenze plate. Consistent across
   docs (dataviz uses 50.000 too), but **confirm the number before any real-user
   launch** and re-render if it changes.
