<!-- The quiet page an overlay frame opens over: a title and a few rows,
     inert and unread. Over an empty ground the kit's scrim read as a grey
     slab, the frame's hero; over a page it reads as what it is, a page
     dimmed behind a dialog. Drawn from the kit's surfaces only. -->
<div class="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-3 px-5 pt-6" aria-hidden="true" inert data-frame-backdrop>
  <div class="flex items-center justify-between">
    <span class="h-4 w-28 rounded-full bg-ink-900/70"></span>
    <span class="h-7 w-20 rounded-lg bg-card shadow-(--elev-1)"></span>
  </div>
  <span class="h-2.5 w-40 rounded-full bg-ink-300/80"></span>
  <div class="mt-1 flex flex-col overflow-hidden rounded-2xl bg-card shadow-(--elev-1)">
    {#each [0.62, 0.48, 0.55] as w, i (i)}
      <div class="flex items-center gap-3 px-4 py-3 {i ? 'border-t border-(--sc-chrome-edge)' : ''}">
        <span class="size-7 shrink-0 rounded-full bg-secondary"></span>
        <span class="flex flex-1 flex-col gap-1.5"><span class="h-2.5 rounded-full bg-ink-300" style:width="{w * 100}%"></span><span class="h-2 w-1/3 rounded-full bg-secondary"></span></span>
        <span class="h-2.5 w-12 rounded-full bg-ink-300"></span>
      </div>
    {/each}
  </div>
</div>
