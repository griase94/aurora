<!-- A template section the entry has nothing for yet. It keeps its place in
     the fixed order (the template test reads it), and the empty sections
     that follow each other read as ONE quiet line on the page: "Not on this
     page yet: Variants × states · Demos · Rules" (three stacked "no … yet"
     lines read as a backlog). The component page lays them out in a row;
     what each one lacks is its title tooltip and its screen-reader text. -->
<script lang="ts">
  import { t } from "../i18n/strings";
  import { INTERNAL } from "../public";
  let { id, section, title, note }: { id: string; section: string; title: string; note: string } = $props();
</script>

<!-- The public build shows what a page has, never what it lacks. -->
{#if INTERNAL}
<section aria-labelledby={id} data-section={section} data-na class="sc-na -my-6 flex items-baseline gap-x-1.5 text-body text-ink-500 sm:-my-7" title={note}>
  <span class="sc-na-lead">{t("cp.na.lead")}</span>
  <h2 {id} class="text-body font-medium text-ink-700">{title}</h2>
  <span class="sc-sr">: {note}</span>
</section>
{/if}
