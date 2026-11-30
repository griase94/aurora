<!-- The stage's side panel: Props, Tokens and A11y. On a phone (WS-13 B) it is
     a non-modal dock over the bottom of the screen, opened from a Props
     button; from md up it is a column beside or under the stage. Its height
     is locked at the Props tab's on wide screens, so Tokens or A11y never
     change the page's height. -->
<script lang="ts">
  import type { Args, ShowcaseEntry } from "../contract";
  import { SegmentedControl } from "../../../../../../../packages/svelte/src/lib/components/ui/segmented-control/index.js";
  import Controls from "./Controls.svelte";
  import { API } from "../api";
  import TokenSwatches from "./TokenSwatches.svelte";
  import { t } from "../i18n/strings";
  import X from "@lucide/svelte/icons/x";

  let {
    entry,
    args,
    setArg,
    resetArgs,
    panel = $bindable("props"),
    panelEl = $bindable(),
    canvas,
    hit,
    docked,
    dockOpen,
    onclose,
    onfocusout,
  }: {
    entry: ShowcaseEntry;
    args: Args;
    setArg: (k: string, v: string | number | boolean) => void;
    resetArgs: () => void;
    panel?: "props" | "tokens" | "a11y";
    panelEl?: HTMLElement | undefined;
    /** The stage's canvas: the token swatches read the live specimen from it. */
    canvas: HTMLElement | undefined;
    /** The measured hit area of the specimen's first control ("" when nothing can be pressed). */
    hit: string;
    /** WS-13 B: the panel is a phone dock. */
    docked: boolean;
    dockOpen: boolean;
    onclose: () => void;
    onfocusout: (e: FocusEvent) => void;
  } = $props();

  /** Locked at the Props tab's height on wide screens. */
  let lockH = $state(0);
  function pickPanel(v: typeof panel) {
    if (panel === "props" && v !== "props" && panelEl) lockH = panelEl.offsetHeight;
    panel = v;
  }
  const locked = $derived(panel !== "props" && lockH > 0);
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
  bind:this={panelEl}
  id="sc-stage-panel"
  aria-label={t("stage.panel")}
  data-chrome
  data-stage-panel
  data-docked={docked && dockOpen ? "" : undefined}
  {onfocusout}
  style:--lock-h={locked ? `${lockH}px` : undefined}
  onkeydown={(e) => {
    if (docked && dockOpen && e.key === "Escape" && !e.defaultPrevented) {
      e.preventDefault();
      onclose();
    }
  }}
  class="flex min-w-0 flex-col gap-4 rounded-(--radius-stage) border border-(--sc-chrome-edge) bg-card p-4 {locked ? 'xl:h-(--lock-h)' : ''} {docked
    ? dockOpen
      ? 'max-md:fixed max-md:inset-x-2 max-md:bottom-[calc(0.5rem+env(safe-area-inset-bottom,0px))] max-md:z-[45] max-md:max-h-[52svh] max-md:overflow-y-auto max-md:shadow-(--elev-4-drop)'
      : 'max-md:hidden'
    : ''}"
>
  {#if docked && dockOpen}
    <div class="flex items-center justify-between gap-3 md:hidden">
      <p class="text-lead font-semibold text-ink-900">{t("stage.dock.title", { name: entry.title })}</p>
      <button type="button" class="inline-grid size-11 place-items-center rounded-lg text-ink-700 hover:bg-secondary" aria-label={t("stage.dock.close")} onclick={onclose}><X class="size-5" aria-hidden="true" /></button>
    </div>
  {/if}
  <SegmentedControl
    aria-label={t("stage.panel.show")}
    value={panel}
    onValueChange={(v) => pickPanel(v as typeof panel)}
    options={[
      { value: "props", label: t("stage.tab.props") },
      { value: "tokens", label: t("stage.tab.tokens") },
      { value: "a11y", label: t("stage.tab.a11y") },
    ]}
    class="w-full [&>button]:flex-1 [@media(pointer:coarse)]:h-[3.25rem] [@media(pointer:coarse)]:min-h-[3.25rem] [@media(pointer:coarse)]:[&_[role=radio]]:h-full"
  />
  <!-- Locked at the Props tab's height on wide screens, a longer tab scrolls
       here, under the tab switch: a named region a keyboard can reach and
       scroll, fading at its foot while more is below. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    data-panel={panel}
    class={locked ? "sc-scroll-y xl:-mx-1 xl:min-h-0 xl:flex-1 xl:overflow-y-auto xl:px-1 xl:pb-2" : ""}
    tabindex={locked ? 0 : undefined}
    role={locked ? "region" : undefined}
    aria-label={locked ? t(panel === "tokens" ? "stage.tab.tokens" : "stage.tab.a11y") : undefined}
  >
    {#if panel === "props"}
      <Controls controls={entry.controls ?? {}} {args} onchange={setArg} onreset={resetArgs} described={API[entry.source]?.props ?? []} />
    {:else if panel === "tokens"}
      <TokenSwatches names={entry.tokens ?? []} root={() => canvas?.querySelector(`[data-specimen="${entry.id}"] > div`) ?? null} />
    {:else}
      <!-- Only what the stage measures lives here (the hit area of the
           specimen as it is set now); role, keys and focus are the
           Accessibility section's, one jump away, not said twice. -->
      <dl class="flex flex-col gap-3 text-body">
        <div>
          <dt class="text-meta font-semibold text-ink-500">{t("stage.a11y.hit")}</dt>
          <dd class="sc-num mt-0.5 text-ink-900" data-hit-area>{#if hit}{hit} <span class="text-micro text-ink-500">{t("stage.a11y.measure")}</span>{:else}<span class="text-ink-500">{t("stage.a11y.noHit")}</span>{/if}</dd>
        </div>
      </dl>
      <button
        type="button"
        class="inline-flex min-h-6 items-center self-start text-left text-body text-ink-700 underline decoration-ink-300 underline-offset-4 hover:text-ink-900 [@media(pointer:coarse)]:min-h-11"
        onclick={() => {
          const h = document.getElementById("sec-a11y");
          h?.scrollIntoView({ block: "start" });
          h?.setAttribute("tabindex", "-1");
          h?.focus({ preventScroll: true });
        }}>{t("stage.a11y.more")}</button
      >
    {/if}
  </div>
</section>
