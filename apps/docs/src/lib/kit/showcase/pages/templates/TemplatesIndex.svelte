<!-- Every screen template, one door each. No picture of the screen here: at
     a card's size its text would fall under the Atlas's 75 % floor. -->
<script lang="ts">
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import StatusBadge from "../../shell/StatusBadge.svelte";
  import { TEMPLATES } from "../../templates/registry";
  import { t } from "../../i18n/strings";
</script>

<!-- A screen tall even with few doors: the page's frame is a screen tall while a page loads and lets go
     once it has one, so under a short page the footer would jump up into view (a layout shift on load). -->
<div class="flex min-h-[calc(100dvh-3.5rem)] flex-col gap-10" data-page="templates">
  <header class="flex max-w-3xl flex-col gap-3">
    <h1 class="sc-display text-[clamp(2rem,4.2vw,3rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-ink-900">{t("nav.templates")}</h1>
    <p class="text-lead leading-7 text-pretty text-ink-700">{t("tpl.lede")}</p>
  </header>

  <ul class="grid grid-cols-1 gap-4 md:grid-cols-2 min-[112rem]:grid-cols-3">
    {#each TEMPLATES as m (m.id)}
      <li class="min-w-0">
        <a
          href="#/t/{m.id}"
          class="group flex h-full flex-col gap-3 rounded-2xl border border-(--sc-chrome-edge) bg-card p-5 transition-colors duration-(--sc-dur-quick) hover:border-ink-300"
          data-template-door={m.id}
        >
          <span class="flex items-start justify-between gap-3">
            <span class="text-title-s font-semibold tracking-[-0.01em] text-ink-900" lang="en">{m.title}</span>
            <StatusBadge word={m.status} />
          </span>
          <span class="text-body leading-6 text-pretty text-ink-700" lang="en">{m.purpose}</span>
          <span class="mt-auto flex items-center justify-between gap-3 pt-1 text-meta text-ink-500">
            <span>{t(`tpl.frame.${m.frame}`)} · {t("tpl.states.n", { n: m.states.length })}</span>
            <ArrowRight class="size-4 shrink-0 text-ink-500 group-hover:text-ink-900" aria-hidden="true" />
          </span>
        </a>
      </li>
    {/each}
  </ul>
</div>
