# Aurora-in-Email — the design authority for every mail plate

> Superseded 21.10.2026: mail is built on the Aurora mail layer (the consuming app's mail module and its mail brand theme); its rules live in the Handbuch page Patterns/Mail and its guards in the consuming app's mail-layer tests. Where this file disagrees (footer 11px `#968ca8`, emerald status, uppercase strip), the layer wins.

Emails are NOT web screens. CSS custom properties (`var(--…)`), gradients,
fl/grid, and web fonts get stripped by Gmail/Outlook/Apple Mail. So you cannot
"clone login" for the email body. But the email must still be unmistakably
**Aurora** — warm, calm, trustworthy — not a generic SaaS transactional mail.

## The #1 rule: source ≠ design target

The existing `*.svelte` mail template (e.g. `ApprovalMail.svelte`) is the truth
for **data, fields, trigger, and intent** — NOT for look or wording. Do **not**
reproduce its neutrals, spacing, or copy. Redesign it to Aurora and rewrite the
copy to native, warm German. If a value in the old template is a generic gray or
awkward phrase, that is a defect to fix, not a spec to honor.

## Aurora palette — email-safe SOLID HEX (use these, not Tailwind grays)

The most common failure is using `#111827 / #1f2937 / #374151 / #6b7280`
(cold blue-grays). Aurora ink is a **warm purple-black**. Map every neutral:

> `--ink-300` moved from `#9c92ae` to `#968ca8` on 14.09.2026 — one L
> step darker, hue and chroma held, night rung unchanged. The rule for which
> files in this archive follow the code and which keep their old numbers is
> written down once, in the art-direction notes above the
> per-token contrast reference: a lookup moves, a record does not.

| Role | Aurora hex | NOT |
| --- | --- | --- |
| Text primary / headline | `#1a1126` | ~~#111827~~ |
| Text body | `#3a3050` | ~~#374151~~ |
| Text muted / labels | `#6d6481` | ~~#6b7280~~ |

| Text faint / footer | `#968ca8` | ~~#9ca3af~~ |
| Brand strong (strip, links, emphasis) | `#d6116f` | — |
| Brand primary (sparingly) | `#ff1e8c` | — |
| Card background | `#ffffff` | — |
| Page / canvas wash | `#f6f1fa` (Aurora muted) | ~~#f8f5f7~~ |
| Soft tint block (detail card) | `#f4eefb` (lavender) or a type-tint | ~~#fdf2f8~~ |
| Hairline / border | `#ece7f2` | ~~#f1e6ec~~ |
| Positive accent (Einnahme/paid) | `#1f9e76` on `#e6f6ee` | — |
| Money types | Ausgabe `#a64d79`, Einnahme `#1f9e76`, Spende `#7c3aed` | — |

Pink is **identity + the brand strip only** — never for status/severity.

## Structure & technique (mail-client-safe)

- `<table role="presentation" cellspacing=0 cellpadding=0 border=0>` for ALL
  layout. No flexbox, no grid, no CSS custom properties, no `<style>`-only rules
  the body depends on — **inline styles** on every cell.
- Outer width 600, inner card **560px max**, centered; 32px horizontal padding.
- Font stack (system, no web font): `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`.
- Brand strip: solid `#d6116f`, uppercase wordmark, 18px/32px padding, top radius.
  (A gradient strip is fine ONLY as a background-image PNG with a solid fallback —
  default to solid.)
- Type scale: H1 22px/700 `#1a1126`; body 15px/1.55 `#3a3050`; labels 13px `#6d6481`;
  footer 11–12px `#968ca8`. Tabular numerals for money/IDs.
- The single most salient fact (e.g. the approved **Betrag**) is the largest,
  boldest, ink-900 element in the detail block.
- Generous vertical rhythm; never cramped. One clear message per mail.

## Copy — cute & winking, but correct (a real reviewer checks this)

The reference app's voice is deliberately **playful, warm, with a wink** —
KEEP it. Do not flatten it to corporate/neutral.
- **du-form**, warm, a little cheeky, active. One job per mail.
- **On-brand playful self-titles STAY** — but keep the sign-off SHORT: just
  a playful self-title such as „die Zahlenwichtel". Drop „deine" and the
  „von Nachbarschaftsgarten Wolkenstein" tail — the footer already carries the Verein name.
- **Cute, never cringe**: a light wink + warmth = good; forced jokes, exclamation-mark
  spam, or trying-too-hard = bad. When unsure, dial warmth up and gags down.
- **Format for skimming — bold the few facts that matter.** Wrap the 2–4 important
  things (the amount, what happens next, the decision) in `<strong>` so a skimming
  member catches them instantly. Sparingly — bold words/short phrases, never whole
  sentences, and don't compete with the detail card.
- **Be concise.** Short sentences, cut filler; one tight line beats two. A member
  skims on a phone — say it warmly and stop.
- **Correctness is still non-negotiable** — this is where the real errors hide, NOT
  the voice:
  - money reaching an account is **„überwiesen"**, never „angewiesen".
  - correct domain terms: „Auslage", „Erstattung", „Beitrag", „Zuwendungsbestätigung", „Buchungsjahr".
  - clean grammar/spelling; du-form + sign-off consistent across all mails.
- Subject front-loads the meaningful bit and survives ~40-char truncation.
- Error/empty tone: warm and direct, in the brand voice, never apologetic-vague.

## The plate still uses Aurora chrome

Wrap the email in the normal Aurora plate (caption, section-labels, desktop
mail-client window + phone frame) cloned from an existing mail plate or login.
Show at least: **filled state**, a **long-content** state, and a **dark-mode
client** state. Only the email BODY follows the hex/table rules above; the plate
chrome around it is normal Aurora web CSS.

## Before you claim done
Render + Read the screenshots. Then re-read every German sentence aloud in your
head as a native speaker: is the word choice what a real Verein treasurer would
write? Fix anything that isn't.
