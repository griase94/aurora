<!-- The quick look: the kit's own Sheet with a stage, the controls and the
     snippet. "Open page" sits in the header, beside the status, so the one
     way on is in view without scrolling. Focus starts on the title (never
     inside the live specimen) and returns to the tile that opened it; a
     frame entry's Esc reaches the sheet too (Frame.svelte). On a phone a
     frame is laid out at the width the sheet has, never scaled under it. -->
<script lang="ts">
  import * as Sheet from "../../../../../../../packages/svelte/src/lib/components/ui/sheet/index.js";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import { loadEntry, loadedEntry } from "../registry";
  import type { ShowcaseEntry } from "../contract";
  import { snippetFor } from "../contract";
  import { argsFromQuery, queryValue } from "../args";
  import { ui, nav, setQuery } from "../route.svelte";
  import { t, L } from "../i18n/strings";
  import { statusFor } from "../meta";
  import Specimen from "../stage/Specimen.svelte";
  import { specimenLabels } from "../stage/specimen-labels";
  import Frame from "../stage/Frame.svelte";
  import Controls from "../stage/Controls.svelte";
  import Snippet from "../stage/Snippet.svelte";
  import StatusBadge from "../shell/StatusBadge.svelte";

  let { id, onclose }: { id: string | undefined; onclose: () => void } = $props();
  /** The entry on show. Kept after `id` clears, so the sheet animates out and
   *  its close hook (which returns focus) runs: unmounting it at once left
   *  focus on <body>. */
  let entry = $state<ShowcaseEntry | undefined>(undefined);
  let stageW = $state(0);
  /** The specimen is a picture until asked for: inert, so Tab and Esc stay
   *  with the sheet, and a frame's own overlay never takes focus on open. */
  let live = $state(false);
  let stage: HTMLDivElement | undefined = $state();
  /** The tile that opened the quick look: focus goes back to it on close. */
  let opener: string | undefined;
  function focusOpener() {
    const back = opener;
    if (!back) return;
    const tile = document.querySelector<HTMLElement>(`[data-tile="${CSS.escape(back)}"]`);
    if (!tile) return;
    tile.focus({ preventScroll: true });
    tile.scrollIntoView({ block: "nearest" });
  }
  $effect(() => {
    const now = id;
    if (now) {
      opener = now;
      live = false;
      return;
    }
    // Belt and braces for a close the sheet's hook does not see (a back
    // button, a hash change): once the layer is gone, focus the tile if
    // nothing else holds focus.
    const late = setTimeout(() => {
      const a = document.activeElement;
      if (!a || a === document.body) focusOpener();
    }, 450);
    return () => clearTimeout(late);
  });
  $effect(() => {
    const want = id;
    if (!want) return;
    const hit = loadedEntry(want);
    if (hit) entry = hit;
    else void loadEntry(want).then((e) => (entry = id === want ? e : entry));
  });
  const args = $derived(entry ? argsFromQuery(entry, ui.query) : {});
  const open = $derived(!!id && !!entry && entry.id === id);
  function onOpenChange(v: boolean) {
    if (!v) onclose();
  }
  // Esc closes the quick look itself, ahead of the overlay layers the wall's
  // tiles hold open as pictures: the layer stack put a tile's dialog above
  // the sheet once its tile re-rendered, and the first Esc went to it (it
  // took two Escapes on every overlay tile). An Esc from a live frame arrives
  // here only when the frame's own overlay did not use it.
  //
  // Tab stays inside the sheet. The kit Sheet traps focus, but the wall's
  // overlay tiles mount focus scopes of their own as pictures, and the last
  // one mounted wins the stack: past the close button, focus walked out to
  // the skip link behind the scrim (WCAG 2.4.3). So the sheet wraps Tab
  // itself, both ends computed outside [inert] (a still specimen).
  const TABBABLE =
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';
  function tabbables(root: Element): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter(
      (el) => !el.closest("[inert]") && el.tabIndex >= 0 && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden",
    );
  }
  $effect(() => {
    if (!open) return;
    const keys = (e: KeyboardEvent) => {
      const sheet = document.querySelector<HTMLElement>("[data-quicklook]");
      if (!sheet) return;
      const a = document.activeElement;
      if (e.key === "Tab") {
        const all = tabbables(sheet);
        if (!all.length) return;
        const first = all[0]!;
        const last = all[all.length - 1]!;
        const inside = !!a && sheet.contains(a);
        if (!inside || (!e.shiftKey && a === last) || (e.shiftKey && a === first)) {
          e.preventDefault();
          (inside ? (e.shiftKey ? last : first) : first).focus();
        }
        return;
      }
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (a && a !== document.body && !sheet.contains(a)) return;
      // An open layer inside the sheet (a live specimen's tooltip, menu or
      // popover, WCAG 1.4.13) takes its own Esc first: anything in the live
      // stage that says it is open, not only an ancestor of the focus (a
      // focused tooltip trigger lost its Esc to the sheet).
      if (a && sheet.contains(a) && sheet.querySelector('[data-ql-stage] :is([data-state="open"], [data-state="delayed-open"], [data-state="instant-open"], [aria-expanded="true"]):not([inert] *)')) return;
      e.preventDefault();
      e.stopPropagation();
      onclose();
    };
    window.addEventListener("keydown", keys, true);
    return () => window.removeEventListener("keydown", keys, true);
  });
  /** Bumped when a live overlay in the frame closed: the picture remounts open. */
  let nonce = $state(0);
  function overlayClosed() {
    nonce += 1;
    live = false;
    requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-quicklook] [data-ql-try]")?.focus());
  }
  const frameRoute = $derived.by(() => {
    if (!entry) return "";
    const parts: string[] = [];
    for (const [k, v] of Object.entries(args)) if (v !== undefined && v !== "") parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(v === true ? "1" : v === false ? "0" : String(v))}`);
    if (nonce) parts.push(`n=${nonce}`);
    return `/c/${entry.id}?${parts.join("&")}`;
  });
</script>

{#if entry}
  {@const e = entry}
  {@const s = statusFor(e.source, true)}
  <Sheet.Root {open} {onOpenChange}>
    <Sheet.Content
      side="right"
      data-chrome
      class="gap-0 overflow-y-auto p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[36rem]"
      data-quicklook={entry.id}
      onOpenAutoFocus={(ev: Event) => {
        ev.preventDefault();
        document.getElementById("ql-title")?.focus();
      }}
      onCloseAutoFocus={(ev: Event) => {
        ev.preventDefault();
        focusOpener();
      }}
    >
      <div class="flex flex-col gap-2 border-b border-(--sc-chrome-edge) px-5 pt-5 pb-4 pr-14">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Sheet.Title id="ql-title" tabindex={-1} class="text-title font-semibold tracking-[-0.02em] text-ink-900 outline-none">{entry.title}</Sheet.Title>
          <StatusBadge mark={s.mark} reason={s.reason} />
        </div>
        <Sheet.Description class="text-body leading-6 text-ink-700">{L(entry.summary)}</Sheet.Description>
        <button
          type="button"
          onclick={() => {
            const q = { ...ui.query };
            delete q["peek"];
            delete q["from"];
            nav(`/c/${e.id}`, q);
          }}
          class="mt-1 inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg bg-ink-900 px-4 text-body font-semibold text-background hover:bg-ink-700"
          data-ql-open>{t("wall.open")}<ArrowRight class="size-4" /></button
        >
      </div>
      <div class="flex flex-col gap-5 p-5">
        <div class="overflow-hidden rounded-2xl border border-(--sc-chrome-edge)" bind:clientWidth={stageW}>
          <div bind:this={stage} inert={!live} data-ql-stage={live ? "live" : "still"}>
            {#if entry.stage?.mode === "frame"}
              <!-- Laid out at the width the sheet has, never scaled under
                   it: on a phone the wash's inset goes, so 390 shows the
                   frame at 100 %. Quiet until "Try it here": its own dialog
                   never takes focus from the sheet. -->
              {@const room = stageW ? stageW - (stageW < 420 ? 2 : 34) : 390}
              {@const fw = Math.max(320, Math.min(390, room))}
              <div class="sc-ground-neutral max-sm:p-0 sm:p-4"
                ><Frame
                  route={frameRoute}
                  theme={ui.theme}
                  lang={ui.lang}
                  width={fw}
                  height={entry.stage.height ?? 520}
                  device="none"
                  title={t("stage.frame", { name: entry.title, w: fw })}
                  inert={!live}
                  quiet
                  {live}
                  onsteal={() => document.getElementById("ql-title")?.focus({ preventScroll: true })}
                  onclosed={overlayClosed}
                /></div
              >
            {:else}
              <Specimen {entry} {args} minH={220} {...specimenLabels(entry)} />
            {/if}
          </div>
          <!-- Under the stage, never over it: the pill covered Umbenennen and
               "12 Buchungen zeigen". -->
          <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-(--sc-chrome-edge) bg-(--sc-chrome-sunk) px-3 py-2" data-ql-trybar>
            <span class="text-meta text-ink-500">{live ? t("ql.live") : t("ql.still")}</span>
            {#if !live}
              <button
                type="button"
                class="inline-flex min-h-11 items-center rounded-full bg-card px-4 text-body font-semibold text-ink-900 shadow-(--elev-1-drop) ring-1 ring-(--sc-chrome-edge) hover:bg-secondary"
                data-ql-try
                onclick={() => {
                  live = true;
                  if (entry?.stage?.mode === "frame") return;
                  requestAnimationFrame(() => stage?.querySelector<HTMLElement>("button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])")?.focus());
                }}>{t("ql.try")}</button
              >
            {/if}
          </div>
        </div>
        <Controls controls={entry.controls ?? {}} {args} onchange={(k, v) => setQuery({ [k]: queryValue(e, k, v) })} onreset={() => setQuery(Object.fromEntries(Object.keys(e.controls ?? {}).map((k) => [k, undefined])))} />
        <Snippet code={snippetFor(entry, args)} label={entry.importName + ".svelte"} compact />
      </div>
    </Sheet.Content>
  </Sheet.Root>
{/if}
