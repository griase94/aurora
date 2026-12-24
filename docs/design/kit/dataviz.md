# dataviz.md — the Aurora chart doctrine

The single source of **taste** for every chart, meter, ring, sparkline and stat
tile in an Aurora app. The bundled **`dataviz` skill** owns the
*mechanics* (the form heuristic, the six-check colour formula, `validate_palette.js`,
mark specs, interaction rules) — read it before writing chart code. **This** doc
tells you which of those mechanics we picked, why, and what the result must look
like. When the two disagree: the skill wins on method, this doc wins on judgement.

This doctrine is **grounded in nine LOCKED plates** — the frozen gold standard.
When in doubt, open the plate and match it:

| Job | Plate | Form |
|---|---|---|
| Time comparison (money in vs out) | the cashflow chart plate, version 3 | diverging column pair + neutral net line |
| Part-to-whole (sphere composition) | `chart-sphaere-v7.html` | sorted horizontal bars + share |
| Ranking (top posts) | `chart-kategorien-v4.html` | ranked horizontal bars + „Sonstige" |
| Gauge / progress (§ 64 AO limit) | `chart-freigrenze-v5.html` | arc gauge + zone track |
| Status (Beiträge state) | `chart-beitraege-status-v6.html` | readout + segmented meter (**not a chart**) |
| Cumulative trend (Beitrags-Eingang) | `chart-beitrag-verlauf-v5.html` | cumulative area to a target line |
| Waterfall / result (EÜR) | `chart-euer-struktur-v9.html` | two-sided bars + overhang result strip |
| Trend (Saldo over year) | `chart-saldo-verlauf-v7.html` | hero figure + interactive sparkline |
| Stat / sparkline (dashboard KPIs) | `chart-stat-tiles-v8.html` | KPI row, each with the mini-viz that fits |

Each plate is rendered at desktop and mobile width; re-render it when it changes.

---

## 1 · FORM BY JOB — the data's job picks the chart

Decide the form **before** colour. Name the reader's job in one verb, then read
the row. Sometimes the honest answer is *not a chart* — a number read straight is
faster than a chart of one number.

| The reader must… | Job | Aurora form | Plate |
|---|---|---|---|
| See money **in vs out** per period | time-comparison | Columns from a shared zero — Einnahmen up (green), Ausgaben down (rose) — with a **recessive ink net-line** over them | cashflow, version 3 |
| See how a total **splits** across ≤ ~8 named parts | part-to-whole | **Sorted horizontal bars**, biggest first, betrag + share at the bar end | sphaere-v7 |
| Find the **biggest** items and their gap | ranking | **Ranked horizontal bars** (rank digit as index), one hue, betrag + share direct-labelled | kategorien-v4 |
| Read **one ratio against a fixed limit** | gauge / progress | **Arc gauge** with a zone track (safe → warn → over); the value reads as a hero number in the arc | freigrenze-v5 |
| Read **who's in which state** + how much | status | **Readout + segmented status meter** — not a diagram. Four states as a list, each with count + share + betrag | beitraege-status-v6 |
| Watch progress **accumulate toward a goal** | cumulative-trend | **Cumulative area** climbing to a dashed target line; the gap at the right edge is the open rest (amber) | beitrag-verlauf-v5 |
| See both sides **and the result** | waterfall / result | **Two-sided bars** (Einnahmen block, Ausgaben block) on one €-axis + a **result overhang strip** whose gap *is* the surplus | euer-struktur-v9 |
| Follow **one number over time** | trend | **Hero figure + interactive sparkline** — the current value leads, the line is achs-less context | saldo-verlauf-v7 |
| Scan **several headline numbers** | stat / sparkline | **KPI row of stat tiles**, each carrying the mini-viz that fits its own metric | stat-tiles-v8 |

### Sometimes NOT a chart
The most common way a chart misses its point is being a chart at all.

- **One current value (+ maybe a delta/trend)** → a **stat tile** (value · delta ·
  sparkline), never a one-bar bar chart. (saldo-verlauf, every stat-tile.)
