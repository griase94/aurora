<script module lang="ts">
  import { Quote } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "quote",
    title: "Quote",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/quote/Quote.svelte",
    importFrom: "@aurora/svelte/quote",
    importName: "Quote",
    line: { en: "A person's own words, set off from the text around them" },
    keywords: ["blockquote", "citation", "message", "words", "comment"],
    controls: {
      words: { type: "text", default: "Could I keep it until Friday?", label: { en: "words (children)" } },
      author: { type: "text", default: "Ada Amsel" },
      size: { type: "select", options: ["sm", "md"], default: "md" },
    },
    playground,
    tile,
    code: (a) =>
      `<Quote${a["author"] ? ` author="${String(a["author"]).replace(/"/g, "&quot;")}"` : ""}${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""}>${a["words"] ?? "Could I keep it until Friday?"}</Quote>`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "What the person wrote, word for word, and nothing else." },
        badWhy: { en: "The app's own sentence in a quote: nobody said it." },
      },
    ],
    a11y: {
      role: "figure with a blockquote; the author is its caption",
      focus: { en: "Not focusable." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="w-80 max-w-full {CARD_SURFACE} p-4">
    <Quote author={String(a.author ?? "") || undefined} size={a.size as never}>{a.words}</Quote>
  </div>
{/snippet}
{#snippet tile()}
  <div class="w-64 {CARD_SURFACE} p-4">
    <Quote author="Ada Amsel">Could I keep it until Friday?</Quote>
  </div>
{/snippet}
{#snippet ruleDo()}
  <div class="flex w-64 flex-col gap-3 text-body text-ink-900">Asks for more time.<Quote author="Ada Amsel" size="sm">Could I keep it until Friday?</Quote></div>
{/snippet}
{#snippet ruleDont()}
  <div class="flex w-64 flex-col gap-3 text-body text-ink-900"><Quote size="sm">Asks for more time.</Quote></div>
{/snippet}
