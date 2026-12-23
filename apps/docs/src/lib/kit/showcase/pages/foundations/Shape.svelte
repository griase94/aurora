<!-- 04 Shape & depth: the four radius roles as corner rulers, each measured
     from a probe element's computed border-radius with the Tailwind names
     that point at it; concentric nesting through the kit's own
     rounded-nested; the four altitude levels with the forbidden grey. -->
<script lang="ts">
  import Prose from "../../shell/Prose.svelte";
  import { onMount } from "svelte";
  import Chapter from "./Chapter.svelte";
  import Movement from "./Movement.svelte";
  import InkSwitch from "../../shell/InkSwitch.svelte";
  import { t, num, type StringKey } from "../../i18n/strings";
  import { ui } from "../../route.svelte";

  /** The four roles (foundations.css) and the Tailwind aliases that point at each. */
  const ROLES: { cls: string; token: string; aliases: string[]; use: StringKey }[] = [
    { cls: "rounded-inner", token: "--radius-inner", aliases: ["rounded-sm"], use: "shape.use.inner" },
    { cls: "rounded-control", token: "--radius-control", aliases: ["rounded-lg"], use: "shape.use.control" },
    { cls: "rounded-surface", token: "--radius-surface", aliases: ["rounded-xl", "rounded-2xl"], use: "shape.use.surface" },
    { cls: "rounded-stage", token: "--radius-stage", aliases: ["rounded-3xl"], use: "shape.use.stage" },
  ];
  const EXTRA = ["rounded-md"];
  /** Every class measured, role and alias alike, so an alias that drifts from its role shows. */
  const ALL = [...ROLES.flatMap((r) => [r.cls, ...r.aliases]), ...EXTRA];

  let probes: Record<string, HTMLElement | undefined> = $state({});
  let radius = $state<Record<string, number>>({});
  function measure() {
    const out: Record<string, number> = {};
    for (const c of ALL) {
      const el = probes[c];
      if (el) out[c] = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    }
    radius = out;
  }
  onMount(() => requestAnimationFrame(measure));
  $effect(() => {
    void ui.brand;
    requestAnimationFrame(measure);
  });
  /** An alias that no longer equals its role. */
  const drift = (role: string, alias: string) => radius[role] !== undefined && radius[alias] !== undefined && radius[role] !== radius[alias];

  // The corner, drawn at 2× as a real circular arc, from (8, 8 + 2r) to (8 + 2r, 8).
  const corner = (r: number) => {
    const d = Math.min(r * 2, 74);
    return `M 8 88 L 8 ${8 + d} A ${d} ${d} 0 0 1 ${8 + d} 8 L 118 8`;
  };

  let outer = $state(24);
  let pad = $state(12);
  let nestInner: HTMLElement | undefined = $state();
  let innerPx = $state(12);
  $effect(() => {
    void outer;
    void pad;
    requestAnimationFrame(() => {
      if (nestInner) innerPx = parseFloat(getComputedStyle(nestInner).borderTopLeftRadius) || 0;
    });
  });

  let grey = $state(false);
  // The tokens spelled out, so the var guard (atlas-vars) sees each one.
  const LEVELS: { n: 1 | 2 | 3 | 4; use: StringKey; shadow: string; cls: string }[] = [
    { n: 1, use: "shape.elev.1", shadow: "var(--elev-1)", cls: "shadow-(--elev-1)" },
    { n: 2, use: "shape.elev.2", shadow: "var(--elev-2)", cls: "shadow-(--elev-2)" },
    { n: 3, use: "shape.elev.3", shadow: "var(--elev-3)", cls: "shadow-(--elev-3)" },
    { n: 4, use: "shape.elev.4", shadow: "var(--elev-4)", cls: "shadow-(--elev-4)" },
  ];
  const GREY = "0 10px 24px -6px rgb(0 0 0 / 0.25), 0 2px 4px rgb(0 0 0 / 0.2)";
</script>

