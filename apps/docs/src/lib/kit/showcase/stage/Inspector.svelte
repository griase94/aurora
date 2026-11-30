<!-- The token inspector (key I). Hover, keyboard focus, or tap-to-pin any part
     of a live specimen. A card resolves it to size, padding, radius, type,
     and the fill / text / edge / shadow token names, plus measured contrast.
     While it is on, a click pins instead of pressing. -->
<script lang="ts">
  import { read, type Reading, type TokenRead } from "./inspect";
  import { t, num } from "../i18n/strings";
  import Pin from "@lucide/svelte/icons/pin";

  let { root, on }: { root: HTMLElement | undefined; on: boolean } = $props();

  let target = $state<Element | null>(null);
  let pinned = $state(false);
  let reading = $state<Reading | null>(null);
  let rect = $state<DOMRect | null>(null);
  let card: HTMLDivElement | undefined = $state();
  let pos = $state({ x: 0, y: 0 });

  function specimenTarget(e: EventTarget | null): Element | null {
    if (!(e instanceof Element) || !root || !root.contains(e)) return null;
    const spec = e.closest("[data-specimen]");
    if (!spec || spec.closest("[inert]")) return null;
    return e === spec ? null : e;
  }
  function show(el: Element) {
    target = el;
    reading = read(el);
    rect = el.getBoundingClientRect();
    requestAnimationFrame(place);
  }
  /** On a phone the card docks to the bottom edge, a sheet the target stays above. */
  let docked = $state(false);
  function place() {
    if (!rect || !card) return;
    const cw = card.offsetWidth,
      ch = card.offsetHeight;
    const vw = window.innerWidth,
      vh = window.innerHeight;
    const TOP = 64;
    // Inside the stage first, beside the element: pinned beside it in the
    // page, the card lay over the Props panel and blocked its controls.
    const stage = (target?.closest("[data-specimen]") ?? root)?.getBoundingClientRect();
    if (stage) {
      const y = Math.max(TOP, Math.max(stage.top + 8, Math.min(Math.min(vh, stage.bottom) - ch - 8, rect.top)));
      const fitsY = y + ch <= Math.min(vh, stage.bottom) - 8 || ch > stage.height - 16;
      for (const sx of [rect.right + 14, rect.left - cw - 14])
        if (sx >= stage.left + 8 && sx + cw <= stage.right - 8 && fitsY) {
          docked = false;
          pos = { x: sx, y };
          return;
        }
    }
    // Beside the element where there is room.
    let x = rect.right + 14;
    if (x + cw > vw - 8) x = rect.left - cw - 14;
    if (x >= 8) {
      docked = false;
      pos = { x, y: Math.max(TOP, Math.min(vh - ch - 8, rect.top)) };
      return;
    }
    // Below or above it; never clamped back over it (it covered the very
    // button it read at 390).
    x = Math.min(vw - cw - 8, Math.max(8, rect.left));
    if (rect.bottom + 14 + ch <= vh - 8) {
      docked = false;
      pos = { x, y: rect.bottom + 14 };
      return;
    }
    if (rect.top - 14 - ch >= TOP) {
      docked = false;
      pos = { x, y: rect.top - 14 - ch };
      return;
    }
    // Neither fits: dock to the bottom and lift the target above the card.
    docked = true;
    pos = { x: 8, y: vh - ch - 8 };
    const over = rect.bottom - (vh - ch - 16);
    if (over > 0 && target instanceof HTMLElement) window.scrollBy({ top: over, behavior: "instant" });
  }
  function onMove(e: PointerEvent) {
    if (!on || pinned || e.pointerType === "touch") return;
    const el = specimenTarget(e.target);
    if (el && el !== target) show(el);
  }
  function onFocus(e: FocusEvent) {
    if (!on || pinned) return;
    const el = specimenTarget(e.target);
    if (el) show(el);
  }
  function onClick(e: MouseEvent) {
    if (!on) return;
    const el = specimenTarget(e.target);
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    if (pinned && el === target) {
      pinned = false;
    } else {
      pinned = true;
      show(el);
    }
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape" && pinned) {
      pinned = false;
      target = null;
      reading = null;
    }
  }
  function refresh() {
    if (target && target.isConnected) {
      rect = target.getBoundingClientRect();
      requestAnimationFrame(place);
    }
  }

  $effect(() => {
    if (!on) {
      target = null;
      reading = null;
      pinned = false;
    }
  });

  $effect(() => {
    const r = root;
    if (!r) return;
    r.addEventListener("pointermove", onMove);
    r.addEventListener("focusin", onFocus);
    r.addEventListener("click", onClick, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", refresh, { passive: true });
    window.addEventListener("resize", refresh);
    return () => {
      r.removeEventListener("pointermove", onMove);
      r.removeEventListener("focusin", onFocus);
      r.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", refresh);
      window.removeEventListener("resize", refresh);
    };
  });

  const fromLabel = (r: TokenRead) => (r.from === "derived" ? t("insp.derived") : r.from === "none" ? t("insp.none") : "");
</script>

<!-- A pin announces what was pinned, once; the card itself is not a live
     region (it re-read the whole table on every pin). -->
<span class="sc-sr" role="status" aria-live="polite">{on && pinned && reading ? `${t("insp.pinned")}: ${reading.label}` : ""}</span>
{#if on && reading && rect}
  <div
    aria-hidden="true"
    class="pointer-events-none fixed z-(--sc-z-inspector) rounded-[3px] outline-2 outline-(color:--sc-measure) outline-offset-1"
    data-own-outline
    style:left="{rect.left}px"
    style:top="{rect.top}px"
    style:width="{rect.width}px"
    style:height="{rect.height}px"
    style:background="var(--sc-measure-tint)"
  ></div>
  <div
    bind:this={card}
    data-chrome
    data-inspector-card
    data-docked={docked ? "" : undefined}
    class="fixed z-(--sc-z-inspector) {docked ? 'w-[calc(100vw-1rem)]' : 'w-[17.5rem]'} rounded-xl border border-(--sc-chrome-edge) bg-popover p-3 text-meta text-ink-700 shadow-(--elev-2-drop)"
    style:left="{pos.x}px"
    style:top="{pos.y}px"
  >
    <div class="mb-2 flex items-center gap-2">
      <span class="sc-mono truncate text-meta font-semibold text-ink-900">{reading.label}</span>
      {#if pinned}<span class="ml-auto inline-flex items-center gap-1 text-micro text-ink-500"><Pin class="size-3" />{t("insp.pinned")}</span>{/if}
    </div>
    <dl class="grid grid-cols-[4.6rem_1fr] gap-x-2 gap-y-1.5">
      <dt class="text-ink-500">{t("insp.size")}</dt>
      <dd class="sc-num text-ink-900">{reading.size} px</dd>
      <dt class="text-ink-500">{t("insp.padding")}</dt>
      <dd class="sc-num text-ink-900">{reading.padding} px</dd>
      <dt class="text-ink-500">{t("insp.radius")}</dt>
      <dd class="sc-num text-ink-900">
        {reading.radius.token ? `${reading.radius.value} ` : reading.radius.value}{#if reading.radius.token}<span class="sc-mono ml-1 text-(--sc-measure)">{reading.radius.token}</span>{/if}
      </dd>
      <dt class="text-ink-500">{t("insp.type")}</dt>
      <dd class="sc-num text-ink-900">{reading.type}</dd>
      {#each [["insp.fill", reading.fill], ["insp.text", reading.text], ["insp.edge", reading.edge], ["insp.shadow", reading.shadow]] as [k, r] (k)}
        {@const tr = r as TokenRead}
        <dt class="text-ink-500">{t(k as "insp.fill")}</dt>
        <dd class="flex min-w-0 flex-col gap-0.5" data-insp-row={k}>
          {#if tr.tokens.length}
            {#each tr.tokens as tok (tok)}
              <span class="sc-mono flex items-center gap-1.5 truncate text-meta text-ink-900">
                {#if tr.swatch}<span data-specimen="swatch" class="size-3 shrink-0 rounded-[3px] border border-ink-300" style:background={tr.swatch}></span>{/if}{tok}
              </span>
            {/each}
          {:else}
            <span class="flex items-center gap-1.5 text-ink-500">
              {#if tr.swatch}<span data-specimen="swatch" class="size-3 shrink-0 rounded-[3px] border border-ink-300" style:background={tr.swatch}></span>{/if}
              {#if tr.value}<span class="sc-mono truncate text-meta">{tr.value}</span>{/if}
              {#if fromLabel(tr)}<span class="text-micro">{fromLabel(tr)}</span>{/if}
            </span>
          {/if}
        </dd>
      {/each}
      {#if reading.contrast}
        <dt class="text-ink-500">{t("insp.contrast")}</dt>
        <dd class="text-ink-900">
          <span
            class="sc-num font-semibold {reading.contrast.ratio >= 4.5 ? 'text-(--sc-pass)' : reading.contrast.ratio >= 3 ? 'text-(--sc-warn)' : 'text-(--sc-fail)'}"
            >{num(reading.contrast.ratio)}:1</span
          >
          {#if reading.contrast.min}<span class="block text-micro text-ink-500">{t("insp.contrast.min")}</span>{/if}
        </dd>
      {/if}
    </dl>
  </div>
{/if}
