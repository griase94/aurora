<script module lang="ts">
  import { Disclosure, DisclosureGroup } from "./index.js";
  import { CARD_PAD, CARD_SURFACE } from "../card-class";
  import { Money } from "../money/index.js";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  const COSTS = [
    { key: "rooms", title: "Rooms", count: "2 receipts", cents: 90250, lines: [["Workshop hall", 84000], ["Heating", 6250]] },
    { key: "material", title: "Material", count: "1 receipt", cents: 23890, lines: [["Paper and paint", 23890]] },
    { key: "travel", title: "Travel", count: "2 receipts", cents: 17580, lines: [["Train tickets", 9680], ["Van, one day", 7900]] },
  ] as const;

  export const entry: ShowcaseEntry = {
    id: "disclosure",
    title: "Disclosure",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/disclosure/Disclosure.svelte",
    importFrom: "@aurora/svelte/disclosure",
    importName: "Disclosure",
    line: { en: "A row that already says enough, and opens" },
    keywords: ["accordion", "collapsible", "expander", "details", "summary", "faq", "group"],
    parts: ["disclosure-group"],
    partNotes: {
      "disclosure-group": { en: "Puts several under each other, parted by a hairline, and keeps one open at a time if you ask it to." },
    },
    controls: {
      variant: { type: "select", options: ["plain", "row", "card"], default: "plain", initial: "card" },
      chevron: { type: "select", options: ["end", "start"], default: "end" },
      open: { type: "boolean", default: false },
      disabled: { type: "boolean", default: false },
      pending: { type: "boolean", default: false },
    },
    playground,
    tile,
    tileShape: "tall",
    code: (a) =>
      `<Disclosure title="Rooms" description="2 receipts"${a["variant"] && a["variant"] !== "plain" ? ` variant="${a["variant"]}"` : ""}${a["chevron"] === "start" ? ' chevron="start"' : ""}${a["open"] ? " open" : ""}${a["disabled"] ? ' disabled reason="Opens once every receipt has been checked."' : ""}${a["pending"] ? " pending" : ""}>\n  {#snippet trailing()}<Money valueInCents={90250} />{/snippet}\n  Workshop hall and heating.\n</Disclosure>`,
    codeScript: () => `import { Money } from "@aurora/svelte/money-display";`,
    demos: [
      { id: "single", title: { en: "One open at a time" }, note: { en: "The row you press stays where it is while the one above it closes." }, render: single },
    ],
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "The closed row says what is inside and how much it is." },
        badWhy: { en: "The row says nothing, so everybody has to open it." },
      },
    ],
    a11y: {
      role: "the native summary of a details element; its name is what the row shows",
      focus: { en: "On the row, inset. Closing a row with focus inside brings focus back to it." },
      hit: { en: "The whole row, at least 44 px on touch." },
    },
  };
</script>

{#snippet lines(sum: (typeof COSTS)[number])}
  <div class="grid gap-2">
    {#each sum.lines as [label, cents] (label)}
      <div class="flex items-baseline justify-between gap-4"><span>{label}</span><Money class="font-normal text-ink-700" valueInCents={cents} currency="EUR" /></div>
    {/each}
  </div>
{/snippet}
{#snippet group(type: "single" | "multiple")}
  <div class="w-full max-w-md {CARD_SURFACE} {CARD_PAD}">
    <DisclosureGroup {type}>
      {#each COSTS as sum, i (sum.key)}
        <Disclosure title={sum.title} description={sum.count} open={i === 0}>
          {#snippet trailing()}<Money valueInCents={sum.cents} currency="EUR" />{/snippet}
          {@render lines(sum)}
        </Disclosure>
      {/each}
    </DisclosureGroup>
  </div>
{/snippet}
{#snippet playground(a: Args)}
  <div class="w-full max-w-md">
    <Disclosure
      title="Rooms"
      description="2 receipts"
      variant={a.variant as never}
      chevron={a.chevron as never}
      open={Boolean(a.open)}
      disabled={Boolean(a.disabled)}
      reason="Opens once every receipt has been checked."
      pending={Boolean(a.pending)}
    >
      {#snippet trailing()}<Money valueInCents={COSTS[0].cents} currency="EUR" />{/snippet}
      {@render lines(COSTS[0])}
    </Disclosure>
  </div>
{/snippet}
{#snippet tile()}<div class="flex w-80 max-w-full">{@render group("multiple")}</div>{/snippet}
{#snippet single()}{@render group("single")}{/snippet}
{#snippet ruleDo()}
  <div class="w-72 max-w-full">
    <Disclosure variant="row" title="Travel" description="2 receipts">
      {#snippet trailing()}<Money valueInCents={17580} currency="EUR" />{/snippet}
      Train tickets and a van for one day.
    </Disclosure>
  </div>
{/snippet}
{#snippet ruleDont()}
  <div class="w-72 max-w-full"><Disclosure variant="row" title="More details">Train tickets and a van for one day.</Disclosure></div>
{/snippet}
