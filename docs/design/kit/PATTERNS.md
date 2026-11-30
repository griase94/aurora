# PATTERNS.md — Aurora pattern-library index (a map, not the territory)

The **verbatim** pattern library (one raw file per domain, holding the real,
anti-loss HTML/CSS) stays with the design plates and is not published with
the kit. **This file only maps it:** one section per domain, each pattern named
once (no code). To build a pattern, start from the component that implements it. Taste rules live in the art direction;
token/CSS mechanics in `DESIGN-SYSTEM.md`; chart mechanics in `dataviz.md`.

Total mapped patterns: **114** across 7 domain files.

---

## Shell & navigation

Desktop/mobile AdminShell + MemberShell + shared shell primitives (18 patterns).

- A1 · Desktop shell frame — `.app` / `.chrome` two-column wrapper
- A2 · Glassy sidebar — `.sidebar` (logo chip · nav pills · pinned user chip)
- A3 · Translucent topbar — `.topbar` (year picker · search · gradient shell CTA)
- A4 · Two-rail content grid — `.dash-grid` (main 1fr · side 326px)
- B1 · Phone frame + status bar + mobile top row — `.mob` / `.device` / `.mtop`
- B2 · Mobile prioritised spine — `.mscroll` (order IS the design)
- B3 · Sticky bottom tab bar + raised gradient FAB — `.tabbar` / `.ti` / `.fab`
- B4 · Mobile money-strip size overrides
- C1 · Member shell wrapper — `.shell` / `.shell-body` / `.shell-inner`
- C2 · Member topbar (3-zone) — `.mtopbar` / `.mbrand` / `.mnav` / `.who`
- D1 · Realistic phone frame with notch — `.phone-frame` / `.notch` / `.statusbar`
- D2 · Pinned blurred mobile member header — `.m-topbar`
- D3 · Scroll region — `.m-scroll` / `.m-body`
- D4 · Mobile member tab bar + home indicator — `.m-tabbar` / `.m-tab` / `.m-home`
- E1 · Member hero CTA card — `.hero-cta` (the one primary member action)
- E2 · Member button set — `.btn-primary` / `.btn-ghost`
- E3 · Section-head see-all link — `.sec-head` (sanctioned flat-pink link)
- E4 · Annotation chrome — `.caption` / `.frame-label` / `.stage` / `.section-label`

## Cards & objects-in-cards

Base surfaces + the objects that live inside them (20 patterns).

- 1 · Card (base surface)
- 2 · Hero card (dominant object — Aufgaben)
- 3 · Task row (4-col grid, shared trailing ruler)
- 4 · Ledger row (transaction list, grid rails + persistent chevron)
- 5 · Ledger row — attention / amber variant
- 6 · Status pill (`statechip` / `chip-status`) + severity ladder
- 7 · Beleg chip (receipt-status flag)
- 8 · Tinted icon tile (5 variants) + ledger glyph (24px chip)
- 9 · Flow row (Bewegungen — chip | label | count | amount)
- 10 · Money strip / Saldo card
- 11 · Offen-an-uns headline card (money black-tabular; warn via border + dot)
- 12 · Breakdown / data table (`dt`) — Sphären / all-categories
- 13 · Reference card + section head (see-all link)
- 14 · Progress / meter bar (Beiträge — paid vs merely-open)
- 15 · Money-first detail header (`facts-head`)
- 16 · Triage / queue row (inbox `qrow`, inline-resolvable, unread rail)
- 17 · Success band (optimistic confirm surface)
- 18 · GoBD / state microcopy surfaces
- 19 · Disclosure group + inset tray + sub-row + connector (nested children)
- 20 · Summary / KPI stat card + accent-bar variant

## Detail & forms

Transaction detail header + the full form control set (10 patterns).

- 1 · Money-first detail header (`.detail-head` / `.dh-*`)
- 2 · Read-by-default vs edit-mode shell (auto-height, no-clip)
- 3 · Text input + `.input.num` money-input neutral focus ring
- 4 · Select / faux-select
- 5 · Locked auto-derived field (Sphäre) — two treatments
- 6 · Amount hero input (`.amount-wrap`) — type-coloured, neutral surface
- 7 · Beleg-OR-Verzicht gate (`.gate` + segmented `.seg-btn` + dropzone)
- 8 · Docked form footer — desktop (`.dock-foot`) + mobile (`.m-editbar`)
- 9 · Friction checkbox + graded delete confirm (consequence list w/ climax)
- 10 · Button family (`.btn` + variants) — footer/action controls

