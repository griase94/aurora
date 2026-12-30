<!-- What a `#frame=/t/<id>` document renders: the template's screen under an
     AuroraRoot of its own, with a fixed today, so the fixtures read the same
     on every day, and the made-up organisation they belong to. The page around the frame picks the state and the density;
     `data-specimen` keeps a link of the sample screen from leaving the frame. -->
<script lang="ts">
  import { AuroraRoot } from "../../../../../../../packages/svelte/src/lib/components/ui/aurora-root/index.js";
  import { ui } from "../route.svelte";
  import DemoShell from "./DemoShell.svelte";
  import TemplateScreen from "./TemplateScreen.svelte";
  import type { LoadedTemplate } from "./registry";
  import { densityOf } from "./view";

  let {
    template,
    state: asked,
    density,
    edges,
    depth,
  }: { template: LoadedTemplate; state?: string; density?: string; /** A theme-level choice to try on the whole screen. */ edges?: string; depth?: string } = $props();

  /** Only a plain word reaches the attribute. */
  const word = (v: string | undefined) => (v && /^[a-z]+$/.test(v) ? v : undefined);

  /** What a screen asks of the sample app when it is not a page among the claims in a document that scrolls: where it stands, and what scrolls. */
  const SHELL: Record<string, { at: string; scroll?: "main" }> = {
    overview: { at: "/" },
    settings: { at: "/settings/claims" },
    "period-close": { at: "/ledger" },
    import: { at: "/people/import" },
    // A pinned form footer rests on the phone's tab bar only where main scrolls.
    "form-sectioned": { at: "/people/p-0031/edit", scroll: "main" },
  };
  const shell = $derived(SHELL[template.manifest.id]);

  const known = $derived(template.manifest.states.find((s) => s.id === asked)?.id ?? template.manifest.states[0]!.id);
</script>

<!-- The Atlas has no server: a form the fixtures leave alone would load a new
     document into the frame. -->
<svelte:document onsubmit={(e) => e.preventDefault()} />

{#snippet screen()}
  <!-- A state picked on the page starts fresh, a state the demo goes to stays in place. -->
  {#key known}<TemplateScreen {template} initial={known} />{/key}
{/snippet}

<AuroraRoot
  locale="en-GB"
  currency="EUR"
  timeZone="Europe/Berlin"
  today={() => "2026-09-14"}
  density={densityOf(density)}
  brand={{ name: "Moss & Lantern" }}
  mode={ui.theme === "night" ? "dark" : "light"}
  class={template.Layout ? undefined : "min-h-dvh"}
  data-specimen="template"
  data-template={template.manifest.id}
  data-aurora-edges={word(edges)}
  data-aurora-depth={word(depth)}
>
  {#if template.Layout}
    {@const Layout = template.Layout}
    <Layout>{@render screen()}</Layout>
  {:else if template.manifest.frame === "app"}
    <DemoShell at={shell?.at} scroll={shell?.scroll}>{@render screen()}</DemoShell>
  {:else}
    {@render screen()}
  {/if}
</AuroraRoot>
