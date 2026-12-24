<script module lang="ts">
  import Pencil from "@lucide/svelte/icons/pencil";
  import { Card } from "./index.js";
  import { WELL_SURFACE } from "../card-class";
  import { Button } from "../button/index.js";
  import { EntityList, EntityRow } from "../entity-row/index.js";
  import { IconButton } from "../icon-button/index.js";
  import { Money } from "../money/index.js";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  const ROOMS = [
    { id: "r1", name: "Harbour Bakery", place: "Studio 1", cents: 62000 },
    { id: "r2", name: "Noor Tanaka", place: "Studio 2", cents: 39500 },
  ];

  export const entry: ShowcaseEntry = {
    id: "card",
    title: "Card",
    group: "data",
    source: "packages/svelte/src/lib/components/ui/card/Card.svelte",
    importFrom: "@aurora/svelte/card",
    importName: "Card",
    line: { en: "One thing on a surface, its parts on the same lines" },
    keywords: ["card", "panel", "surface", "tile", "box", "container", "link card"],
    controls: {
      title: { type: "text", default: "Studio 4" },
      heading: { type: "select", options: ["title", "caps"], default: "title" },
      inset: { type: "select", options: ["regular", "compact"], default: "regular" },
      link: { type: "boolean", default: false, label: { en: "one link" } },
    },
    playground,
    tile,
    code: (a) =>
      `<Card title="${a["title"] ?? "Studio 4"}" description="Ground floor"${a["heading"] === "caps" ? ' heading="caps"' : ""}${a["inset"] === "compact" ? ' inset="compact"' : ""}${a["link"] ? ' href="/rooms/4"' : ""}>\n  {#snippet aside()}<Money valueInCents={48000} currency="EUR" />{/snippet}\n  {#snippet actions()}<Button variant="secondary">Reserve</Button>{/snippet}\n  With a store room and the use of the yard.\n</Card>`,
    codeScript: () =>
      `import { Button } from "@aurora/svelte/button";\nimport { Money } from "@aurora/svelte/money-display";`,
    demos: [
      { id: "list", title: { en: "A list to the edge" }, note: { en: "With inset=\"none\" the rows run to the card's edge and their text stands under the title." }, render: list },
      { id: "caps", title: { en: "Parts of a record" }, note: { en: "The caps heading stands on a line at one height, with a button beside it or without one." }, render: caps },
    ],
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "A well inside: the card keeps the only edge." },
        badWhy: { en: "A card in a card: two edges for one thing." },
      },
    ],
    a11y: {
      role: "none of its own; the title is a heading, and with href the one link, named by the title",
      focus: { en: "A link card draws the outline round the whole card. Its buttons keep their own." },
      hit: { en: "The whole link card; a button in its head or foot stays a button." },
    },
    tokens: ["--card-pad", "--au-card-title-size", "--au-card-head-gap"],
  };
</script>

{#snippet playground(a: Args)}
  <Card
    class="w-full max-w-md"
    title={String(a.title || "Studio 4")}
    description="Ground floor"
    heading={a.heading as never}
    inset={a.inset as never}
    href={a.link ? "#/c/card" : undefined}
  >
    {#snippet aside()}<Money valueInCents={48000} currency="EUR" />{/snippet}
    {#snippet actions()}<Button variant="secondary">Reserve</Button>{/snippet}
    With a store room and the use of the yard.
  </Card>
{/snippet}
{#snippet tile()}
  <Card class="w-72 max-w-full" title="Studio 4" description="Ground floor">
    {#snippet aside()}<Money valueInCents={48000} currency="EUR" />{/snippet}
    With a store room and the yard.
  </Card>
{/snippet}
{#snippet list()}
  <Card class="w-full max-w-xl" inset="none" title="Rooms let">
    <EntityList label="Rooms let">
      {#each ROOMS as room (room.id)}
        <EntityRow role="listitem" title={room.name}>
          {#snippet meta()}<span>{room.place}</span>{/snippet}
          {#snippet trailing()}<Money valueInCents={room.cents} currency="EUR" />{/snippet}
        </EntityRow>
      {/each}
    </EntityList>
  </Card>
{/snippet}
{#snippet caps()}
  <div class="grid w-full max-w-xl grid-cols-[repeat(auto-fit,minmax(min(14rem,100%),1fr))] gap-4">
    <Card heading="caps" title="Tenant">
      {#snippet aside()}<IconButton icon={Pencil} aria-label="Edit the tenant" />{/snippet}
      Imani Rookwood
    </Card>
    <Card heading="caps" title="Keys">Two, with the caretaker</Card>
  </div>
{/snippet}
{#snippet ruleDo()}
  <Card class="w-72 max-w-full" title="Studio 4"><div class="{WELL_SURFACE} p-3">The key is with the caretaker.</div></Card>
{/snippet}
{#snippet ruleDont()}
  <Card class="w-72 max-w-full" title="Studio 4"><Card inset="compact">The key is with the caretaker.</Card></Card>
{/snippet}