- **A handful of headline numbers** → a **KPI row** of tiles, never a grouped bar. (stat-tiles-v8.)
- **A set of states with counts + amounts** → a **readout** (headline € + a list),
  never a pie of the states. The Beiträge-Status plate is *deliberately not a chart*:
  „Ein Readout statt eines Diagramms." (beitraege-status-v6.)
- **More than ~7–8 meaningful classes** → a **table** (or table + chart). Past that,
  fold the tail into **„Sonstige"** (kategorien-v4) or facet.
- **A single ratio against a limit** → a **meter/gauge** on one same-hue track,
  never a 2-slice pie. (freigrenze-v5.)

---

## 2 · THE CUT-PURPLE PALETTE — colour by meaning, always from tokens

Every chart colour does exactly **one semantic job**, and it is **always a token**
so a theme change repaints every chart at once. Never eyeball a hex into a chart.
The app's brand pink (`--primary #ff1e8c`) is **chrome, not data** — it lives in
eyebrows, section keylines and links; a bar is **never** pink.

> `--ink-300` moved from `#9c92ae` to `#968ca8` on 14.09.2026 — one L
> step darker, hue and chroma held, night rung unchanged. The rule for which
> files in this archive follow the code and which keep their old numbers is
> written down once, in the art-direction notes above the
> per-token contrast reference: a lookup moves, a record does not.

### The semantic map

