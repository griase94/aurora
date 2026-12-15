<!-- 06 Density: the core density axis. The two maps read live from the
     token layer (the generated density scopes of the token CSS), the
     pointer-keyed floors read from the same stylesheet rules, and the same
     ledger under both maps. Every component page's Display menu carries
     the same switch. -->
<script lang="ts">
  import { onMount } from "svelte";
  import Chapter from "./Chapter.svelte";
  import Movement from "./Movement.svelte";
  import { t, L, num, type StringKey } from "../../i18n/strings";
  import { ui } from "../../route.svelte";
  import { Money, type MoneyKind } from "../../../../../../../../packages/svelte/src/lib/components/ui/money/index.js";
  import { TYPE_ROLES, round1 } from "../../instruments/type-roles";
  import type { Loc } from "../../contract";

  type Row = { role: Loc; token: string; lh?: string; utility?: string };
  const TYPE: Row[] = TYPE_ROLES.filter((r) => !["--text-display", "--text-figure-xl"].includes(r.token)).map((r) => ({
    role: r.role,
    token: r.token,
    lh: `${r.token}--line-height`,
    utility: r.utility,
  }));
  const SPACE: Row[] = [
    { role: { en: "Row padding", de: "Zeilenabstand innen" }, token: "--au-row-pad-y" },
    { role: { en: "Card padding", de: "Kartenabstand innen" }, token: "--au-card-pad" },
    { role: { en: "Section gap", de: "Abschnittsabstand" }, token: "--au-section-gap" },
    { role: { en: "Row floor", de: "Zeilen-Untergrenze" }, token: "--au-row-floor" },
    { role: { en: "Table row", de: "Tabellenzeile" }, token: "--au-row-h" },
    { role: { en: "Option row", de: "Optionszeile" }, token: "--au-option-h" },
    { role: { en: "Row control", de: "Zeilen-Bedienung" }, token: "--au-control-h-row" },
    { role: { en: "Small control", de: "Kleines Bedienelement" }, token: "--au-control-h-sm" },
    { role: { en: "Primary action", de: "Haupthandlung" }, token: "--au-control-h-md" },
  ];

  let probeC: HTMLDivElement | undefined = $state();
  let probeK: HTMLDivElement | undefined = $state();
  type Read = { c: number | null; k: number | null; cl: number | null; kl: number | null };
  let read = $state<Record<string, Read>>({});

  /** A token in px under `el`; a unitless line height is a factor of `size`. */
  function px(el: HTMLElement, token: string, size?: number | null): number | null {
    const v = getComputedStyle(el).getPropertyValue(token).trim();
    if (!v) return null;
    if (v.endsWith("rem")) return parseFloat(v) * parseFloat(getComputedStyle(document.documentElement).fontSize);
    if (v.endsWith("px")) return parseFloat(v);
    if (size && /^[\d.]+$/.test(v)) return parseFloat(v) * size;
    return null;
  }
  const fmt = (n: number | null) => (n === null ? "" : num(round1(n), Number.isInteger(round1(n)) ? 0 : 1));
  /**
   * A role's line height under `el`, in px, as the browser computes it: from
   * the token when the map sets one, else from the role's utility (the theme
   * inlines most --line-height sub-tokens, so they are not variables).
   */
  function lineHeight(el: HTMLElement, r: Row): number | null {
    const s = document.createElement("span");
    s.className = r.utility ?? "";
    s.style.fontSize = `var(${r.token})`;
    if (r.lh && getComputedStyle(el).getPropertyValue(r.lh).trim()) s.style.lineHeight = `var(${r.lh})`;
    el.append(s);
    const v = parseFloat(getComputedStyle(s).lineHeight);
    s.remove();
    return Number.isFinite(v) ? v : null;
  }
  function measure() {
    if (!probeC || !probeK) return;
    const out: Record<string, Read> = {};
    for (const r of [...TYPE, ...SPACE]) {
      const c = px(probeC, r.token);
      const k = px(probeK, r.token);
      out[r.token] = { c, k, cl: r.lh ? lineHeight(probeC, r) : null, kl: r.lh ? lineHeight(probeK, r) : null };
    }
    read = out;
  }
  const cell = (v: number | null, lh: number | null) => fmt(v) + (lh ? ` / ${fmt(lh)}` : "");
  /** Shrinks when the size or the line height drops under compact; else it holds. */
  const shrinks = (tok: string) => {
    const v = read[tok];
    if (!v || v.c === null || v.k === null) return false;
    return v.k < v.c - 0.05 || (v.cl !== null && v.kl !== null && v.kl < v.cl - 0.05);
  };

  // The floors per pointer, read from the stylesheet's own rules (the token CSS),
  // so the bars below cannot drift from the maps above.
  const FLOOR_TOKENS: { token: string; key: StringKey }[] = [
    { token: "--au-row-floor", key: "density.row" },
    { token: "--au-control-h-row", key: "density.control" },
    { token: "--au-control-h-md", key: "density.cta" },
  ];
  type Floors = Record<"fine" | "coarse", Record<string, [number, number]>>;
  let floors = $state<Floors | null>(null);
  function readFloors() {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const toPx = (v: string) => (v.endsWith("rem") ? parseFloat(v) * rem : v.endsWith("px") ? parseFloat(v) : NaN);
    // [comfortable, compact] per pointer; coarse rules override fine ones.
    const acc: Record<"fine" | "coarse", Record<string, [number, number]>> = { fine: {}, coarse: {} };
    const visit = (rules: CSSRuleList, coarse: boolean) => {
      for (const rule of Array.from(rules)) {
        if (rule instanceof CSSMediaRule) {
          visit(rule.cssRules, coarse || /pointer:\s*coarse/.test(rule.conditionText));
          continue;
        }
        // The token rules sit inside `@layer aurora.tokens { … }`.
        if (rule instanceof CSSLayerBlockRule || rule instanceof CSSSupportsRule) {
          visit(rule.cssRules, coarse);
          continue;
        }
        if (!(rule instanceof CSSStyleRule)) continue;
        const sel = rule.selectorText;
        // A density block names its own value; the default block names only
        // the brand scope (outside every density scope).
        const compact = /data-aurora-density="compact"/.test(sel);
        const comfy =
          /data-aurora-density="comfortable"/.test(sel) ||
          (/data-aurora-brand/.test(sel) && !/data-aurora-density="/.test(sel));
        if (!comfy && !compact) continue;
        for (const f of FLOOR_TOKENS) {
          const v = rule.style.getPropertyValue(f.token).trim();
          if (!v) continue;
          for (const ptr of coarse ? (["coarse"] as const) : (["fine", "coarse"] as const)) {
            const slot = (acc[ptr][f.token] ??= [NaN, NaN]);
            slot[compact ? 1 : 0] = toPx(v);
          }
        }
      }
    };
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        visit(sheet.cssRules, false);
      } catch {
        // A cross-origin sheet cannot be read; Atlas has none.
      }
    }
    // A token compact does not move (the primary action) holds its value.
    for (const ptr of ["fine", "coarse"] as const)
      for (const slot of Object.values(acc[ptr])) if (!Number.isFinite(slot[1])) slot[1] = slot[0];
    floors = acc;
  }
  onMount(() => {
    requestAnimationFrame(() => {
      measure();
      readFloors();
    });
  });
  $effect(() => {
    void ui.coarse;
    requestAnimationFrame(measure);
  });

  const LEDGER: [string, string, number, MoneyKind][] = [
    ["Bahnticket Workshop", "14.09.2026 · Anna Huber", 8450, "ausgabe"],
    ["Mitgliedsbeitrag 2026", "12.09.2026 · Bernd Kaltenbrunner", 6900, "einnahme"],
    ["Spende Sommerfest", "10.09.2026 · Julia Wirth", 25000, "spende"],
    ["Druckerpapier", "09.09.2026 · Anna Huber", 2380, "ausgabe"],
    ["Mitgliedsbeitrag 2026", "08.09.2026 · Lena Maier", 6900, "einnahme"],
    ["Raummiete September", "05.09.2026 · Stadtteilhaus", 12000, "ausgabe"],
    ["Kuchenverkauf", "03.09.2026 · Kasse", 14250, "einnahme"],
    ["Porto Einladungen", "02.09.2026 · Julia Wirth", 1560, "ausgabe"],
  ];
  let panels: Record<"comfortable" | "compact", HTMLDivElement | undefined> = $state({ comfortable: undefined, compact: undefined });
  let fits = $state<Record<string, number>>({});
  /** Where each window's fade starts (px from its top): under the last whole row, so a row it counts is never faded. */
  let fadeAt = $state<Record<string, number>>({});
  function countRows() {
    for (const k of ["comfortable", "compact"] as const) {
      const p = panels[k];
      if (!p) continue;
      const box = p.getBoundingClientRect();
      const whole = [...p.querySelectorAll("[data-ledger-row]")].filter((r) => r.getBoundingClientRect().bottom <= box.bottom + 0.5);
      fits[k] = whole.length;
      const last = whole[whole.length - 1];
      fadeAt[k] = last ? last.getBoundingClientRect().bottom - box.top : 0;
    }
    const m = mapsBox;
    scrolls = !!m && m.scrollWidth > m.clientWidth + 1;
  }
  let mapsBox: HTMLDivElement | undefined = $state();
  /** The maps table takes keyboard focus only when it really scrolls (200 % text). */
  let scrolls = $state(false);
  onMount(() => {
    const ro = new ResizeObserver(countRows);
    for (const p of Object.values(panels)) if (p) ro.observe(p);
    if (mapsBox) ro.observe(mapsBox);
    requestAnimationFrame(countRows);
    return () => ro.disconnect();
  });
