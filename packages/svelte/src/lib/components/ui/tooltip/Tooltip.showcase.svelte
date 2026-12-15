<script module lang="ts">
  import Copy from "@lucide/svelte/icons/copy";
  import { Tooltip } from "./index.js";
  import { Button } from "../button/index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";

  export const entry: ShowcaseEntry = {
    id: "tooltip",
    title: "Tooltip",
    group: "overlays",
    parts: ["tooltip-provider"],
    source: "packages/svelte/src/lib/components/ui/tooltip/Tooltip.svelte",
    importFrom: "@aurora/svelte/tooltip",
    importName: "Tooltip",
    line: { en: "A one-line name or hint on hover and keyboard focus" },
    keywords: ["tooltip", "hint", "label", "icon button", "shortcut"],
    stage: { mode: "frame", height: 260 },
    controls: {
      label: { type: "text", default: "Copy link" },
      type: { type: "select", options: ["label", "description"], default: "description", initial: "label" },
      side: { type: "select", options: ["top", "bottom", "start", "end"], default: "top" },
      align: { type: "select", options: ["start", "center", "end"], default: "center" },
      shortcut: { type: "boolean", default: false },
    },
    playground,
    tile,
    code: (a) =>
      `<Tooltip label="${a["label"] ?? "Copy link"}"${a["type"] === "label" ? ' type="label"' : ""}${a["side"] && a["side"] !== "top" ? ` side="${a["side"]}"` : ""}${a["align"] && a["align"] !== "center" ? ` align="${a["align"]}"` : ""}${a["shortcut"] ? ' shortcut={["mod", "L"]}' : ""}>\n  {#snippet child({ props })}\n    <Button {...props} size="icon">…</Button>\n  {/snippet}\n</Tooltip>`,
    codeScript: () => `import { Button } from "@aurora/svelte/button";`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "The tooltip's text is the icon button's name, written once." },
        badWhy: { en: "Essential information in a tooltip: a touch screen never shows it." },
      },
    ],
    a11y: {
      role: "none: the trigger is named (type label) or described (type description) by a hidden text in the page; the bubble is hidden from assistive technology",
      keys: [
        { keys: "Tab", effect: { en: "Focuses the trigger and shows the tooltip." } },
        { keys: "Esc", effect: { en: "Closes the tooltip first, before the dialog it sits in." } },
      ],
      focus: { en: "Focus stays on the trigger; the bubble is never focusable." },
    },
  };
</script>

{#snippet trigger(props: Record<string, unknown>)}
  <Button {...props} variant="secondary" size="icon"><Copy aria-hidden="true" /></Button>
{/snippet}
{#snippet playground(a: Args)}
  <div class="flex min-h-28 items-center justify-center {CARD_SURFACE} p-4">
    <Tooltip
      label={String(a.label ?? "Copy link")}
      type={a.type as never}
      side={a.side as never}
      align={a.align as never}
      shortcut={a.shortcut ? ["mod", "L"] : undefined}
    >
      {#snippet child({ props })}{@render trigger(props)}{/snippet}
    </Tooltip>
  </div>
{/snippet}
{#snippet tile()}
  <div class="flex min-h-24 w-56 items-end justify-center {CARD_SURFACE} p-4">
    <Tooltip label="Copy link" type="label" bind:open={() => true, () => {}}>
      {#snippet child({ props })}{@render trigger(props)}{/snippet}
    </Tooltip>
  </div>
{/snippet}
{#snippet ruleDo()}
  <Tooltip label="Delete draft" type="label" bind:open={() => true, () => {}}>
    {#snippet child({ props })}{@render trigger(props)}{/snippet}
  </Tooltip>
{/snippet}
{#snippet ruleDont()}
  <Tooltip label="At least 12 characters" bind:open={() => true, () => {}}>
    {#snippet child({ props })}<input {...props} aria-label="Password" type="password" class="h-10 rounded-control border border-field-edge px-3" />{/snippet}
  </Tooltip>
{/snippet}
