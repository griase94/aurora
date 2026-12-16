<script module lang="ts">
  import { PageHeader } from "./index.js";
  import { Button } from "../button/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "page-header",
    title: "PageHeader",
    group: "frames",
    source: "packages/svelte/src/lib/components/ui/page-header/PageHeader.svelte",
    importFrom: "@aurora/svelte/page-header",
    importName: "PageHeader",
    line: { en: "The top of a page: back link or trail, title, actions, facts and tabs" },
    keywords: ["page", "header", "title", "heading", "back", "actions", "breadcrumbs"],
    controls: {
      actionsLayout: { type: "select", options: ["row", "icon"], default: "row" },
      back: { type: "boolean", default: true },
    },
    playground,
    tile,
    codeScript: () => `import { Button } from "@aurora/svelte/button";`,
    code: (a) =>
      `<PageHeader title="Job 1042"${a["back"] === false ? "" : ' back={{ href: "/jobs", label: "Jobs" }}'}${a["actionsLayout"] === "icon" ? ' actionsLayout="icon"' : ""}>\n  {#snippet actions()}<Button>New job</Button>{/snippet}\n</PageHeader>`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "One primary action beside the title." },
        badWhy: { en: "Four buttons crowd the title and none is the main one." },
      },
    ],
    a11y: {
      role: "header with the title as a heading (h1 by default); the back link names the parent",
      focus: { en: "Tab reaches the back link or the trail, then the actions." },
    },
  };
</script>

{#snippet primary()}<Button>New job</Button>{/snippet}
{#snippet crowd()}<Button>New</Button><Button>Export</Button><Button>Print</Button><Button>Share</Button>{/snippet}
{#snippet playground(a: Args)}
  <div class="w-full {CARD_SURFACE} p-4">
    <PageHeader
      title="Job 1042"
      headingLevel={2}
      titleHandoff={false}
      back={a.back === false ? undefined : { href: "/jobs", label: "Jobs" }}
      actionsLayout={a.actionsLayout as never}
      actions={primary}
    >
      {#snippet meta()}Unit 7, North depot · Due Friday{/snippet}
    </PageHeader>
  </div>
{/snippet}
{#snippet tile()}
  <div class="w-72 {CARD_SURFACE} p-3">
    <PageHeader title="Job 1042" headingLevel={3} titleHandoff={false} back={{ href: "/jobs", label: "Jobs" }} />
  </div>
{/snippet}
{#snippet ruleDo()}<article class="w-64"><PageHeader title="Open jobs" headingLevel={3} titleHandoff={false} actions={primary} /></article>{/snippet}
{#snippet ruleDont()}<article class="w-64"><PageHeader title="Open jobs" headingLevel={3} titleHandoff={false} actions={crowd} /></article>{/snippet}
