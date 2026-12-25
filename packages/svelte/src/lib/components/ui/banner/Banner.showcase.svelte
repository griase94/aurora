<script module lang="ts">
  import { Banner } from "./index.js";
  import { Button } from "../button/index.js";
  import { TONES } from "../../../styles/tone";
  import type { Args, ShowcaseEntry } from "$atlas/contract";

  const attr = (a: Args, key: string, standard: string) => (a[key] && a[key] !== standard ? ` ${key}="${a[key]}"` : "");

  export const entry: ShowcaseEntry = {
    id: "banner",
    title: "Banner",
    group: "feedback",
    source: "packages/svelte/src/lib/components/ui/banner/Banner.svelte",
    importFrom: "@aurora/svelte/banner",
    importName: "Banner",
    line: { en: "One thing that is true for the whole app, as part of the frame" },
    keywords: ["banner", "test system", "maintenance", "system bar", "announcement bar"],
    tileShape: "wide",
    stage: { mode: "inline", width: "wide" },
    controls: {
      tone: { type: "select", options: [...TONES], default: "info", initial: "warn" },
      variant: { type: "select", options: ["tint", "edged", "solid"], default: "tint" },
      align: { type: "select", options: ["auto", "start", "center"], default: "auto" },
      action: { type: "boolean", default: false, label: { en: "an act behind the words" } },
      dismiss: { type: "boolean", default: false, label: { en: "can be closed" } },
    },
    playground,
    tile,
    codeScript: (a) =>
      [
        a["action"] ? `import { Button } from "@aurora/svelte/button";` : "",
        a["dismiss"]
          ? `const remember = () => localStorage.setItem("offline-banner", "closed");`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
    code: (a) =>
      `<Banner${attr(a, "tone", "info")}${attr(a, "variant", "tint")}${attr(a, "align", "auto")} title="You are offline."${a["dismiss"] ? " onDismiss={remember}" : ""}>\n  Changes are kept and sent when the connection returns.\n${a["action"] ? `  {#snippet actions()}<Button variant="link">See what waits</Button>{/snippet}\n` : ""}</Banner>`,
    rules: [
      {
        good: ruleDo,
        bad: ruleDont,
        goodWhy: { en: "It is true for the whole app, so it is part of the frame." },
        badWhy: { en: "It is about one job. As a banner it reads as if the whole app had a problem." },
      },
    ],
    a11y: {
      role: "region, named by its kind and its title; said once when it appears",
      focus: { en: "Not focusable itself; its act and its close button are. Closing it puts the focus back." },
    },
    tokens: ["--au-banner-pad-block", "--au-banner-safe-top", "--au-control-h-row"],
  };
</script>

{#snippet waiting()}<Button variant="link">See what waits</Button>{/snippet}
{#snippet jobs()}
  <div class="flex flex-col gap-1 px-4 pt-5 pb-8">
    <p class="m-0 text-title-s font-semibold text-ink-900">Jobs</p>
    <p class="m-0 text-body text-ink-500">Six open, two of them today.</p>
  </div>
{/snippet}
{#snippet playground(a: Args)}
  <div class="w-full overflow-hidden rounded-surface bg-card shadow-elev-1">
    <!-- A new one per choice, so that it can be closed again and again. -->
    {#key `${a.tone} ${a.variant} ${a.align} ${a.action} ${a.dismiss}`}
      <Banner tone={a.tone as never} variant={a.variant as never} align={a.align as never} title="You are offline." live={false} actions={a.action ? waiting : undefined} onDismiss={a.dismiss ? () => {} : undefined}>
        Changes are kept and sent when the connection returns.
      </Banner>
    {/key}
    {@render jobs()}
  </div>
{/snippet}
{#snippet tile()}
  <div class="w-72 overflow-hidden rounded-surface bg-card shadow-elev-1">
    <Banner tone="warn" title="You are offline." live={false}>Changes are kept.</Banner>
    {@render jobs()}
  </div>
{/snippet}
{#snippet ruleDo()}
  <div class="w-full overflow-hidden rounded-surface bg-card shadow-elev-1">
    <Banner tone="neutral" title="Test system." live={false}>Nothing is sent.</Banner>
    {@render jobs()}
  </div>
{/snippet}
{#snippet ruleDont()}
  <div class="w-full overflow-hidden rounded-surface bg-card shadow-elev-1">
    <Banner tone="warn" title="A receipt is missing." live={false}>Job 1042 cannot be paid.</Banner>
    {@render jobs()}
  </div>
{/snippet}