## Members / status / structure

The severity ladder, Beitrags-Matrix, triage chips, mobile structure (27 patterns).

- A1 · Status slot — canonical 28px round status glyph (`.slot`)
- A2 · State pill — label beside the slot (`.statepill`)
- A3 · Status chip — pill form for list/queue rows (`.chip` / `.statechip`)
- A4 · Overdue-row treatment (`.over` / `tr.over` / `.mrow.over`)
- B1 · Matrix table shell (`.matrix` + colgroup + current-year band)
- B2 · Matrix name cell — member identity (`.nm-cell`)
- B3 · Cell action-reveal — the in-cell popover (`.curcell` + `.acts`)
- B4 · In-cell action buttons (`.act` — pay / remind / undo)
- B5 · Summary band — hero / warn / plain KPI cards (`.beitr-band`, `.bcard`)
- B6 · Progress / meter bar (`.progress`)
- B7 · Legend + swatches (`.legend`, `.sw`)
- B8 · List-view member rows (`.list-head`, `.mrow`) — alternate view
- B9 · Avatar primitive + initials palette (`.avatar`, `av-*`)
- C1 · Filter chip — canonical triage segment (`.chip` + `.cnt`)
- C2 · Nav pip badge — pending queue count (`.nav-badge`, `.tb-badge`)
- C3 · Beleg chip — receipt-status flag (`.beleg-chip`: have / verzicht / PDF)
- C4 · Row tags — role / origin / freshness (`.tag`: mem / ext / new)
- C5 · Projekt chip — type-coloured project tag (`.prj-chip`)
- C6 · Queue row — triage row grid (`.qgrid`, `.qrow`, unread rail)
- C7 · Queue footer — count + running sum (`.queue-foot`)
- C8 · Empty state (`.empty` / `.orb`)
- D1 · Locked auto-derived Sphäre field (`.sphere-ro` + `.sphere-pill`)
- D2 · Gate line (`.gate-line`, `.ok` flip)
- E1 · Mobile matrix card + year-strip pills (`.mm-card`, `.yr-strip`, `.yr-pill`)
- E2 · Mobile mode switch + Buchungsjahr trigger (`.m-modebar`, `.m-seg`)
- E3 · Mobile action banner + section dividers + list rows (`.m-action-banner`)
- E4 · Mobile FAB + tabbar (create-affordance + nav pips)

## Auth / public / states

Split-hero auth, magic-link states, public submission form, member states (14 patterns).