Light and Dark are the values `packages/tokens/src/lib/aurora.css` resolves to (regenerated
25.10.2026; the consuming app's doc-drift test fails when a row drifts).

| Meaning | Token | Light | Dark | Used for |
|---|---|---|---|---|
| **Money / positive / income** | `--type-einnahme` | `#1f9e76` | `#4dd3a5` | Einnahmen bars, Saldo line, cumulative area, „im Plus" |
| ↳ income text | `--einnahme-text` | `#137053` | `#4dd3a5` | green amounts and labels |
| ↳ income tint | `--type-einnahme-tint` | `#ebf5f1` | `#25352e` | area fills, positive tinted cards |
| **Ausgaben / expense** | `--money-expense` (alias `--type-ausgabe`) | `#b1407b` | `#e87bba` | Ausgaben bars/columns (rose, **not** red) |
| ↳ expense text | `--money-expense-text` | `#953467` | `#e87bba` | Ausgabe amounts |
| ↳ expense tint | `--money-expense-tint` | `#f9ecf1` | `#392931` | rose tinted cards |
| **Spende — only** | `--type-spende` | `#7c3aed` | `#a78bfa` | Spenden category, and nowhere else as identity |
| **Neutral trend / all text** | `--ink-900` … `--ink-300` | `#181320` … `#8e8899` | `#f5f1fb` … `#7d768f` | the net-line, axis text, labels, muted values |
| **Approaching a limit (Achtung)** | `--sev-warn` · `--sev-warn-text` | `#f59e0b` · `#b45309` | `#f59e0b` · `#fbbf24` | gauge warn-zone, the open-rest gap |
| ↳ warn mark on card | `--sev-warn-accent` | `#ba7c16` | `#f59e0b` | a warn dot or tick (≥ 3:1 on card and on the `--muted` hover ground) |
| **Over a limit / overdue-hard** | `--sev-critical` · `--sev-critical-text` | `#dc2626` · `#b91c1c` | `#d32f2f` · `#ff7777` | § 64 AO over-zone „Steuerpflichtig", overdue rows |
| **Deficit / Fehlbetrag / Überfällig** | `--au-chart-negative` (old name `--dataviz-deficit`) · `--au-chart-negative-strong` | `#e11d48` · `#be123c` | `#ef5077` · `#ff6b8f` | a minus result strip, Rückstand, Fehlbetrag |
| **Paid / erlassen / Sonstige** | `--dataviz-paid` | `#9b7fbe` | `#b9a3e0` | the muted lilac — **used sparingly**, only for a settled/out-of-competition class |

### The four Sphären (the one true categorical set)
The only place Aurora uses **categorical** colour is the four Gemeinnützigkeits-Sphären.
Fixed hues, validated and guarded:

| Sphäre | Token | Light | Dark |
|---|---|---|---|
| Ideeller Bereich | `--sphere-ideeller` | `#0092b1` (petrol) | `#72dee8` |
| Zweckbetrieb | `--sphere-zweckbetrieb` | `#383b8e` (indigo) | `#666fce` |
| Vermögensverwaltung | `--sphere-vermoegen` | `#c07250` (terracotta) | `#feb38d` |
| Wirtschaftl. Geschäftsbetrieb | `--sphere-wirtschaftlich` | `#615e01` (olive) | `#95a238` |

Values as shipped (owner decision, 24.10.2026, re-spaced; Zweckbetrieb stepped
darker on 25.10.2026 to clear the info blue and olive under tritanopia). Validator run
(`validate_palette.js --pairs all`; Light surface the card `#ffffff`, Dark the card `#191623`):

| Check | Light | Dark |
|---|---|---|
| Lightness band | **outside** for indigo (L 0.40; band 0.43 to 0.77) | **outside** for three of four (L 0.58 to 0.84; band 0.48 to 0.67) |
| Chroma floor | pass (≥ 0.10) | pass (≥ 0.10) |
| CVD separation, worst pair | 12.2 (wirtschaftlich/vermögen, protan); tritan 12.5 | 12.3 (wirtschaftlich/vermögen, protan); tritan 14.2 |
| Normal-vision floor, worst pair | 19.5 (wirtschaftlich/vermögen) | 19.8 (vermögen/ideeller) |
| Contrast vs surface | ≥ 3.64:1, ≥ 3.28 on the hover ground | ≥ 4.01:1, ≥ 3.68 on the hover ground |

**Re-spaced from the pick, on purpose.** The money-and-Sphären option named L 0.44 / 0.50 / 0.66 / 0.72
(olive < petrol < Zweckbetrieb < terracotta) with Dark at +0.2 L in the same order. Those values
fail as written: Vermögen measures 2.57:1 on white, Ideeller is out of the sRGB gamut, and
the Dark Zweckbetrieb lands on the info blue. A first revision kept the order idea and lifted
Dark by +0.2 L, which put the Dark Zweckbetrieb (`#8d96fd`) ΔE 4.3 from the Spende violet
(`#a78bfa`), 0.6 for a deuteranope. The shipped set keeps clear of every neighbour instead:

- **Indigo is the darkest sphere in both themes.** In Dark the Spende violet and the info
  blue sit at L 0.71 to 0.78, so the only room for a blue-violet sphere is below them
  (L 0.58). Its Dark dot reads at 4.0:1 (APCA Lc 30), a pass for a mark but the quietest
  dot of the four. The other Dark dots read at Lc 47 to 76. It cannot climb far: at
  L 0.60 (4.3:1) the ink sits ΔE 12.1 from the info text, and from about L 0.62 the dot
  falls under the Spende floor (ΔE 10) and olive under tritanopia (12). In Light the
  same squeeze makes it the heaviest dot (9.6:1 against petrol's 3.65): every indigo
  lighter than L 0.42 lands on the info blue or the selection indigo. The weight is a
  trade-off on the owner's palette, so it is the owner's pick.
- **Light indigo sits under the validator's band (L 0.40, band from 0.43).** Inside the band
  no indigo clears both the info blue (ΔE 12 in mark and text) and olive under tritanopia
  (ΔE 12); a search over every Zweckbetrieb and olive step in the band found none. The band
  keeps a mark from reading as ink: at L 0.40 and chroma 0.135 the indigo stays a colour
  next to the ink-900 text (L 0.19). This and the Dark band are the two accepted FAILs.
- **Lightness parts a dark pair from a light pair.** Indigo < olive under petrol and
  terracotta, in both themes. Inside each pair hue carries the difference (blue against
  yellow, cyan against orange): petrol and terracotta are one grey in a b/w print, which
  is why every sphere carries its name (badge text, legend, direct label).
- **Dark petrol stays at L 0.84.** A calmer petrol at L 0.75 to 0.80 lands on the info
  blue (ΔE 6 to 8); 0.84 keeps 10.0 with chroma cut from 0.12 to 0.10, so it glares less
  than the round-1 cyan.
- **The upper Dark pair leaves the validator's Dark band.** Inside the band a set can pass
  the CVD check, but there is no room for indigo under the cool marks and petrol above
  them at the same time. The band FAIL is the known, accepted deviation.

**Distance to the meaning marks (guarded).** Every sphere keeps ΔE ≥ 10 from every money
type, status mark, the selection ink and the brand, in both themes, and ≥ 8 under protan
and deutan from the cool marks (Spende, info, selection). Zweckbetrieb against Spende:
18.8 Light / 13.7 Dark (CVD 17.1 / 11.4). Against info (floor 12, both themes): mark
13.6 / 21.1, text against the Zweckbetrieb ink 22.4 / 12.6, hue gap 27°. One named exception: terracotta against the Light warn
mark (`--sev-warn-accent`) is 6.2, floor 6 (8.2 until the warn mark stepped darker to hold 3:1 on
the `--muted` hover ground, 26.10.2026); further from amber, terracotta lands on the
critical red or under the CVD floor against olive. Under CVD the warm spheres meet the red
and green marks, which no four-hue set avoids; status marks always ship with an icon and a
label, spheres with their name.

**Info beside every sphere (guarded).** A StatusPill and a SphereBadge share list rows,
so the info blue is measured against all four, not only Zweckbetrieb. Ideeller is the
close one: mark ΔE 11.1 Light / 10.0 Dark (CVD low 7.4, Dark tritan), info text against
the Ideeller ink 9.0 / 11.9. Petrol cannot reach 12 there: it sits between the Einnahme
green (frozen by charts and mail) and the info blue (the owner's info-blue value), and a search of
every in-gamut petrol that keeps its other floors topped out at 11.3. The guard holds
every sphere to ΔE ≥ 10 from the info mark (≥ 7 under protan, deutan and tritan) and
≥ 8.5 between the info text and the sphere ink; the pill and the badge always carry
their words.

- **Badges and running text wear the `-ink` rung:** the sphere 24 % towards black in
  Light, 20 % towards white in Dark. Both hold 4.5:1 on the sphere's tint and the card
  (the Dark Zweckbetrieb ink 4.7:1 on its tint). The inks carry the sphere's name as
  text, so their floor is lower than the marks': ΔE ≥ 12 between any two inks, ≥ 9
  under protan, deutan and tritan (measured lows: Light vermögen/wirtschaftlich protan
  9.2, Zweckbetrieb/wirtschaftlich tritan 9.5; Dark 9.8). Guarded.
- Tints are the one formula (13 % Light, 18 % Dark). One source differs: the Light
  Wirtschaftlich tint mixes from a brighter olive, `oklch(0.66 0.16 120)`, because olive
  itself at 13 % rendered as grey beige next to the neutral tint (chroma 0.013, ΔE 1.8
  from it); now 0.021 and 2.9.
- The separation gates (normal ≥ 15; protan, deutan and tritan ≥ 12, the owner's bar) and the
  neighbour floor are restated offline in `tests/unit/aurora-theme-contrast.test.ts`.
- Before the re-spacing the set failed: olive/terracotta ΔE 5.3 under protanopia and petrol/blue 14.3
  in Light.

Petrol / indigo / terracotta / olive is a **CVD-separated** four-slot set under protan,
deutan and tritan (two cool, two warm). Vermögensverwaltung is **terracotta, not the money
`--money-expense` rose** (`#b1407b`): reusing that hue would let a Vermögens-bar read as an
Ausgabe (money/sphere cross-talk). Do not add a 5th sphere hue; there
is no 5th sphere.

### Palette report (generated)

The consuming app's palette script regenerates this table and the palette
report its chart pages show in their „Reading the chart" chapter from
`aurora.css`; its palette-report test fails when either drifts.

<!-- palette-report:start (generated by scripts/dataviz-palette.ts; do not edit) -->

Every chart series, its Light and Dark value and its contrast on the card:

| Series | Token | Light | Dark |
| --- | --- | --- | --- |
| Ideeller Bereich | `--sphere-ideeller` | `#0092b1` (3.65:1) | `#72dee8` (11.29:1) |
| Zweckbetrieb | `--sphere-zweckbetrieb` | `#383b8e` (9.61:1) | `#666fce` (4.01:1) |
| Vermögensverwaltung | `--sphere-vermoegen` | `#c07250` (3.64:1) | `#feb38d` (10.21:1) |
| Wirtschaftl. Geschäftsbetrieb | `--sphere-wirtschaftlich` | `#615e01` (6.75:1) | `#95a238` (6.36:1) |
| Einnahme | `--type-einnahme` | `#1f9e76` (3.38:1) | `#4dd3a5` (9.47:1) |
| Ausgabe | `--money-expense` | `#b1407b` (5.40:1) | `#e87bba` (6.75:1) |
| Spende | `--type-spende` | `#7c3aed` (5.70:1) | `#a78bfa` (6.54:1) |

Closest pair, OKLab ΔE ×100 (Machado 2009 simulation for colour-vision deficiency):

| Vision | Sphären, Light | Sphären, Dark | All seven, Light | All seven, Dark |
| --- | --- | --- | --- | --- |
| normal | 19.5 (Vermögensverwaltung / Wirtschaftl. Geschäftsbetrieb) | 19.8 (Ideeller Bereich / Vermögensverwaltung) | 10.7 (Ideeller Bereich / Einnahme) | 10 (Ideeller Bereich / Einnahme) |
| protan | 12.2 (Vermögensverwaltung / Wirtschaftl. Geschäftsbetrieb) | 12.3 (Vermögensverwaltung / Wirtschaftl. Geschäftsbetrieb) | 7.9 (Vermögensverwaltung / Einnahme) | 3.8 (Vermögensverwaltung / Einnahme) |
| deutan | 16.5 (Vermögensverwaltung / Wirtschaftl. Geschäftsbetrieb) | 12.9 (Ideeller Bereich / Vermögensverwaltung) | 6.4 (Vermögensverwaltung / Einnahme) | 7.1 (Einnahme / Ausgabe) |
| tritan | 12.5 (Zweckbetrieb / Wirtschaftl. Geschäftsbetrieb) | 14.2 (Zweckbetrieb / Wirtschaftl. Geschäftsbetrieb) | 1.8 (Ideeller Bereich / Einnahme) | 5.5 (Ideeller Bereich / Einnahme) |

<!-- palette-report:end -->

### Palette rules
- **Colour follows the entity, not the row.** Ideeller is always petrol, even when
  filtered out of a view. Never recolour-on-filter or colour-by-rank.
- **A ranking or ranking-like list is ONE hue, not a rainbow.** kategorien-v4 paints
  all 13 Ausgaben bars the *same* Mulberry — length already encodes magnitude; spending
  the identity channel on it is a value-ramp anti-pattern. Only `--dv-bar` swaps to
  recolour the whole set green (Einnahmen) or ink (Projekte).
- **Never value-ramp nominal categories** (darker-where-bigger on products/teams).
- **Validate categorical sets** with the skill's `validate_palette.js` (adjacent
  ΔE ≥ 12, or 8–12 *with* secondary encoding) before freezing. The Sphären set and
  any new categorical set must pass. Sequential/diverging ramps are exempt (they FAIL
  the categorical check by design — don't "fix" a good ramp).

### Money roles on one page (27.10.2026)
- **Ausgaben are Mulberry** (`--money-expense-text` for text, `--money-expense` for
  marks). A figure in a row, column or group head named „Ausgaben" is unsigned; the
  minus appears only in a ledger line that subtracts it (Einnahmen − Ausgaben = …).
- **A result is green or red, never Mulberry.** An Überschuss wears the Einnahme
  green, a Fehlbetrag the critical red (`--sev-critical-text`), in the hero, the
  Summenvergleich, the Sphären matrix and every YearCard state. The result names
  itself by its sign („Überschuss" / „Fehlbetrag"), never „Saldo".
- **One Sphären order per page.** Beside the Vier-Sphären-Matrix a Sphären chart uses
  the canonical order (`SphaerenBars order="canonical"`), not a ranking.
- **One precision per family.** Cents wherever a ledger stands beside the figure,
  whole euros otherwise (StatTiles); a component's variants share one default.
- Guarded by the consuming app's money-roles test.

---

## 3 · THE NON-NEGOTIABLES

Applies to every chart, every plate. A plate that breaks one is a regression.

1. **One axis. Ever.** No dual-y. If two series live on different scales, split into
   two charts or index both to a common base. (cashflow keeps Einnahmen/Ausgaben on
   one €-axis; the net-line rides the *same* scale.)
2. **Thin marks.** Bars/columns ≤ 24px thick — cap them, let the band's leftover be
   air. Lines 2px, round cap/join. Saturated fill is for small marks, never big blocks.
3. **4px rounded data-end, square at the baseline.** Every bar and column. Ring dots ≥ 8px.
4. **2px surface gaps do the separating** — between stacked segments and adjacent
   bars, and as a 2px surface ring (`--dataviz-halo #fff`) on overlapping dots. **Never
   a stroke/border** around a mark to separate it.
5. **Recessive hairline grid.** Gridlines & axes are 1px **solid** `--hairline`
   (`rgb(36 24 48/.06)`), one step off surface. **Never dashed** for a grid (dashing is
   reserved for a *target/threshold* line, e.g. the Jahresziel in beitrag-verlauf).
6. **Legend present for ≥ 2 series; none for a single series** (title names it).
   Direct-label *selectively* — the endpoint, the extreme, the one that matters —
   never a number on every point.
7. **Text wears ink tokens, never the data colour.** Bars/lines/areas carry the
   series hue; labels, values, axis text use `--ink-*`. Identity comes from the
   coloured mark *beside* the text (a dot, a swatch), not coloured text. Exception:
   a label *inside* a filled segment picks white or ink by luminance.
8. **de-DE numbers, always.** `12.345,67 €` — comma decimal, point thousands, real
   minus `−` (U+2212), € after the number with a hairline space. `tabular-nums` only
   in aligned columns (tables, axis ticks); hero/stat values use proportional figures.
9. **Deficits render as first-class form, not an error.** A minus is the same bar
   growing the other way (sphaere left-of-zero; euer result strip flips green→rose;
   saldo dips below the line) — never a broken axis or a red exclamation as the only cue.
10. **The container includes the axis band.** Size to plot + x-axis labels; never a
    fixed height that clips ticks into a tiny nested scroll.

---

## 4 · MOBILE IS HOVER-FREE

A phone has no hover, so on mobile **the value is printed, not tucked into a tooltip.**
Every mobile shot in the locked set proves it — the annotation literally reads
„HOVER-FREI" / „RUHEZUSTAND".

- **Reflow, don't shrink.** Desktop's side-by-side becomes a single column; the
  desktop hover-card becomes a **fixed readout card** rendered inline (cashflow:
  „AUSGEWÄHLTER MONAT · ANTIPPEN ZUM WECHSELN" sits *under* the chart; sphaere shows
  the tapped bar's detail as a persistent card).
- **Every value is on the page.** Ranking betrags, sphere shares, status amounts,
  cumulative stand — all printed beside their mark. Nothing is gated behind a tap.
- **Tap = navigate, not reveal.** On mobile the whole tile/chart is a link to its
  full page (stat-tiles: „tippen öffnet die Seite"). Tapping a bar may swap the
  inline readout (cashflow month-switch), but it never *unlocks* a hidden number.
- **Denser is fine, hidden is not.** Shorten labels (Öff. Zuschüsse, Veranst.-Erlöse),
  drop to a table-like row (euer mobile), but keep the number visible.

---

## 5 · ROBUST AT REAL SCALE

Charts must survive real Vereins-data, not just the demo. The locked plates each
carry a stress case.

- **Many categories → horizontal + „Sonstige".** Vertical columns die past ~8 labels;
  go **horizontal** so names sit on one line and the list grows *down*, not into the
  gutter. Beyond ~8–10 rows, fold the tail into a **„Sonstige" sammelposten**, drawn in
  muted `--dataviz-paid`, „außer Konkurrenz" (kategorien-v4: 13 → Top 8 + Sonstige;
  euer-v9: „Ab ~10 Kategorien je Seite faltet der Rest in ‚Sonstige'").
- **Many members → ring + absolute, not boxes.** „17 von 20" is a **proportional ring
  / meter + the absolute count**, never 20 little squares to count. Beiträge-Quote reads
  „17 von 20 · 85 %"; a segmented meter shows the Soll split by state. Boxes-per-member
  don't scale and can't show partial states.
- **Deficits stay clean.** sphaere: a negative Sphäre grows its bar *left of zero*,
  form unchanged. euer: the overhang strip flips green→rose and reads „−1.800 €
  Fehlbetrag" with identical geometry. saldo: the line simply crosses below. No
  special-case layout, no broken axes — the minus is just data.
- **Long money values don't break the tile.** Hero figures split the decimals to a
  smaller weight (`14.820,45 €`) so the euros stay dominant and the tile keeps its shape.

---

## 6 · PER-CHART LOOK + WHEN

Each of the nine, at a glance: what it is, its form, its interaction.

### cashflow (plate version 3) — Monatlicher Cashflow
- **When:** money in vs out across the 12 months of a Buchungsjahr, with the running net.
- **Look:** columns from a shared zero line — **Einnahmen green above, Ausgaben rose
  below** — with a quiet **ink net-line** (`--ink-900`, 2px) laid over them. No fixed
  value-labels on the plot; the axis carries magnitude. A month is „im Minus" purely
  because its net dot dips under zero.
- **Interaction:** desktop crosshair snaps to the month; one hover card lists Einnahmen
  · Ausgaben · Netto. Mobile prints the selected month in a fixed card under the chart;
  tap a month to switch.

### sphaere-v7 — Sphären-Komposition
- **When:** how the year's total splits across the four Gemeinnützigkeits-Sphären.
- **Look:** **sorted horizontal bars**, biggest first, each in its frozen sphere hue;
  **betrag + share** (`8.240 € · 59 %`) sit at the bar end. Bars grow from a shared
  zero, so a **deficit sphere grows left of zero** — the plate ships that stress case.
- **Interaction:** hover/focus a bar → detail card (betrag, Anteil, vom Gesamt). Mobile
  leads with a „Einnahmen gesamt" hero, lists bars with inline share, tap → detail card.

### kategorien-v4 — Top-Posten Ranking
- **When:** the biggest posts (Ausgaben / Einnahmen / Projekte) and the gaps between them.
- **Look:** **ranked horizontal bars**, rank digit as the index, **one hue for the whole
  set** (rose here; `--dv-bar` swaps green/ink), betrag + share direct-labelled — no hover
  needed. The **#1 „GRÖSSTER POSTEN"** is highlighted; the tail folds into a muted
  **„Sonstige"** row drawn außer Konkurrenz.
- **Interaction:** fully static — everything is on the page, desktop and mobile alike.

### freigrenze-v5 — Wirtschaftlicher Spielraum (§ 64 AO)
- **When:** one ratio — Umsatz against the fixed 50.000 € Freigrenze of § 64 AO.
- **Look:** an **arc gauge** with a hero € in the middle (`15.750 €` · „31,5 % der
  Freigrenze"), a **zone track** green → **amber „Achtung" (40–50k)** → **red
  „Steuerpflichtig" (>50k)**, and a headline **„freier Spielraum" card**. A linear
  zone-bar under it restates where the Verein sits.
- **Interaction:** the readout is *always visible*; hover only enhances. Mobile identical, stacked.

### beitraege-status-v6 — Beiträge-Status (a readout, not a chart)
- **When:** who has paid, and how much is in the Kasse.
- **Look:** **Beitragskasse € as the headline left** (`975,66 € von 1.393,80 € Soll`),
  the four states as a **clear right-hand list** — Bezahlt (green ✓) · Offen (amber) ·
  Überfällig (deficit red) · Befreit (muted, „außer Konkurrenz" hatch) — each row naming
  **count · share · betrag**. A slim segmented meter splits the Soll by state.
- **Interaction:** none needed — „kein Hover, kein Antippen nötig." Every number is printed.

### beitrag-verlauf-v5 — Beitrags-Eingang übers Jahr
- **When:** cumulative Beitrags-Eingang climbing toward the Jahresziel.
- **Look:** a **cumulative green area** rising month by month to a **dashed ink target
  line** („Jahresziel · 1.393,80 €"); the **amber gap at the right edge is the offene
  Rest**. A hero readout gives Stand · % erreicht · offen · Mitglieder gezahlt.
- **Interaction:** desktop crosshair → month card (kumuliert · offen · % · Mitglieder).
  A **table-view twin** prints every month's stand. Mobile shows the current month card
  + the area; tap a month for its stand.

### euer-struktur-v9 — EÜR-Ergebnis
- **When:** the full EÜR — every Einnahmen/Ausgaben category and the resulting Überschuss.
- **Look:** **two labelled blocks on one shared €-axis** — Einnahmen (green) sorted, then
  Ausgaben (rose) sorted — each row **name + betrag direct at the bar**, scaling to 15+
  categories without stacking or wrapping. A **result strip** below compares the two sums;
  the **green overhang gap *is* the +6.050 € Überschuss** (flips to a rose „−1.800 €
  Fehlbetrag" strip in a minus year — the plate ships that case).
- **Interaction:** hover a bar → Anteil an der Gruppe + Gruppensumme. Mobile reflows to
  a result-first card, then a compact two-block table.

### saldo-verlauf-v7 — Saldo-Verlauf (trend)
- **When:** the running Kontostand across the year — the one number a page leads with.
- **Look:** a **hero figure** (`13.480,00 €`) with a signed **Δ chip** (green „+2.300 €
  · +20,6 % seit Jahresbeginn") and an **achs-less 12-point sparkline** as context;
  Tief- and Höchststand are marked without hover.
- **Interaction:** desktop crosshair snaps to a month; the hero value + label swap with
  it, tooltip gives Saldo + both Δ. **Resting state shows the current month (Dez).** A
  table view is embedded for screen readers. Mobile is the resting hero + sparkline, hover-free.

### stat-tiles-v8 — Dashboard-Kennzahlen
- **When:** the dashboard's KPI row — several Vereins-Kennwerte, each linking to its page.
- **Look:** one tile per metric, each carrying **the mini-viz that fits it**: Saldo as a
  **green area sparkline**, EÜR as a two-bar Einnahmen/Ausgaben split, Beiträge as a
  **proportional ring** („17 von 20" · 85 %), offene Forderungen as an **age-banded
  schiene**, Freigrenze as a **zone meter**. Every betrag printed; every tile a link.
- **Interaction:** desktop hover enhances the lead tile (Saldo month card); the rest are
  static. **Mobile reflows to one column, hover-free — tapping a tile opens its page.**

---

## 7 · INTERACTION — dense on desktop, direct on mobile

The hover layer is part of the deliverable, not an upgrade — but it **enhances, never
gates**. Every value a tooltip shows is also reachable via a direct label or the
table-view twin, and keyboard focus shows the same as hover.

### Desktop hover cards
- **Fixed-position, no jitter.** The card sits at a stable anchor (cashflow/beitrag-verlauf
  pin it to a corner of the plot; saldo/sphaere anchor near the mark) and does **not**
  chase the pointer pixel-for-pixel — a card that trembles under the cursor is a defect.
- **Crosshair finds the X on lines/columns.** A vertical hairline (`--dataviz-crosshair
  #c7c0d2`) snaps to the nearest month; the reader aims at a date, never at a 2px line.
- **On bars/segments/cells, the mark is the hit target** — no crosshair; the bar lifts
  slightly on hover to confirm the hit. Hit area includes the 2px gap and meets ~24px.
- **One card, every series.** The readout lists all series at that X (Einnahmen · Ausgaben
  · Netto together), so the pointer never has to land on a specific line.
- **Values lead, labels follow** in the card (the legend's hierarchy inverted). Rows key
  their series with a short **line/dot**, not a filled box. Insert any data-derived label
  with `textContent`, never `innerHTML`.

### Mobile & static
- **Direct values, no tooltip** (see "Mobile is hover-free" above). The desktop card's content becomes an inline
  fixed readout; tapping navigates.
- **A table-view twin** backs every continuous chart (beitrag-verlauf, saldo) — the
  WCAG-clean, screen-reader path, and the home for any value pushed off its mark.

---

*Mechanics → the `dataviz` skill (`references/` + `validate_palette.js`). Taste,
tokens and the nine locked forms → this doc. Tokens are authoritative in
`DESIGN-SYSTEM.md`; the judgement bar is the art direction. When in doubt, open the
plate.*
