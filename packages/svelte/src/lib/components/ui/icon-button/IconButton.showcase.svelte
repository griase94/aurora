<script module lang="ts">
  import { IconButton } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";
  import Download from "@lucide/svelte/icons/download";
  import Pencil from "@lucide/svelte/icons/pencil";

  type Size = "sm" | "md" | "lg" | "xl";
  type Variant = "primary" | "secondary" | "ghost";

  export const entry: ShowcaseEntry = {
    id: "icon-button",
    title: "IconButton",
    group: "actions",
    source: "packages/svelte/src/lib/components/ui/icon-button/IconButton.svelte",
    importFrom: "@aurora/svelte/icon-button",
    importName: "IconButton",
    tileWidth: 340,
    line: { en: "A square with one glyph and a required name", de: "Ein Quadrat mit einem Glyph und Pflichtnamen" },
    keywords: ["icon", "button", "square", "tool", "symbol"],
    stage: { mode: "inline", width: "narrow", maxZoom: 1.2 },
    controls: {
      size: { type: "select", options: ["sm", "md", "lg", "xl"], default: "md" },
      variant: { type: "select", options: ["primary", "secondary", "ghost"], default: "ghost" },
      label: { type: "text", default: "Export receipt", label: { en: "accessible name", de: "zugänglicher Name" } },
    },
    playground,
    code: (a) =>
      `<IconButton icon={Download}${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""}${a["variant"] && a["variant"] !== "ghost" ? ` variant="${a["variant"]}"` : ""} aria-label="${a["label"] || "Export receipt"}" />`,
    codeScript: () => 'import Download from "@lucide/svelte/icons/download";',
    rules: [
      {
        good: goodNamed,
        bad: badGlyphName,
        goodWhy: { en: "The name says the action and its object; the glyph repeats it.", de: "Der Name sagt die Aktion und ihr Objekt; der Glyph wiederholt sie." },
        badWhy: { en: "Named after the glyph: a screen reader hears „Pencil“, not what happens.", de: "Nach dem Glyph benannt: ein Screenreader hört „Stift“, nicht, was passiert." },
      },
    ],
    a11y: {
      role: "button (name: aria-label or aria-labelledby, required)",
      focus: { en: "The Button's ring around the square.", de: "Der Ring des Buttons um das Quadrat." },
      hit: { en: "44 px at md; sm draws 32 px and grows to 44 px under a coarse pointer.", de: "44 px bei md; sm zeichnet 32 px und wächst unter grobem Zeiger auf 44 px." },
    },
  };
</script>

{#snippet row(label: string, size: Size = "md", variant: Variant = "ghost")}
  <div class="flex w-full items-center gap-3 {CARD_SURFACE} p-4">
    <div class="min-w-0 flex-1">
      <p class="text-lead font-semibold text-ink-900">Receipt INV-2026-0042</p>
      <p class="text-meta text-ink-500">PDF · 14 Sep 2026</p>
    </div>
    <IconButton icon={Download} {size} {variant} aria-label={label} />
  </div>
{/snippet}
{#snippet playground(a: Args)}{@render row(String(a.label || "Export receipt"), (a.size as Size) || "md", (a.variant as Variant) || "ghost")}{/snippet}
{#snippet goodNamed()}
  <div class="flex items-center gap-2 {CARD_SURFACE} px-4 py-2"><span class="flex-1 text-body text-ink-900">Membership fee 2026</span><IconButton icon={Pencil} aria-label="Edit membership fee" /></div>
{/snippet}
{#snippet badGlyphName()}
  <div class="flex items-center gap-2 {CARD_SURFACE} px-4 py-2"><span class="flex-1 text-body text-ink-900">Membership fee 2026</span><IconButton icon={Pencil} aria-label="Pencil" /></div>
{/snippet}
