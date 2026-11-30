<!-- Variants × states, painted with forced states. Rows come from tv() where
     there is one; hover, focus and pressed are the component's own CSS rules,
     cloned and forced on (forceStates.ts). Scrolls in its own container. -->
<script lang="ts">
  import { onMount } from "svelte";
  import type { MatrixSpec, StateName } from "../contract";
  import { installForcedStates, markFocusTarget } from "./forceStates";
  import { t } from "../i18n/strings";

  let { spec, name }: { spec: MatrixSpec; name: string } = $props();
  onMount(installForcedStates);
  const LABEL: Record<StateName, { en: string; de: string }> = {
    rest: { en: "rest", de: "Ruhe" },
    hover: { en: "hover", de: "Hover" },
    focus: { en: "focus", de: "Fokus" },
    // A column head in German starts upper case like its neighbours
    // (Ruhe, Hover, Fokus), whatever the word class.
    pressed: { en: "pressed", de: "Gedrückt" },
    busy: { en: "busy", de: "Läuft" },
    disabled: { en: "disabled", de: "Gesperrt" },
    invalid: { en: "invalid", de: "Ungültig" },
    on: { en: "on", de: "An" },
  };
  import { ui } from "../route.svelte";
</script>

<!-- The cells are paintings of states, not controls: inert, so a keyboard
     does not walk forty identical buttons (Button had 40 tab stops here).
     The scroller takes focus instead, so its far columns stay reachable. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="sc-scroll-x rounded-xl border border-(--sc-chrome-edge) sc-ground-neutral" data-matrix tabindex="0" role="region" aria-label="{t('cp.matrix')}: {name}">
  <table class="w-full border-collapse text-left">
    <caption class="sc-sr">{t("cp.matrix")}: {name}</caption>
    <thead>
      <tr>
        <th scope="col" class="sc-mono sticky left-0 z-[1] bg-background/0 px-4 pt-3 pb-2 text-micro font-medium text-ink-500">{spec.prop}</th>
        {#each spec.states as s (s)}
          <th scope="col" class="px-3 pt-3 pb-2 text-meta font-semibold text-ink-500">{LABEL[s][ui.lang]}</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each spec.rows as row (row)}
        <tr class="border-t border-(--sc-chrome-edge)">
          <th scope="row" class="sc-mono px-4 py-3 text-meta font-medium whitespace-nowrap text-ink-900">{row}</th>
          {#each spec.states as s (s)}
            <td class="px-3 py-3 align-middle">
              <div data-force-state={s} data-specimen="matrix" lang="de" class="flex min-w-max items-center" inert use:markFocusTarget={spec.focusTarget}>{@render spec.cell(row, s)}</div>
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>
