<!-- The tokens a component names, as Day / Night swatches resolved live.
     One glyph per kind of token: a colour or paint fills its
     half; a near-white colour sits inset on a mid tone so it never reads as
     an empty box (a checkerboard read as an error); a shadow shows on a mini card; a length or percentage as a
     ruler bar. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { tokenValue, tokenColor, hex } from "../instruments/measure";
  import { t } from "../i18n/strings";
  import { LINES } from "../detail";
  import { tokensIn } from "./inspect";

  /** `root`: the live specimen, read when the Handbook lists no tokens. */
  let { names, root = null }: { names: string[]; root?: (() => Element | null) | null } = $props();
  let derived = $state(false);
  /** The specimen was read and paints with no token (else: it was not readable, a frame). */
  let readNone = $state(false);
  type Kind = "colour" | "paint" | "shadow" | "length" | "other";
  type Half = { css: string; light?: boolean; size?: number };
  type Row = { name: string; kind: Kind; day: string; night: string; dayHalf: Half; nightHalf: Half; line?: number };
  let rows = $state<Row[]>([]);

  const isColour = (v: string) => /^(#|rgb|hsl|oklch|oklab|lab\(|lch\(|color\(|color-mix)/i.test(v);
  const isImage = (v: string) => /gradient\(/.test(v);
  /** A shadow by name, or by value: an offset pair (`0 6px 18px`) or `inset` (--c-press has neither word in its name). */
  const isShadow = (name: string, v: string) =>
    (/(shadow|elev|lift|lip|press)/.test(name) || /(?:^|,|\s)(?:inset\s+)?-?\d+(?:\.\d+)?(?:px)?\s+-?\d+(?:\.\d+)?px\s+\d/.test(v)) &&
    /-?\d+(\.\d+)?px/.test(v) &&
    !/^-?\d+(\.\d+)?(px|rem)$/.test(v);
  const isLength = (v: string) => /^-?\d+(\.\d+)?(px|rem|em|%)$/.test(v);
  function kindOf(name: string, v: string): Kind {
    if (isColour(v)) return "colour";
    if (isImage(v)) return "paint";
    if (isShadow(name, v)) return "shadow";
    if (isLength(v)) return "length";
    return "other";
  }
  /** px for a length, from 4 to 44 so the ruler always reads. */
  function ruler(v: string): number {
    const n = parseFloat(v);
    const px = v.endsWith("rem") || v.endsWith("em") ? n * 16 : v.endsWith("%") ? (n / 100) * 44 : n;
    return Math.max(4, Math.min(44, px));
  }
  function half(name: string, kind: Kind, v: string, th: "day" | "night"): Half {
    if (kind === "colour") {
      const c = tokenColor(name, th);
      const light = !!c && 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b > 238;
      return { css: v, light };
    }
    if (kind === "paint" || kind === "shadow") return { css: v };
    if (kind === "length") return { css: v, size: ruler(v) };
    return { css: "" };
  }
  onMount(() => {
    let list = names;
    if (!list.length && root) {
      const el = root();
      list = el ? tokensIn(el) : [];
      derived = list.length > 0;
      readNone = !!el && !derived;
    }
    rows = list.map((name) => {
      const d = tokenValue(name, "day");
      const n = tokenValue(name, "night");
      const kind = kindOf(name, d);
      const show = (v: string, th: "day" | "night") => (isColour(v) ? hex(tokenColor(name, th)!) : v);
      return {
        name,
        kind,
        day: show(d, "day"),
        night: show(n, "night"),
        dayHalf: half(name, kind, d, "day"),
        nightHalf: half(name, kind, n, "night"),
        line: LINES[name]?.day,
      };
    });
  });
</script>

{#snippet glyph(r: Row, h: Half, th: "day" | "night")}
  <span
    data-theme="aurora"
    data-kit-theme={th}
    class="{th === 'night' ? 'dark' : ''} relative grid h-full w-1/2 place-items-center {r.kind === 'shadow' ? 'bg-secondary' : r.kind === 'length' || r.kind === 'other' ? 'bg-card' : ''} {h.light ? 'bg-ink-300' : ''}"
  >
    {#if r.kind === "colour" || r.kind === "paint"}
      <span class="absolute {h.light ? 'inset-1 rounded-[3px] ring-1 ring-(--sc-chrome-edge)' : 'inset-0'}" style:background={h.css}></span>
    {:else if r.kind === "shadow"}
      <!-- A raised card on its ground, drawn at full size and scaled down, so
           the shadow keeps its proportions instead of swallowing a 14 px chip. -->
      <span class="block h-7 w-10 shrink-0 scale-[0.42] rounded-inner bg-card" style:box-shadow={h.css}></span>
    {:else if r.kind === "length"}
      <span class="h-1 rounded-full bg-ink-700" style:width="{h.size}px"></span>
    {:else}
      <span class="sc-mono text-micro leading-none text-ink-500">=</span>
    {/if}
  </span>
{/snippet}

{#if names.length === 0 && rows.length === 0}
  <p class="text-body text-ink-500" data-tokens-none>{t(readNone ? "cp.tokens.none" : "cp.tokens.unlisted")}</p>
{:else}
  {#if derived}<p class="mb-3 text-meta text-ink-500" data-tokens-derived>{t("cp.tokens.derived")}</p>{/if}
  <ul class="flex flex-col gap-2.5" data-token-list>
    {#each rows as r (r.name)}
      <li class="flex items-start gap-2.5">
        <span class="flex h-7 w-12 shrink-0 gap-px overflow-hidden rounded-inner border border-(--sc-chrome-edge) bg-(--sc-chrome-edge)" aria-hidden="true" data-specimen="swatch" data-token-kind={r.kind}>
          {@render glyph(r, r.dayHalf, "day")}
          {@render glyph(r, r.nightHalf, "night")}
        </span>
        <span class="flex min-w-0 flex-col">
          <span class="sc-mono text-meta [overflow-wrap:anywhere] text-ink-900">{r.name}</span>
          <!-- The value whole, both themes when they differ; it wraps, and the
               source line never parts (cut at 24 characters, Light only). -->
          <!-- Light and Dark on lines of their own when they differ: a " / "
               inside comma-separated shadow lists was ambiguous. -->
          {#if r.day === r.night}
            <span class="sc-mono text-micro text-ink-500" data-token-value
              ><span class="[overflow-wrap:anywhere]">{r.day}</span>{#if r.line}<span class="mx-1" aria-hidden="true">·</span><span class="whitespace-nowrap">{t("f.line", { n: r.line })}</span>{/if}</span
            >
          {:else}
            <span class="sc-mono flex flex-col text-micro text-ink-500" data-token-value>
              <span class="[overflow-wrap:anywhere]"><span class="font-sans font-semibold text-ink-700">{t("theme.day")}:</span> {r.day}</span>
              <span class="[overflow-wrap:anywhere]"><span class="font-sans font-semibold text-ink-700">{t("theme.night")}:</span> {r.night}</span>
              {#if r.line}<span class="whitespace-nowrap">{t("f.line", { n: r.line })}</span>{/if}
            </span>
          {/if}
        </span>
      </li>
    {/each}
  </ul>
{/if}
