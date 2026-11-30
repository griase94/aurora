<script module lang="ts">
  import { IconSwap, iconSwapVariants } from "./index.js";
  import Copy from "@lucide/svelte/icons/copy";
  import Check from "@lucide/svelte/icons/check";
  import Stateful from "../../../../../../../apps/docs/src/lib/kit/showcase/demo/Stateful.svelte";
  import { controlsFromTv, type Args, type ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "icon-swap",
    title: "IconSwap",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/icon-swap/IconSwap.svelte",
    importFrom: "@aurora/svelte/icon-swap",
    importName: "IconSwap",
    summary: {
      en: "Two glyphs in one fixed cell, cross-faded on a state change, so the label beside them never moves. With draw, the incoming check draws its strokes. Motion is never the only channel: an optional label is spoken politely. Reduced motion: instant.",
      de: "Zwei Glyphen in einer festen Zelle, bei einem Zustandswechsel überblendet, damit das Label daneben nie springt. Mit draw zeichnet sich der eintretende Haken. Bewegung ist nie der einzige Kanal: ein optionales Label wird höflich vorgelesen. Reduzierte Bewegung: sofort.",
    },
    line: { en: "One glyph becomes another, in place", de: "Eine Glyphe wird zur anderen, am Platz" },
    keywords: ["icon", "swap", "copy", "check", "draw", "crossfade", "motion"],
    controls: {
      swapped: { type: "boolean", default: false },
      draw: { type: "boolean", default: false },
      ...controlsFromTv(iconSwapVariants, ["size"], { size: "lg" }),
    },
    playground,
    code: (a) =>
      `<IconSwap swapped={copied}${a["draw"] ? " draw" : ""}${a["size"] && a["size"] !== "inherit" ? ` size="${a["size"]}"` : ""} label="Kopiert">\n  {#snippet a()}<Copy />{/snippet}\n  {#snippet b()}<Check />{/snippet}\n</IconSwap>`,
    codeScript: () => `import Copy from "@lucide/svelte/icons/copy";\nimport Check from "@lucide/svelte/icons/check";\nlet copied = $state(false);`,
    a11y: {
      role: "none inside its host; the label goes to a polite live region outside the host",
      focus: { en: "Never focusable; the host is.", de: "Nie fokussierbar; der Host ist es." },
      provedBy: ["packages/svelte/src/lib/components/ui/icon-swap/IconSwap.test.ts"],
    },
  };
</script>

{#snippet playground(args: Args)}
  <Stateful initial={Boolean(args.swapped)}>
    {#snippet children(swapped, set)}
      <button
        type="button"
        class="inline-flex min-h-11 items-center gap-2 rounded-control border border-field-edge bg-card px-4 text-body font-medium text-ink-900 focus-visible:focus-ring"
        aria-label="IBAN kopieren"
        onclick={() => set(!swapped)}
      >
        <IconSwap {swapped} draw={Boolean(args.draw)} size={args.size as never} label="Kopiert">
          {#snippet a()}<Copy />{/snippet}
          {#snippet b()}<Check />{/snippet}
        </IconSwap>
        IBAN kopieren
      </button>
    {/snippet}
  </Stateful>
{/snippet}
