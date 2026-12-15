<script module lang="ts">
  import { Kbd } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "kbd",
    title: "Kbd",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/kbd/Kbd.svelte",
    importFrom: "@aurora/svelte/kbd",
    importName: "Kbd",
    line: { en: "A keyboard shortcut, one cap per key" },
    keywords: ["keyboard", "shortcut", "hotkey", "key", "cap"],
    controls: {
      combo: { type: "select", options: ["mod+K", "shift+enter", "mod+shift+P", "arrowUp", "escape"], default: "mod+K", label: { en: "keys" } },
      size: { type: "select", options: ["sm", "md", "lg", "xl"], default: "md" },
      variant: { type: "select", options: ["cap", "plain", "inverse"], default: "cap" },
      platform: { type: "select", options: ["auto", "apple", "other"], default: "auto" },
    },
    playground,
    tile,
    code: (a) =>
      `<Kbd keys={${JSON.stringify(String(a["combo"] ?? "mod+K").split("+"))}}${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""}${a["variant"] && a["variant"] !== "cap" ? ` variant="${a["variant"]}"` : ""}${a["platform"] && a["platform"] !== "auto" ? ` platform="${a["platform"]}"` : ""} />`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "Keys are given by name, so the platform decides the symbol and the screen reader gets a word." },
        badWhy: { en: "A hand-typed symbol: wrong off Apple, and read aloud as a glyph." },
      },
    ],
    a11y: {
      role: "none: nested kbd elements; symbols are hidden and their names are spoken once",
      focus: { en: "Not focusable." },
    },
  };

  const keysOf = (a: Args) => String(a.combo ?? "mod+K").split("+");
</script>

{#snippet playground(a: Args)}
  <div class="flex items-center gap-3 {CARD_SURFACE} p-4 text-body text-ink-900 {a.variant === 'inverse' ? 'bg-[oklch(0.22_0.02_285)]' : ''}">
    <span class={a.variant === "inverse" ? "text-white" : ""}>Search</span>
    <Kbd keys={keysOf(a)} size={a.size as never} variant={a.variant as never} platform={a.platform === "auto" ? undefined : (a.platform as never)} />
  </div>
{/snippet}
{#snippet tile()}
  <div class="flex w-56 flex-col gap-3 {CARD_SURFACE} p-4 text-body text-ink-900">
    <span class="flex items-center justify-between">Search <Kbd keys={["mod", "K"]} /></span>
    <span class="flex items-center justify-between">Save <Kbd keys={["mod", "S"]} size="sm" /></span>
  </div>
{/snippet}
{#snippet ruleDo()}<span class="flex items-center gap-2 text-body text-ink-900">Search <Kbd keys={["mod", "K"]} /></span>{/snippet}
{#snippet ruleDont()}<span class="flex items-center gap-2 text-body text-ink-900">Search <Kbd keys={["⌘K"]} /></span>{/snippet}
