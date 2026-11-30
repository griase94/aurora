# Aurora Mockup Kit — the contract every builder & reviewer follows

You are producing **self-contained HTML "design plates"** for the reference app
(a club bookkeeping app). Every mockup is ONE `.html` file with all CSS inline, no local
asset deps (Inter via Google Fonts CDN + an inline Lucide icon sprite). A plate
shows the screen at **desktop AND mobile**, with light annotation chrome, and —
where the screen has multiple states (empty / filled / error / success) — shows
each state.

## THE GOLDEN RULE — clone, don't reinvent

Do **not** author CSS tokens or components from scratch. **Clone your assigned
reference mockup** (`ref` in your task): copy its entire `<head>` (fonts +
`<style>` + `:root`) and its inline `<svg>` icon-sprite `<defs>` block verbatim,
then replace only the body content with your screen. This guarantees all ~50
plates share one identical design system. Never introduce a new hex color, a new
font, or a new radius — everything you need is already in the tokens below.

## THE PRESERVE RULE — refined work is protected, not raw material

The team's existing reference mockups (dashboard, transaktionen,
members-beitraege, entry-modal, detail-views, inbox, member-portal,
login, eur-uebersicht, jahresabschluss) are **already refined** and are
the **gold-standard design language + quality bar**. When a screen has a base
mockup, your posture is **PRESERVE-AND-POLISH**: keep its layout, information
density, rich component treatments (task rows with tinted icon tiles + buttons +
expandable groups, breakdown cards) and its color treatment. Change **only**
genuine defects. **Forbidden**: wholesale redesign, adding unrequested sections
(e.g. an activity feed), flattening rich components into plain rows, turning
data/amounts pink, merging distinct cards into generic ones. When unsure, change
nothing. Building a *gap* screen? Match the exemplars' density and polish — never
produce something plainer than dashboard. A change that doesn't clearly improve
the screen is a regression; a final art-director gate reverts to the base if so.

## Canonical tokens (identical in every v3 mockup — never edit)

> **Superseded for the app by code.** The block below is the
> plate archive's record and no longer the app's truth: Nacht ships, Ausgabe is
> the `--money-expense` role, the Sphären are petrol / blue / terracotta /
> olive, radius is four roles (6 / 10 / 14 / 24), tints are one formula and
> shadows derive from ink. Read `packages/tokens/src/lib/aurora.css` and
> [`docs/design/tokens/README.md`](../tokens/README.md).

> `--ink-300` moved from `#9c92ae` to `#968ca8` on 14.09.2026 — one L
> step darker, hue and chroma held, night rung unchanged. The rule for which
> files in this archive follow the code and which keep their old numbers is
> written down once, in the art-direction notes above the
> per-token contrast reference: a lookup moves, a record does not.


```css
:root{
--background:#fff; --foreground:#1a1126; --card:#fff; --card-foreground:#1a1126;
--primary:#d6116f; --brand-vivid:#ff1e8c; --primary-strong:#d6116f; --primary-text:#c71e6e; --primary-foreground:#fff;
--secondary:#f6f1fa; --muted:#f6f1fa; --muted-foreground:#6d6481; --accent:#f6f1fa;
--border:rgb(36 24 48 / .08); --input:rgb(36 24 48 / .1); --ring:#c71e6e; --radius:10px;
--gradient-brand:linear-gradient(92deg,#ff1e8c,#a855f7 55%,#3b82f6);
--bg-wash:linear-gradient(135deg,#fff1f6 0%,#f4eeff 52%,#ecf3ff 100%);
--ink-900:#1a1126; --ink-700:#3a3050; --ink-500:#6d6481; --ink-300:#968ca8; --hairline:rgb(36 24 48/.06);
--sev-critical:#dc2626; --sev-critical-text:#b91c1c; --sev-warn:#f59e0b; --sev-warn-text:#b45309; --sev-info:oklch(0.52 0.13 250);
--type-ausgabe:#a64d79; --type-ausgabe-tint:#f7e9f1; --type-einnahme:#1f9e76; --type-einnahme-tint:#e6f6ee; --type-spende:#7c3aed; --type-spende-tint:#efeafb;
--dataviz-paid:#a78bcb; --dataviz-track:rgb(36 24 48/.06);
--shadow-card:0 1px 2px rgb(168 85 247/.05),0 10px 28px -10px rgb(168 85 247/.14);
/* promoted global tokens (were exemplar-only; truly global — clone these too) */
--gradient-brand-soft:linear-gradient(92deg,rgb(255 30 140/.1),rgb(168 85 247/.1),rgb(59 130 246/.1));
--glow-brand:0 3px 10px rgb(255 30 140/.3);
--neutral-open:#b8aecb; /* "merely open" tone — NOT sev-warn orange (reserved for true overdue) */
/* the four Gemeinnützigkeits-Sphären — ratified categorical set: four distinct, non-brand hues; vermoegen is terracotta so NO sphere reuses the money --type-ausgabe hue. Validator run and measurements: dataviz.md */
--sphere-ideeller:#0092b1; --sphere-zweckbetrieb:#383b8e; --sphere-vermoegen:#c07250; --sphere-wirtschaftlich:#615e01; /* owner decision 24.10.2026, re-spaced 25.10.2026, Zweckbetrieb darker on 25.10.2026; Dark values in aurora.css */
/* radius scale (real tokens — never invent an in-between; --r-card == --radius) */
--r-chip:7px; --r-btn:9px; --r-card:10px; --r-hero:14px; --r-pill:999px; --r-phone:42px;
}
```

