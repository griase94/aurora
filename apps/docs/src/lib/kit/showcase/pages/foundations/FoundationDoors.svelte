<!-- The Foundations doors: one tile per live chapter, its emblem on the
     tile ground (WS-14), its title and layer under it. Home lists them; the
     WS-14 moment shows them beside the wall. -->
<script lang="ts">
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import LayerBadge from "../../shell/LayerBadge.svelte";
  import ChapterArt from "./ChapterArt.svelte";
  import { t } from "../../i18n/strings";
  import { CHAPTERS } from "../../pages";
  import { tileGround } from "../../ws";

  const doors = CHAPTERS.filter((c) => c.live);
</script>

<!-- Seven doors: four and three from sm, one row of seven from 100rem; on a
     phone the seventh takes the last row whole. -->
<ul class="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3 min-[100rem]:grid-cols-7 max-sm:[&>li:last-child:nth-child(odd)]:col-span-2">
  {#each doors as c (c.slug)}
    <li>
      <a
        href="#/f/{c.slug}"
        class="sc-edge group flex h-full flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-(--sc-chrome-edge) transition-[box-shadow] hover:shadow-(--elev-2-drop) hover:ring-ink-300"
      >
        <div class="{tileGround()} grid h-24 place-items-center sm:h-28" aria-hidden="true">
          <ChapterArt slug={c.slug} />
        </div>
        <!-- On a phone's half-width door the title takes the row and the
             badge and arrow sit under it: beside them „Type & numbers"
             broke after the ampersand. -->
        <div class="flex items-center gap-2 px-4 py-3 max-sm:flex-wrap max-sm:gap-y-1.5 max-sm:px-3">
          <span class="min-w-0 flex-1 text-body font-semibold text-ink-900 max-sm:basis-full">{t(c.title)}</span>
          <LayerBadge layer={c.layer} compact />
          <ArrowRight class="size-4 shrink-0 text-ink-500 transition-transform group-hover:translate-x-0.5 max-sm:ml-auto" aria-hidden="true" />
        </div>
      </a>
    </li>
  {/each}
</ul>
