<script module lang="ts">
  import { Toggletip } from "./index.js";
  import { CARD_SURFACE } from "../card-class";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  export const entry: ShowcaseEntry = {
    id: "toggletip",
    title: "Toggletip",
    group: "overlays",
    source: "packages/svelte/src/lib/components/ui/toggletip/Toggletip.svelte",
    importFrom: "@aurora/svelte/toggletip",
    importName: "Toggletip",
    line: { en: "An explanation behind an info button, announced and anchored" },
    keywords: ["toggletip", "info", "hint", "explanation", "touch"],
    stage: { mode: "frame", height: 260 },
    controls: {
      size: { type: "select", options: ["sm", "md", "lg", "xl"], default: "md" },
      variant: { type: "select", options: ["outline", "solid"], default: "outline" },
      side: { type: "select", options: ["top", "bottom", "start", "end"], default: "top" },
      align: { type: "select", options: ["start", "center", "end"], default: "start" },
      touchTarget: { type: "select", options: ["overlay", "box"], default: "overlay" },
    },
    playground,
    tile,
    code: (a) =>
      `<Toggletip aria-label="About the hourly rate"${a["size"] && a["size"] !== "md" ? ` size="${a["size"]}"` : ""}${a["variant"] && a["variant"] !== "outline" ? ` variant="${a["variant"]}"` : ""}${a["side"] && a["side"] !== "top" ? ` side="${a["side"]}"` : ""}${a["align"] && a["align"] !== "start" ? ` align="${a["align"]}"` : ""}${a["touchTarget"] === "box" ? ' touchTarget="box"' : ""}>\n  The rate excludes tax and travel.\n</Toggletip>`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "One sentence beside the word it explains." },
        badWhy: { en: "Controls in the bubble: focus never enters it. That is a Popover." },
      },
    ],
    a11y: {
      role: "button with aria-expanded; the message is spoken through a status region beside it",
      keys: [
        { keys: "Enter / Space", effect: { en: "Opens and closes the bubble; focus stays on the button." } },
        { keys: "Esc", effect: { en: "Closes the bubble; focus is on the button." } },
        { keys: "Tab", effect: { en: "Goes into the bubble's link when it has one, else on, closing the bubble." } },
      ],
      focus: { en: "Focus stays on the button while the bubble is open." },
      hit: { en: "Up to 44 px around the circle under a coarse pointer, less what a field right under the label covers; a full 44 px box with touchTarget=\"box\"." },
    },
  };
</script>

{#snippet playground(a: Args)}
  <div class="flex min-h-40 items-center gap-2 {CARD_SURFACE} p-4 text-body text-ink-900">
    Hourly rate
    <Toggletip aria-label="About the hourly rate" size={a.size as never} variant={a.variant as never} side={a.side as never} align={a.align as never} touchTarget={a.touchTarget as never}>
      The rate excludes tax and travel.
    </Toggletip>
  </div>
{/snippet}
{#snippet tile()}
  <div class="flex min-h-28 w-56 items-end gap-2 {CARD_SURFACE} p-4 text-body text-ink-900">
    Hourly rate
    <Toggletip aria-label="About the hourly rate" bind:open={() => true, () => {}}>The rate excludes tax and travel.</Toggletip>
  </div>
{/snippet}
{#snippet ruleDo()}
  <span class="flex min-h-24 items-end gap-2 text-body text-ink-900">
    Hourly rate
    <Toggletip aria-label="About the hourly rate" bind:open={() => true, () => {}}>The rate excludes tax and travel.</Toggletip>
  </span>
{/snippet}
{#snippet ruleDont()}<span class="text-body text-ink-700">A currency menu and a Save button inside the bubble</span>{/snippet}
