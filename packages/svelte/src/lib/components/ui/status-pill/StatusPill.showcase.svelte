<script module lang="ts">
  import { StatusPill } from "./index.js";
  import { TONES } from "../../../styles/tone";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  // One true word per tone (STATUS_WORD_TONE in domain/status-tone.ts), so
  // no matrix ever shows „Bezahlt" in red (the audit).
  const WORD: Record<string, string> = {
    neutral: "Entwurf",
    open: "In Prüfung",
    info: "Korrektur",
    success: "Bezahlt",
    warn: "Überfällig",
    critical: "Abgelehnt",
    brand: "Neu",
  };
  const STATUS_TONES = TONES.filter((t) => t !== "brand");

  export const entry: ShowcaseEntry = {
    id: "status-pill",
    title: "StatusPill",
    group: "status",
    source: "packages/svelte/src/lib/components/ui/status-pill/StatusPill.svelte",
    parts: ["status-sign", "open-ring", "info-mark"],
    partSelectors: { "status-sign": '[data-glyph="status-sign"]', "open-ring": '[data-glyph="open-ring"]', "info-mark": '[data-glyph="info-mark"]' },
    partArgs: { "status-sign": { tone: "success", leading: "icon" }, "open-ring": { tone: "open", leading: "icon" }, "info-mark": { tone: "info", leading: "icon" } },
    importFrom: "@aurora/svelte/status-pill",
    importName: "StatusPill",
    line: { en: "Where a record stands, what it is, its id or a count", de: "Wo ein Datensatz steht, was er ist, seine Kennung oder eine Zahl" },
    keywords: ["status", "badge", "chip", "tone", "paid", "overdue", "bezahlt", "überfällig", "sphäre"],
    controls: {
      tone: { type: "select", options: [...STATUS_TONES], default: "neutral", initial: "success" },
      size: { type: "select", options: ["sm", "md"], default: "sm" },
      leading: { type: "select", options: ["auto", "dot", "icon", "none"], default: "auto", label: { en: "leading (auto: the tone's mark)", de: "leading (auto: das Zeichen des Tons)" } },
    },
    playground,
    tile,
    code: (a) =>
      `<StatusPill tone="${a["tone"] ?? "success"}"${a["size"] && a["size"] !== "sm" ? ` size="${a["size"]}"` : ""}${a["leading"] && a["leading"] !== "auto" ? ` leading="${a["leading"]}"` : ""}>${WORD[String(a["tone"] ?? "success")]}</StatusPill>`,
    demos: [
      {
        id: "intents",
        title: { en: "Four intents, four looks", de: "Vier Absichten, vier Looks" },
        note: {
          en: "status: how it stands (tinted) · classification: what it is (a mark in the series colour) · identifier: plain text-id · count: tabular.",
          de: "status: wie es steht (getönt) · classification: was es ist (ein Zeichen in der Serienfarbe) · identifier: schlichtes text-id · count: tabellarisch.",
        },
        render: intents,
      },
    ],
    // No matrix: a pill has no hover, focus or pressed state, and a one-column
    // matrix repeated the strip's six tones. The page says so instead.
    rules: [
      {
        good: goodAmber,
        bad: badAmber,
        goodWhy: { en: "Amber only where a human must act; 'Offen' is the open tone. One overdue row among paid ones stands out.", de: "Bernstein nur, wo ein Mensch handeln muss; „Offen“ ist der offene Ton. Eine überfällige Zeile unter bezahlten sticht heraus." },
        badWhy: { en: "Amber for 'Offen' as well: now everything shouts, and the overdue row drowns.", de: "Bernstein auch für „Offen“: jetzt schreit alles, und die überfällige Zeile geht unter." },
      },
    ],
    a11y: {
      role: "none (text); the word carries the meaning, the mark repeats it for the eye",
      focus: { en: "Not interactive.", de: "Nicht interaktiv." },
    },
  };
</script>

{#snippet playground(a: Args)}
  {@const t = String(a.tone ?? "success")}
  <StatusPill tone={t as never} size={a.size as never} leading={a.leading === "auto" || !a.leading ? undefined : (a.leading as never)}>{WORD[t]}</StatusPill>
{/snippet}
{#snippet intents()}
  <div class="grid grid-cols-[max-content_1fr] items-center gap-x-6 gap-y-3 text-meta text-ink-500">
    <span>status</span>
    <span class="flex flex-wrap gap-1.5"><StatusPill tone="success">Bezahlt</StatusPill><StatusPill tone="open">Offen</StatusPill></span>
    <span>classification</span>
    <span class="flex flex-wrap gap-1.5"><StatusPill intent="classification" mark="var(--sphere-ideeller)">Ideeller Bereich</StatusPill><StatusPill intent="classification" mark="var(--sphere-zweckbetrieb)">Zweckbetrieb</StatusPill></span>
    <span>identifier</span>
    <span><StatusPill intent="identifier">AUS-2026-0042</StatusPill></span>
    <span>count</span>
    <span class="flex flex-wrap gap-1.5"><StatusPill intent="count">3</StatusPill><StatusPill intent="count" tone="brand" solid>12</StatusPill></span>
  </div>
{/snippet}
{#snippet goodAmber()}
  <div class="flex flex-wrap gap-1.5"><StatusPill tone="success">Bezahlt</StatusPill><StatusPill tone="success">Bezahlt</StatusPill><StatusPill tone="warn">Überfällig</StatusPill><StatusPill tone="open">Offen</StatusPill></div>
{/snippet}
{#snippet badAmber()}
  <div class="flex flex-wrap gap-1.5"><StatusPill tone="warn">Offen</StatusPill><StatusPill tone="warn">Offen</StatusPill><StatusPill tone="warn">Überfällig</StatusPill><StatusPill tone="warn">Offen</StatusPill></div>
{/snippet}
{#snippet tile()}
  <!-- The tile shows the family: one pill per tone, as a list reads them. -->
  <div class="flex max-w-72 flex-wrap justify-center gap-2">
    {#each ["success", "open", "warn", "critical", "neutral"] as tn (tn)}<StatusPill tone={tn as never}>{WORD[tn]}</StatusPill>{/each}
  </div>
{/snippet}
