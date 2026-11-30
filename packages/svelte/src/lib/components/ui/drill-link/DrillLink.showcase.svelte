<script module lang="ts">
  import { DrillLink, drillLink } from "./index.js";
  import { controlsFromTv, type Args, type ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "drill-link",
    title: "DrillLink",
    group: "actions",
    source: "packages/svelte/src/lib/components/ui/drill-link/DrillLink.svelte",
    importFrom: "@aurora/svelte/drill-link",
    importName: "DrillLink",
    summary: {
      en: "The kit's one 'label plus chevron': a card's drill-in, a section's 'more', a row's quiet way out, a back link. The chevron is ChevronSlide, so its nudge, RTL mirror and reduced-motion path come with it.",
      de: "Das eine „Label plus Chevron“ des Kits: der Weg in eine Karte, das „mehr“ eines Abschnitts, der leise Ausweg einer Zeile, ein Zurück-Link. Der Chevron ist ChevronSlide, also kommen Stupser, RTL-Spiegelung und reduzierte Bewegung mit.",
    },
    line: { en: "A way deeper: label and a chevron that nudges", de: "Ein Weg tiefer: Label und ein stupsender Chevron" },
    keywords: ["drill", "link", "chevron", "more", "alle", "back", "zurück"],
    controls: {
      ...controlsFromTv(drillLink, ["tone"]),
      back: { type: "boolean", default: false },
      label: { type: "text", default: "Alle Ausgaben" },
    },
    playground,
    tile,
    code: (a) => `<DrillLink href="/app/ausgaben"${a["tone"] && a["tone"] !== "accent" ? ` tone="${a["tone"]}"` : ""}${a["back"] ? " back" : ""}>${a["label"] ?? "Alle Ausgaben"}</DrillLink>`,
    a11y: {
      role: "link (href) or button (onclick); the chevron is aria-hidden",
      focus: { en: "A 2 px ring with air around the label.", de: "Ein 2-px-Ring mit Luft um das Label." },
      provedBy: ["packages/svelte/src/lib/components/ui/drill-link/DrillLink.test.ts"],
    },
  };
</script>

{#snippet playground(a: Args)}
  {#if a.back}
    <DrillLink href="#/c/drill-link" tone={a.tone as never} back>{String(a.label || "Zurück zur Liste")}</DrillLink>
  {:else}
    <DrillLink href="#/c/drill-link" tone={a.tone as never}>{String(a.label || "Alle Ausgaben")}</DrillLink>
  {/if}
{/snippet}
{#snippet tile()}
  <div class="flex flex-col items-center gap-3">
    <DrillLink href="#/c/drill-link" back>Zurück zur Liste</DrillLink>
    <DrillLink href="#/c/drill-link">Alle Ausgaben</DrillLink>
  </div>
{/snippet}