> **Per-plate layout vars are NOT canonical.** `--amt-col` (fixed amount-ruler
> track) and `--act-col` (fixed action-cluster track) are defined **per plate**,
> sized to that plate's widest amount / widest action cluster — they differ screen
> to screen and are required, not clone-verbatim. Every plate with a € ruler must
> define its own. The quartet of distinct, non-brand `--sphere-*` swatches (one per
> Sphäre) is **ratified in the canonical block above** — green / blue / terracotta /
> violet, a CVD-separated set where no sphere reuses the money `--type-ausgabe` hue
> (see the art direction). Never render all four spheres with the same
> brand-gradient swatch.

### Color discipline (hard rules — reviewers enforce)
- **Pink/brand gradient = identity + primary CTA only.** NEVER for status,
  warnings, or severity. Warnings use `--sev-*`. Money types use `--type-*`
  (Ausgabe rose-mauve, Einnahme green, Spende violet).
- Backgrounds are white / `--bg-wash` / `--muted`. Ink text via `--ink-*`.
- Icons: inline SVG from the Lucide sprite (`<svg class="ic ic-18"><use href="#i-…"/></svg>`).
  **No emoji, ever.** If you need an icon not in your ref's sprite, copy the
  `<symbol>` from `_iconkit.html` (the full kit).

## Plate structure (copy this skeleton from any v3 ref)

```html
<div class="caption">
  <span class="tag">SCREENNAME · v1</span>
  <b>Human title — what this screen is</b>
  <span class="note">One line: the design intent / key decisions.</span>
</div>
<div class="page">
  <div class="section-label"><h2>1 · State name</h2><span class="ln"></span><span class="pill">annotation</span></div>
  <div class="stage"><div class="stage-grid">
    <div>
      <div class="frame-cap">Desktop <span class="dev">1320 px region</span></div>
      <div class="desktop"> …real UI… </div>
    </div>
    <div>
      <div class="frame-cap">Mobile <span class="dev">390 px</span></div>
      <div class="phone"><div class="phone-screen"> …real UI… </div></div>
    </div>
  </div></div>
  <!-- more section-labels + stages for further states -->
</div>
```

## Content rules
- **Real German content**, real-looking Verein data (member names, EUR amounts as
  `12,50 €`, Buchungsjahr 2026, plausible categories/spheres). No lorem, no `{{ }}`.
- **Correct German in a cute, winking voice** — the reference app's tone is playful
  with a wink; keep on-brand charm (e.g. a sign-off such as „die Zahlenwichtel"), never
  cringe. Fix genuine errors only: grammar; domain terms (Auslage, Erstattung,
  Beitrag, Zuwendungsbestätigung; money to an account is „überwiesen" not
  „angewiesen"); consistent du-form. Keep the personality; fix mistakes.
- Money always `de-DE` currency format. Dates `dd.mm.yyyy`.
- Show the screen's real fields/actions/states as described in your task `spec`.
- Both a **Desktop** and a **Mobile** frame are mandatory on every plate.

## Quality bar (this is what makes it "perfect")
Space is used fully and calmly; nothing is cut off, overlapping, or cramped;
every button/label is readable and correctly shaped; alignment is on a grid;
hierarchy is obvious; the mobile frame is a real responsive rethink, not a
squashed desktop. Empty/error/success states exist where the screen has them.

## Done means looked at
Keep each plate self-contained, render it at desktop and mobile width and judge
the actual pixels; fix every layout defect you can see before you call it done.