<Chapter slug="shape" title={t("f.shape")} lede={t("shape.lede")} doctrine={t("shape.doctrine")}>
  <div class="sc-sr" aria-hidden="true">
    {#each ALL as c (c)}<span bind:this={probes[c]} class="block size-10 {c}"></span>{/each}
  </div>

  <Movement id="shape-radius" title={t("shape.radius")} wide>
    {#snippet prose()}
      <p>{t("shape.radius.note")}</p>
      <p class="text-body text-ink-500">{t("shape.drawn")}</p>
    {/snippet}
    <div class="grid grid-cols-1 gap-3 @md:grid-cols-2 @4xl:grid-cols-4" data-radius-rulers>
      {#each ROLES as r (r.cls)}
        {@const v = radius[r.cls] ?? 0}
        <!-- One column on a phone: the ruler sits beside its caption, so four
             cards do not take four screens (the ruler filled 55 % of a tall card at 390). -->
        <figure class="m-0 flex flex-col gap-3 rounded-2xl border border-(--sc-chrome-edge) bg-card p-4 @max-md:flex-row @max-md:items-start @max-md:gap-4" data-radius-role={r.token} data-radius-px={v}>
          <svg viewBox="0 0 120 90" class="h-auto w-full max-w-[12rem] @max-md:w-24 @max-md:shrink-0" aria-hidden="true">
            <path d={corner(v)} fill="none" stroke="var(--ink-900)" stroke-width="2" />
            <line x1="8" y1={8 + v * 2} x2="2" y2={8 + v * 2} stroke="var(--sc-measure)" stroke-width="1" />
            <line x1={8 + v * 2} y1="8" x2={8 + v * 2} y2="2" stroke="var(--sc-measure)" stroke-width="1" />
            <path d="M 8 {8 + v * 2} L {8 + v * 2} {8 + v * 2} L {8 + v * 2} 8" fill="none" stroke="var(--sc-measure)" stroke-width="1" stroke-dasharray="2 2" />
          </svg>
          <figcaption class="flex min-w-0 flex-col gap-1">
            <span class="sc-num text-title-s font-semibold text-ink-900">{num(v, 0)}&nbsp;px</span>
            <code class="sc-mono text-meta whitespace-nowrap text-ink-900">{r.cls}</code>
            <span class="text-meta text-ink-700">{t(r.use)}</span>
            <span class="flex flex-wrap gap-x-2 gap-y-0.5 text-meta text-ink-500">
              <span>{t("shape.aliases")}</span>
              {#each r.aliases as a (a)}<code class="sc-mono whitespace-nowrap {drift(r.cls, a) ? 'text-(--sc-fail)' : ''}" data-alias={a} data-alias-px={radius[a]}>{a}{drift(r.cls, a) ? ` · ${num(radius[a] ?? 0, 0)} px` : ""}</code>{/each}
            </span>
          </figcaption>
        </figure>
      {/each}
      <p class="col-span-full flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-2xl bg-(--sc-chrome-sunk) px-4 py-3 text-body text-ink-700" data-radius-nested-only>
        <code class="sc-mono whitespace-nowrap text-ink-900">rounded-md · {num(radius["rounded-md"] ?? 8, 0)}&nbsp;px</code>
        <span><Prose text={t("shape.md")} /></span>
      </p>
    </div>
  </Movement>

  <Movement id="shape-nesting" title={t("shape.nesting")} wide>
    {#snippet prose()}<p><Prose text={t("shape.nesting.lede")} /></p>{/snippet}
    <div class="grid grid-cols-1 gap-5 rounded-2xl border border-(--sc-chrome-edge) bg-card p-5 @2xl:grid-cols-[minmax(0,1fr)_16rem] @2xl:p-6">
      <div class="sc-ground-wash grid min-h-64 place-items-center rounded-xl p-6">
        <div class="w-full max-w-xs bg-card shadow-(--elev-2)" style:border-radius="{outer}px" style:padding="{pad}px" style:--nest-outer="{outer}px" style:--nest-pad="{pad}px" data-nest-outer>
          <div bind:this={nestInner} class="grid h-32 place-items-center rounded-nested bg-secondary text-body text-ink-700 dark:ring-1 dark:ring-(--sc-chrome-edge) dark:ring-inset" data-nest-inner>
            <span class="sc-num sc-mono">{num(innerPx, 0)} px</span>
          </div>
        </div>
      </div>
      <div class="flex flex-col gap-4" data-chrome>
        <label class="flex flex-col gap-1.5">
          <span class="flex justify-between text-body"><span class="font-medium text-ink-900">{t("shape.nesting.outer")}</span><span class="sc-num sc-mono text-ink-500">{outer}&nbsp;px</span></span>
          <input type="range" min="8" max="40" bind:value={outer} class="h-6 w-full accent-ink-900" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="flex justify-between text-body"><span class="font-medium text-ink-900">{t("shape.nesting.pad")}</span><span class="sc-num sc-mono text-ink-500">{pad}&nbsp;px</span></span>
          <input type="range" min="0" max="32" bind:value={pad} class="h-6 w-full accent-ink-900" />
        </label>
        <code class="sc-num sc-mono block rounded-lg bg-(--sc-chrome-sunk) px-3 py-2 text-body text-ink-900" data-nest-sum>{pad > outer ? "--au-radius-control" : `max(4, ${outer} − ${pad})`} = {num(innerPx, 0)} px</code>
        <!-- Each separator leads its token, so a wrap never leaves a dot at a line's end. -->
        <p class="text-meta text-ink-500"><code class="sc-mono whitespace-nowrap">rounded-nested</code> <span class="whitespace-nowrap">· <code class="sc-mono">--nest-outer</code></span> <span class="whitespace-nowrap">· <code class="sc-mono">--nest-pad</code></span></p>
      </div>
    </div>
  </Movement>

  <Movement id="shape-altitude" title={t("shape.altitude")} wide>
    {#snippet prose()}
      <p>{t("shape.altitude.lede")}</p>
      <p class="text-body text-ink-500">{t("shape.altitude.night")}</p>
    {/snippet}
    <div class="flex flex-col gap-4">
      <div data-chrome><InkSwitch bind:checked={grey} label={t("shape.forbidden")} /></div>
      <!-- On the violet ground the lede names, so the shadows' plum reads (white on white). -->
      <div class="sc-ground-wash grid grid-cols-1 gap-6 rounded-2xl p-6 ring-1 ring-(--sc-chrome-edge) @md:grid-cols-2 @4xl:grid-cols-4" data-altitude>
        {#each LEVELS as l (l.n)}
          <figure class="m-0 flex flex-col items-center gap-3">
            <div
              class="flex h-28 w-full flex-col items-center justify-center gap-0.5 rounded-2xl bg-card text-ink-900"
              data-specimen="altitude"
              data-elev={l.n}
              style:box-shadow={grey ? GREY : l.shadow}
            >
              <span class="text-body font-semibold" lang="de">Saldo</span>
              <span class="sc-num text-meta text-ink-500">{t("shape.level", { n: l.n })}</span>
            </div>
            <figcaption class="flex flex-col items-center gap-0.5 text-center">
              <code class="sc-mono text-meta whitespace-nowrap {grey ? 'text-(--sc-fail)' : 'text-ink-900'}">{grey ? t("shape.wrong") : l.cls}</code>
              <span class="text-meta text-ink-700">{t(l.use)}</span>
            </figcaption>
          </figure>
        {/each}
      </div>
    </div>
  </Movement>
</Chapter>
