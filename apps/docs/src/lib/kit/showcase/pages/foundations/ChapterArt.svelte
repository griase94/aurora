<!-- A Foundations chapter's emblem: a small live drawing of what the
     chapter is about (the duo's two faces, the action, a money figure, a
     corner inside a corner, two densities, an easing curve). Home's doors
     wear it, and the chapter's own header repeats it, so the door a reader
     took is the picture they land on. Decorative: the caller hides it. -->
<script lang="ts">
  import { formatMoney } from "../../../../../../../../packages/svelte/src/lib/components/ui/money/money.svelte";
  import { Button } from "../../../../../../../../packages/svelte/src/lib/components/ui/button/index.js";

  import Check from "@lucide/svelte/icons/check";
  import Pencil from "@lucide/svelte/icons/pencil";
  import Search from "@lucide/svelte/icons/search";
  import AuroraMark from "../../shell/AuroraMark.svelte";

  let { slug }: { slug: string } = $props();
</script>

{#if slug === "colour"}
  <div class="flex overflow-hidden rounded-xl shadow-(--elev-1-drop)">
    <span data-theme="aurora" data-kit-theme="day" class="grid h-14 w-16 place-items-center bg-card text-lead font-semibold text-ink-900">Aa</span>
    <span data-theme="aurora" data-kit-theme="night" class="dark grid h-14 w-16 place-items-center bg-card text-lead font-semibold text-ink-900">Aa</span>
  </div>
{:else if slug === "duo"}
  <span data-specimen="door-duo" lang="de" inert><Button size="cta">Freigeben</Button></span>
{:else if slug === "type"}
  <span class="sc-num text-display font-bold whitespace-nowrap text-ink-900" lang="de">{formatMoney(123456)}</span>
{:else if slug === "shape"}
  <span class="relative block size-16">
    <span class="absolute inset-0 rounded-[14px] border-2 border-ink-900"></span>
    <span class="absolute inset-[10px] rounded-[4px] border border-dashed border-ink-500"></span>
  </span>
{:else if slug === "density"}
  <span class="flex items-end gap-2">
    <span class="flex w-12 flex-col gap-1.5"><span class="h-2 rounded-full bg-ink-900/80"></span><span class="h-2 rounded-full bg-ink-300"></span><span class="h-2 rounded-full bg-ink-300"></span></span>
    <span class="flex w-12 flex-col gap-0.5"><span class="h-1.5 rounded-full bg-ink-900/80"></span><span class="h-1.5 rounded-full bg-ink-300"></span><span class="h-1.5 rounded-full bg-ink-300"></span><span class="h-1.5 rounded-full bg-ink-300"></span><span class="h-1.5 rounded-full bg-ink-300"></span></span>
  </span>
{:else if slug === "icons"}
  <span class="grid grid-cols-2 gap-2.5 text-ink-900"><Check class="size-6" /><Pencil class="size-6" /><Search class="size-6" /><AuroraMark size={24} /></span>
{:else if slug === "motion"}
  <svg viewBox="0 0 100 60" class="h-16 w-28"
    ><path d="M5 55 C 45 55, 25 5, 95 5" fill="none" stroke="var(--ink-900)" stroke-width="2" /><circle cx="5" cy="55" r="3" fill="var(--ink-500)" /><circle
      cx="95"
      cy="5"
      r="3"
      fill="var(--sc-measure)"
    /></svg
  >
{/if}