- P1 · Split-hero auth shell (`.desk` + `.hero`)
- P2 · Auth card (`.authcard` + 4px accent + inner)
- P3 · Magic-link trust framing (`hero-trust` + `.nopw` + `.cta-foot`)
- P4 · Auth State 1 — INITIAL (email field + magic-link CTA)
- P5 · Auth State 2 — SENT (enumeration-safe „Schau in dein Postfach")
- P6 · Auth State 3 — ERROR (inline critical field + warn rate-limit band)
- P7 · Auth State 4 — VERIFY (link-click confirm + device-mismatch note)
- P8 · Mobile auth frame (`.m-band` brand band + `.m-card`)
- P9 · Status-chip system (`chip.st-*` — 5 lifecycle states, pink banned)
- P10 · Empty state — the invitation (`.empty` / `.m-empty`)
- P11 · Public/member submission form scaffold (prefilled identity + consent)
- P12 · Amount hero input + Beleg-done + Verzicht + Camera hero + CTA-summary rail
- P13 · Member money-summary strip + mobile In-Bearbeitung banner (no-pink)
- P14 · Filter chips (result count + reset) + list row (`.arow`, void/rejected)

## Report / Abschluss

EÜR proof objects, year-close, GoBD lock, Abschluss-Checkliste (10 patterns).

- 1 · Sphere Matrix table (`table.mx`) — four-Sphären EÜR proof object
- 2 · Kreuzprobe footer — reconciliation trust strip
- 3 · Sphären report table with delta badges (`table.sph`) — read-only detail
- 4 · GoBD / read-only lock banner with integrity stamp (`ro-banner`)
- 5 · Statepill severity ladder (`statepill` sp-ready / running / locked / attn)
- 6 · Year-close commit band (`commitband` + `btn-close`) — Festschreibung
- 7 · Abschluss-Checkliste (`checklist` / `ci`) + `colhead` label
- 8 · Mobile expandable Prüfpunkte (`mcheck`) — pure-CSS disclosure
- 9 · Year card shell + stat-grid bodies (`ycard` open/closed/running)
- 10 · Ergebnis-Hero stat strip (`hero` / `hstat`) — money-first report header

## Transactional email

Solid-hex mail-client-safe components (15 shipped patterns + plate-only appendices).

- 1 · Email card (`.email-card`) — outer envelope
- 2 · Brand strip (`.brand-strip`) — identity band
- 3 · Email body (`.email-body`) — type scale + paragraph rhythm
- 4 · Approve chip (`.approve-chip`) — restrained success cue
- 5 · Detail card, NEUTRAL variant (`.detail-card` + `.detail-row`)
- 6 · Detail card, POSITIVE/HERO variant (amount hero) — paid confirmation
- 7 · Next-step callout (`.nextstep`) — „money is still coming"
- 8 · Recourse line (`.recourse`) — low-emphasis „reply if wrong"
- 9 · Thanks line (`.thanks`) — warm pre-signoff
- 10 · Divider + sign-off (`.mail-divider` + `.signoff`)
- 11 · Email footer (`.email-foot`) — legal fine print
- 12 · Mobile reflow: stack label above value
- 13 · Copy structure & voice contract (cute-but-correct)
- 14 · Subject-line convention (amount-leads)
- 15 · `.num` tabular class + de-DE money
- Appendix A/B: plate annotation chrome + icon sprite (preview only, not shipped)

---

## Coverage & gaps

Cross-checked against the art direction's "Component & control vocabulary"
section and its charts section. Note: the component vocabulary lives in the bible's
"Component & control vocabulary" section, not in its "Scales, tokens & motion"
section, so an older pointer to the scales section is stale.

### Named in the art direction but MISSING a verbatim raw pattern

1. **Charts / comparative dataviz** (the art direction's charts section) — the bible names three charts (monthly
   cashflow, sphere/category comparison, Beiträge trend) but there is **no raw
   chart file**. Chart _mechanics_ live in `dataviz.md`; no
   verbatim chart plates are captured here. Biggest gap.
2. **Skeleton / loading state (the vocabulary's State surfaces)** — mandated shape-matched,
   zero-layout-shift skeletons; no raw pattern captures them in any domain file.
3. **Timeline (the vocabulary's Progressive disclosure)** — the audit/Verlauf vertical-rail
   timeline is specified but not captured in any raw file.

Lesser gaps: **first-run state** (the vocabulary requires it _distinct_ from the generic
empty state — only generic empty states are captured: cards-rows 18, members C8,
auth P10); **generic error band** (the vocabulary names it; only the auth-specific error state P6
exists, no reusable row/card-scoped error band); **long-flat-list sortable
column head** (the vocabulary's data at scale: the members matrix is captured, but not the
generic sortable/sticky/count long-list treatment).

### Found in raw files but NOT named in the component vocabulary (domain-specific extras)

Report/Abschluss objects (Sphere Matrix, Kreuzprobe footer, commit band /
Festschreibung, Abschluss-Checkliste, Ergebnis-Hero), the whole email domain
(governed by `EMAIL-DESIGN.md`, not the vocabulary), and auth split-hero + magic-link states
(auth P1–P8) are all captured but sit outside the vocabulary's core primitive list — expected,
since the vocabulary catalogues cross-cutting primitives, not per-domain compositions.

### Conflicting / flagged values

The raw files are internally consistent with each other; no hard value conflicts
were flagged. The one documentation inconsistency is the section drift
above (the vocabulary section vs the requested scales section). The disclosure-circle size carries an intentional
range across sources (33–36px) — treat as a range, not a conflict.
