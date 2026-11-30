<!-- How far hover moves the duo surface (--c-duo-shift): Breathe 50 % ships,
     Swap 100 % is the alternative (WS-7, an open choice).
     Each option shows the button at rest and as a hover paints it (the kit's
     own :hover rules, cloned under data-force-state), side by side, so touch
     and static viewers see the difference. `only` shows the option in force
     alone, for a frame (#frame=/m/shift). -->
<script lang="ts">
  import { onMount } from "svelte";
  import Xr from "../stage/Xr.svelte";
  import { Button } from "../../../../../../../packages/svelte/src/lib/components/ui/button/index.js";
  import Check from "@lucide/svelte/icons/check";
  import { t } from "../i18n/strings";
  import { installForcedStates } from "../stage/forceStates";
  import { ws } from "../ws";

  let { only = false }: { only?: boolean } = $props();

  onMount(installForcedStates);
  /** What ships: Breathe, unless the WS-7 pick (or a ?ws= preview) says Swap. */
  const shipped = $derived(ws("WS-7") === "B" ? "100%" : "50%");
  const OPTIONS = [
    { shift: "50%", title: "duo.breathe", note: "duo.breathe.note" },
    { shift: "100%", title: "duo.swap", note: "duo.swap.note" },
  ] as const;
  const shown = $derived(only ? OPTIONS.filter((o) => o.shift === shipped) : OPTIONS);
</script>

<div class="grid grid-cols-1 gap-3 {only ? '' : '@2xl:grid-cols-2'}" data-ws="WS-7" data-duo-shifts>
  {#each shown as o (o.shift)}
    <figure class="m-0 flex flex-col overflow-hidden rounded-2xl border bg-card {shipped === o.shift && !only ? 'border-ink-700' : 'border-(--sc-chrome-edge)'}" data-duo-shift={o.shift} data-shipped={shipped === o.shift ? "" : undefined}>
      <div class="sc-ground-wash grid grid-cols-2">
        {#each ["rest", "hover"] as st (st)}
          <div class="flex h-40 flex-col items-center justify-center gap-3 px-2 {only ? '@xl:h-56' : ''}" data-specimen="duo-{o.shift}-{st}">
            <span class="rounded-full bg-card px-2 py-0.5 text-meta font-semibold text-ink-700" data-chrome>{st === "rest" ? t("duo.rest") : t("duo.hover")}</span>
            <div data-force-state={st === "hover" ? "hover" : undefined} inert={st === "hover" ? true : undefined} lang="de">
              <Xr name="Button"><Button size="cta" style="--au-button-primary-shift: {o.shift}; --c-duo-shift: {o.shift}"><Check class="size-4" />Freigeben</Button></Xr>
            </div>
          </div>
        {/each}
      </div>
      <figcaption class="flex flex-col gap-1 border-t border-(--sc-chrome-edge) px-4 py-3">
        <span class="flex flex-wrap items-center gap-2 text-lead font-semibold text-ink-900">
          {t(o.title)}
          <code class="sc-mono text-meta font-normal whitespace-nowrap text-ink-500">--c-duo-shift: {o.shift}</code>
        </span>
        <!-- The chip's row is reserved in both captions, so the two notes
             start on one line whichever option ships. -->
        {#if !only}<span class="flex"><span class="rounded-full bg-ink-900 px-2 py-0.5 text-meta font-semibold whitespace-nowrap text-background {shipped === o.shift ? '' : 'invisible'}" aria-hidden={shipped === o.shift ? undefined : "true"}>{t("duo.shipped")}</span></span>{/if}
        <span class="text-body leading-5 text-ink-700">{t(o.note)}</span>
      </figcaption>
    </figure>
  {/each}
</div>
