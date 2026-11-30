<script module lang="ts">
  import { Badge } from "./index.js";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "badge",
    title: "Badge",
    group: "status",
    source: "packages/svelte/src/lib/components/ui/badge/badge.svelte",
    importFrom: "@aurora/svelte/badge",
    importName: "Badge",
    line: { en: "A fact that stays true, through StatusPill", de: "Eine Tatsache, die wahr bleibt, über StatusPill" },
    keywords: ["badge", "tag", "label", "etikett", "chip", "classification"],
    controls: {
      variant: { type: "select", options: ["neutral", "outline", "count"], default: "neutral" },
      label: { type: "text", default: "Fördermitglied" },
    },
    playground,
    tile,
    code: (a) => `<Badge${a["variant"] && a["variant"] !== "neutral" ? ` variant="${a["variant"]}"` : ""}>${a["variant"] === "count" ? "3" : (a["label"] ?? "Fördermitglied")}</Badge>`,
    rules: [
      {
        good: goodFact,
        bad: badState,
        goodWhy: { en: "A fact that stays true: a role, a membership kind.", de: "Eine Tatsache, die wahr bleibt: eine Rolle, eine Mitgliedsart." },
        badWhy: { en: "A state that changes (offen, bezahlt) belongs in a StatusPill with its tone and mark, never in a Badge.", de: "Ein Zustand, der sich ändert (offen, bezahlt), gehört in eine StatusPill mit Ton und Zeichen, nie in ein Badge." },
      },
    ],
    a11y: {
      role: "none (inline text); with href, a link",
      focus: { en: "Only focusable with href; then the one focus ring.", de: "Nur mit href fokussierbar; dann der eine Fokusring." },
    },
  };
</script>

{#snippet playground(a: Args)}<Badge variant={a.variant as never}>{a.variant === "count" ? "3" : a.label || "Fördermitglied"}</Badge>{/snippet}
{#snippet goodFact()}<span class="flex items-center gap-2 text-body text-ink-900">Bernd Kaltenbrunner <Badge>Vorstand</Badge></span>{/snippet}
{#snippet badState()}<span class="flex items-center gap-2 text-body text-ink-900">Beitrag 2026 <Badge variant="outline">offen</Badge></span>{/snippet}
{#snippet tile()}
  <div class="flex flex-wrap items-center justify-center gap-2">
    <Badge>Fördermitglied</Badge><Badge variant="outline">Vorstand</Badge><Badge variant="count">3</Badge>
  </div>
{/snippet}