</script>

<Chapter slug="density" title={t("f.density")} lede={t("density.lede")} doctrine={t("density.doctrine")}>
  <div class="sc-sr" aria-hidden="true">
    <div bind:this={probeC} data-aurora-density="comfortable"></div>
    <div bind:this={probeK} data-aurora-density="compact"></div>
  </div>

  <Movement id="density-maps" title={t("density.maps")} wide>
    {#snippet prose()}
      <p>{t("density.maps.note")}</p>
      <p class="text-body text-ink-500">{t("density.stage")} <a href="#/c/button" class="font-medium text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900">{t("density.stage.link")}</a></p>
    {/snippet}
    <!-- Three columns that fit a phone: the token sits under its role, and the
         verdict under the compact value. A sideways scroller would still take
         keyboard focus (WCAG 2.1.1); it is only the fallback for 200 % text. -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div bind:this={mapsBox} class="sc-scroll-x relative max-w-[46rem] rounded-2xl border border-(--sc-chrome-edge) bg-card" tabindex={scrolls ? 0 : undefined} role="region" aria-label={t("density.maps.table")} data-density-maps>
      <table class="w-full border-collapse text-left text-body">
        <thead>
          <tr class="border-b border-(--sc-chrome-edge) text-meta text-ink-500">
            <th class="px-4 py-2.5 font-semibold">{t("density.col.role")}</th>
            <th class="px-4 py-2.5 text-right font-semibold">{t("stage.density.comfortable")}<span class="font-normal whitespace-nowrap">&nbsp;·&nbsp;px</span></th>
            <th class="px-4 py-2.5 text-right font-semibold">{t("stage.density.compact")}<span class="font-normal whitespace-nowrap">&nbsp;·&nbsp;px</span></th>
          </tr>
        </thead>
        <tbody>
          {#each [TYPE, SPACE] as group, gi (gi)}
            {#each group as r (r.token)}
              {@const v = read[r.token]}
              <tr class="border-b border-(--sc-chrome-edge) align-top last:border-b-0 {gi === 1 && r === SPACE[0] ? 'border-t-2' : ''}" data-density-row={r.token} data-shrinks={shrinks(r.token) ? "1" : "0"}>
                <td class="px-4 py-2">
                  <span class="block font-medium text-ink-900">{L(r.role)}</span>
                  <code class="sc-mono block text-meta whitespace-nowrap text-ink-500">{r.token}</code>
                </td>
                <td class="sc-num px-4 py-2 text-right whitespace-nowrap text-ink-900">{v ? cell(v.c, v.cl) : ""}</td>
                <td class="px-4 py-2 text-right">
                  <span class="sc-num block font-semibold whitespace-nowrap text-ink-900">{v ? cell(v.k, v.kl) : ""}</span>
                  <span class="block text-meta {shrinks(r.token) ? 'text-ink-900' : 'text-ink-500'}">{v ? (shrinks(r.token) ? t("density.shrinks") : t("density.holds")) : ""}</span>
                </td>
              </tr>
            {/each}
          {/each}
        </tbody>
      </table>
    </div>
  </Movement>

  <Movement id="density-floors" title={t("density.floors")} wide>
    {#snippet prose()}<p>{t("density.floors.note")}</p>{/snippet}
    <div class="grid grid-cols-1 gap-3 @xl:grid-cols-2" data-density-floors>
      {#each ["fine", "coarse"] as ptr (ptr)}
        {@const here = (ptr === "coarse") === ui.coarse}
        <figure class="m-0 flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-5 {here ? 'border-ink-700' : 'border-(--sc-chrome-edge)'}" data-pointer={ptr} data-here={here ? "" : undefined}>
          <figcaption class="flex flex-wrap items-center gap-2 text-body font-semibold text-ink-900">
            {ptr === "fine" ? t("density.fine") : t("density.coarse")}
            {#if here}<span class="rounded-full bg-ink-900 px-2 py-0.5 text-meta font-semibold text-background">{t("density.here")}</span>{/if}
          </figcaption>
          {#each FLOOR_TOKENS as f (f.token)}
            {@const v = floors?.[ptr as "fine" | "coarse"][f.token] ?? [NaN, NaN]}
            <div class="flex min-w-0 items-end gap-3">
              <span class="w-28 shrink-0 text-body leading-4 text-ink-700">{t(f.key)}</span>
              {#each v as h, i (i)}
                <span class="flex flex-col items-center gap-1">
                  <span class="block w-10 rounded-inner {i === 0 ? 'bg-ink-300/60' : 'bg-ink-900/80'}" style:height="{Number.isFinite(h) ? h : 0}px"></span>
                  <span class="sc-num text-meta text-ink-500" data-floor-px={Number.isFinite(h) ? h : "NaN"}>{Number.isFinite(h) ? t("unit.px", { n: num(h, 0) }) : "–"}</span>
                </span>
              {/each}
            </div>
          {/each}
          <p class="flex flex-wrap gap-3 text-meta text-ink-500"><span class="flex items-center gap-1"><span class="size-2.5 rounded-inner bg-ink-300/60"></span>{t("stage.density.comfortable")}</span><span class="flex items-center gap-1"><span class="size-2.5 rounded-inner bg-ink-900/80"></span>{t("stage.density.compact")}</span></p>
        </figure>
      {/each}
    </div>
  </Movement>

  <Movement id="density-scene" title={t("density.scene")} wide>
    {#snippet prose()}<p>{t("density.scene.note")}</p>{/snippet}
    <div class="grid grid-cols-1 gap-3 @xl:grid-cols-2">
      {#each ["comfortable", "compact"] as d (d)}
        <figure class="m-0 flex min-w-0 flex-col gap-2" data-aurora-density={d}>
          <figcaption class="order-first flex items-baseline justify-between gap-3 text-body">
            <span class="font-semibold text-ink-900">{d === "compact" ? t("stage.density.compact") : t("stage.density.comfortable")}</span>
            <span class="sc-num text-ink-500" data-rows-fit={fits[d] ?? 0}>{t("density.rows", { n: fits[d] ?? 0 })}</span>
          </figcaption>
          <div class="rounded-2xl bg-card p-(--au-card-pad) shadow-(--elev-1)" lang="de">
            <p class="text-(length:--text-title) leading-tight font-semibold tracking-[-0.015em] text-ink-900">Kasse</p>
            <p class="mb-2 text-(length:--text-meta) leading-(--text-meta--line-height) text-ink-500">September 2026</p>
            <!-- A fixed window over the ledger: the cut row fades out instead of
                 being sliced through its text; every row it counts stays whole.
                 Clipped only top to bottom, with 4 px of room each side that
                 the fade mask covers: overflow-hidden shaved the € glyph's
                 overhang at the right edge (polish). -->
            <div bind:this={panels[d as "comfortable" | "compact"]} class="-mx-1 h-60 overflow-y-clip px-1" style:mask-image={fadeAt[d] ? `linear-gradient(to bottom, #000 ${fadeAt[d]}px, transparent ${fadeAt[d] + 44}px)` : undefined} data-ledger>
              {#each LEDGER as [title, meta, cents, kind], i (i)}
                <div class="flex min-h-(--au-row-floor) items-center gap-3 border-b border-(--sc-chrome-edge) py-(--au-row-pad-y) last:border-b-0" data-ledger-row>
                  <span class="flex min-w-0 flex-1 flex-col">
                    <span class="truncate text-(length:--text-body) leading-(--text-body--line-height) font-medium text-ink-900">{title}</span>
                    <span class="text-(length:--text-meta) leading-(--text-meta--line-height) text-pretty text-ink-500">{meta}</span>
                  </span>
                  <Money valueInCents={cents} {kind} forceSign="always" class="text-(length:--text-body) leading-(--text-body--line-height) font-semibold" />
                </div>
              {/each}
            </div>
          </div>
        </figure>
      {/each}
    </div>
  </Movement>
</Chapter>
