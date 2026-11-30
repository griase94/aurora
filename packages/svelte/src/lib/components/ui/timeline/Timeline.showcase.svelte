<script module lang="ts">
  import { Timeline, TimelineItem } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  const VERLAUF = [
    // One date-time form with StatusTimeline: the middle dot.
    { tone: "success" as const, zeit: "12.09.2026 · 09:12", text: "Auslage eingereicht" },
    { tone: "success" as const, zeit: "12.09.2026 · 11:40", text: "Beleg geprüft" },
    { tone: "open" as const, zeit: "15.09.2026 · 08:05", text: "Wartet auf Überweisung" },
    { tone: "neutral" as const, zeit: "noch offen", text: "Erstattet" },
  ];

  export const entry: ShowcaseEntry = {
    id: "timeline",
    title: "Timeline",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/timeline/Timeline.svelte",
    importFrom: "@aurora/svelte/timeline",
    importName: "Timeline",
    parts: ["timeline-item"],
    tileShape: "tall",
    tileWidth: 340,
    line: { en: "Any history, step by step: a mark per step in the core tones", de: "Jeder Verlauf, Schritt für Schritt: ein Zeichen pro Schritt in den Kern-Tönen" },
    keywords: ["timeline", "history", "verlauf", "steps", "log"],
    stage: { mode: "inline", width: "narrow", maxZoom: 1.2 },
    controls: { size: { type: "select", options: ["md", "sm"], default: "md" } },
    playground,
    code: (a) =>
      `<Timeline>\n  <TimelineItem tone="success"${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""} line="micro">\n    <p class="text-micro text-ink-500">12.09.2026 · 09:12</p>\n    <p class="text-body font-semibold">Auslage eingereicht</p>\n  </TimelineItem>\n  <TimelineItem tone="open"${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""} line="micro">…</TimelineItem>\n</Timeline>`,
    codeScript: () => `import { TimelineItem } from "@aurora/svelte/timeline";`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "A history in order, each dot saying its step's state.", de: "Ein Verlauf in Reihenfolge, jeder Punkt sagt den Zustand seines Schritts." },
        badWhy: { en: "What is still required is no history: a rail claims an order the list does not have. That is a Checklist.", de: "Was noch fehlt, ist kein Verlauf: Eine Schiene behauptet eine Reihenfolge, die die Liste nicht hat. Das ist eine Checklist." },
      },
    ],
    a11y: {
      role: "list of listitems; the mark is decoration, the text carries the state",
      focus: { en: "Not focusable.", de: "Nicht fokussierbar." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-5">
    <Timeline>
      {#each VERLAUF as e (e.text)}
        <TimelineItem tone={e.tone} size={a.size as never} line="micro">
          <p class="text-micro text-ink-500 tabular-nums">{e.zeit}</p>
          <p class="mt-0.5 text-body font-semibold text-ink-900">{e.text}</p>
        </TimelineItem>
      {/each}
    </Timeline>
  </div>
{/snippet}
{#snippet ruleDo()}{@render playground({ size: "md" })}{/snippet}
{#snippet ruleDont()}
  <div class="w-full {CARD_SURFACE} p-5">
    <Timeline>
      {#each ["Anschrift eintragen", "Freistellungsbescheid hochladen", "Betrag bestätigen"] as text (text)}
        <TimelineItem tone="neutral"><p class="text-body font-semibold text-ink-900">{text}</p></TimelineItem>
      {/each}
    </Timeline>
  </div>
{/snippet}
