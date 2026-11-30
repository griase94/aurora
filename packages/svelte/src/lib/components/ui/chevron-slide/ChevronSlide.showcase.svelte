<script module lang="ts">
  import { ChevronSlide, chevronSlideVariants } from "./index.js";
  import Stateful from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/Stateful.svelte";
  import { controlsFromTv, type Args, type ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "chevron-slide",
    title: "ChevronSlide",
    group: "actions",
    source: "packages/svelte/src/lib/components/ui/chevron-slide/ChevronSlide.svelte",
    importFrom: "@aurora/svelte/chevron-slide",
    importName: "ChevronSlide",
    summary: {
      en: "The decorative chevron that answers its host: it nudges 2 px the way it points while the host is hovered or focused, turns when the host opens, and mirrors under RTL. Reduced motion: no nudge, an instant turn.",
      de: "Der dekorative Chevron, der seinem Host antwortet: er stupst 2 px in seine Richtung, solange der Host überfahren oder fokussiert ist, dreht sich, wenn der Host aufgeht, und spiegelt sich bei RTL. Reduzierte Bewegung: kein Stupser, eine sofortige Drehung.",
    },
    line: { en: "The shared chevron: nudges, turns, mirrors", de: "Der gemeinsame Chevron: stupst, dreht, spiegelt" },
    keywords: ["chevron", "arrow", "disclosure", "nudge", "motion"],
    controls: {
      open: { type: "boolean", default: false },
      ...controlsFromTv(chevronSlideVariants, ["dir", "size"]),
    },
    playground,
    code: (a) => `<ChevronSlide${a["open"] ? " open" : ""}${a["dir"] && a["dir"] !== "right" ? ` dir="${a["dir"]}"` : ""}${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""} />`,
    a11y: {
      role: "presentation (aria-hidden); the host carries the name and aria-expanded",
      focus: { en: "Never focusable; the host that moves it is, and keyboard focus nudges it too.", de: "Nie fokussierbar; der Host, der ihn bewegt, ist es, und Tastaturfokus stupst ihn auch." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <Stateful initial={Boolean(a.open)}>
    {#snippet children(open, set)}
      <button
        type="button"
        class="inline-flex min-h-11 items-center gap-2 rounded-control px-3 text-body font-medium text-ink-900 hover:bg-muted focus-visible:focus-ring"
        aria-expanded={open}
        data-chevron-host
        onclick={() => set(!open)}
      >
        Details zur Erstattung
        <ChevronSlide {open} dir={a.dir as never} size={a.size as never} class="text-ink-500" />
      </button>
    {/snippet}
  </Stateful>
{/snippet}
