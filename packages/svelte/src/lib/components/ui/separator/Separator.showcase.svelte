<script module lang="ts">
  import { Separator } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "separator",
    title: "Separator",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/separator/Separator.svelte",
    importFrom: "@aurora/svelte/separator",
    importName: "Separator",
    line: { en: "A hairline between groups that space cannot split" },
    keywords: ["divider", "line", "rule", "hairline", "split"],
    controls: {
      orientation: { type: "select", options: ["horizontal", "vertical"], default: "horizontal" },
      inset: { type: "select", options: ["none", "start", "both"], default: "none" },
      label: { type: "text", default: "", label: { en: "label (children)" } },
      decorative: { type: "boolean", default: true },
    },
    playground,
    tile,
    code: (a) =>
      `<Separator${a["orientation"] === "vertical" ? ' orientation="vertical"' : ""}${a["orientation"] !== "vertical" && a["inset"] && a["inset"] !== "none" ? ` inset="${a["inset"]}"` : ""}${a["decorative"] === false ? " decorative={false}" : ""}${a["label"] && a["orientation"] !== "vertical" ? `>${a["label"]}</Separator>` : " />"}`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "One line, where space alone leaves two kinds of group looking like one." },
        badWhy: { en: "A line between every row: the hairlines outweigh the content." },
      },
    ],
    a11y: {
      role: "none: decorative by default (aria-hidden); decorative={false} gives separator",
      focus: { en: "Not focusable." },
    },
    tokens: ["--au-separator-inset"],
  };
</script>

{#snippet playground(a: Args)}
  {#if a.orientation === "vertical"}
    <div class="flex h-10 items-center gap-3 {CARD_SURFACE} px-4 text-body text-ink-900">
      Edit<Separator orientation="vertical" decorative={a.decorative !== false} />Copy
    </div>
  {:else}
    <div class="flex w-72 max-w-full flex-col gap-3 {CARD_SURFACE} p-4 text-body text-ink-900">
      Billing
      {#if a.label}
        <Separator inset={a.inset as never} decorative={a.decorative !== false}>{a.label}</Separator>
      {:else}
        <Separator inset={a.inset as never} decorative={a.decorative !== false} />
      {/if}
      Shipping
    </div>
  {/if}
{/snippet}
{#snippet tile()}
  <div class="flex w-56 flex-col gap-3 {CARD_SURFACE} p-4 text-body text-ink-900">
    Billing
    <Separator />
    Shipping
  </div>
{/snippet}
{#snippet ruleDo()}
  <div class="flex w-56 flex-col gap-3 text-body text-ink-900">Name<span>Email</span><Separator />Delete account</div>
{/snippet}
{#snippet ruleDont()}
  <div class="flex w-56 flex-col gap-3 text-body text-ink-900">Name<Separator />Email<Separator />Delete account</div>
{/snippet}
