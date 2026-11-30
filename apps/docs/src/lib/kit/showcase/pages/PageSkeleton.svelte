<!-- While a component page's entry loads (a few milliseconds from cache, a
     moment on a cold start): the page's own shape, quiet, never a spinner.
     A viewport tall, like the page it stands in for, so the colophon stays
     below the fold until the page lands (App's wrapper drops its own floor
     once it has an element child). -->
<div class="flex min-h-[100dvh] flex-col gap-5" aria-busy="true" data-page-skeleton>
  <div class="h-4 w-40 rounded bg-(--sc-chrome-sunk)"></div>
  <div class="h-12 w-72 max-w-full rounded-lg bg-(--sc-chrome-sunk)"></div>
  <div class="h-5 w-[36rem] max-w-full rounded bg-(--sc-chrome-sunk)"></div>
  <div class="mt-4 h-[22rem] rounded-(--radius-stage) bg-(--sc-chrome-sunk)"></div>
</div>
