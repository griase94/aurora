<!-- Live controls, generated from tv() plus the entry's extras. Kit
     SegmentedControl / Select / Input, and the showcase InkSwitch for
     booleans — never a pink TogglePill or Checkbox in the chrome. Text is
     debounced 120 ms on `input`, never on `change`. -->
<script lang="ts">
  import { SegmentedControl } from "../../../../../../../packages/svelte/src/lib/components/ui/segmented-control/index.js";
  import { Select } from "../../../../../../../packages/svelte/src/lib/components/ui/select/index.js";
  import { Input } from "../../../../../../../packages/svelte/src/lib/components/ui/input/index.js";
  import InkSwitch from "../shell/InkSwitch.svelte";
  import type { Args, Control } from "../contract";
  import { t, L } from "../i18n/strings";

  let {
    controls,
    args,
    onchange,
    onreset,
    described = [],
  }: {
    controls: Record<string, Control>;
    args: Args;
    onchange: (k: string, v: string | boolean | number) => void;
    onreset: () => void;
    /** The component's props as kit:gen read them: a control with no label of its own takes the first clause of its prop's description. */
    described?: { name: string; description?: string }[];
  } = $props();

  const timers: Record<string, ReturnType<typeof setTimeout>> = {};
  const drafts: Record<string, string> = $state({});
  function onText(k: string, v: string) {
    drafts[k] = v;
    clearTimeout(timers[k]);
    timers[k] = setTimeout(() => onchange(k, v), 120);
  }
  const entries = $derived(Object.entries(controls));
  /** The value a control has now: its arg, else where the stage starts. */
  const now = (k: string) => {
    const c = controls[k];
    return args[k] ?? (c && "initial" in c ? c.initial : undefined) ?? c?.default;
  };
  /** A number as the stage uses it: inside the control's own range (?count=7 showed 7 while the stage drew 3). */
  const clampNum = (c: Control, v: unknown) => {
    if (c.type !== "number" || v === undefined || v === "") return v as string | number | undefined;
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(c.max ?? n, Math.max(c.min ?? n, n)) : v as string;
  };
  /** Disabled while the control it depends on is in another state. */
  const off = (c: Control) => !!c.only && now(c.only.key) !== c.only.is;
  /** The first clause of a prop's JSDoc, short enough to sit under a control. */
  const clause = (s = "") => {
    const one = (/^(.+?(?<!\b[A-Za-z]|\be\.g|\bi\.e))(?:[.;:!?](?:\s|$)|\s[–—]\s)/.exec(s.replace(/\s+/g, " ").trim())?.[1] ?? s.replace(/\s+/g, " ").trim()).replace(/[`*_]/g, "");
    return one.length > 80 ? one.slice(0, 78).replace(/\s+\S*$/, "") + " …" : one;
  };
  /** A control's hint, unless it only repeats the key ("open · open"): its own label, else its prop's description. */
  const hint = (k: string, c: Control) => {
    const h = c.label ? L(c.label) : clause(described.find((p) => p.name === k)?.description);
    return h.trim().toLowerCase() === k.toLowerCase() ? "" : h;
  };
</script>

{#if entries.length === 0}
  <p class="text-sm text-ink-500">{t("stage.noControls")}</p>
{:else}
  <div class="flex flex-col gap-4" data-controls>
    {#each entries as [k, c] (k)}
      <div class="flex flex-col gap-1.5">
        {#if c.type !== "boolean"}
        <label for="ctl-{k}" class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-meta leading-4 text-ink-500" id="ctl-{k}-label">
          <span class="sc-mono font-medium text-ink-900">{k}</span>
          {#if hint(k, c)}<span>{hint(k, c)}</span>{/if}
        </label>
        {/if}
        {#if c.type === "select" && c.options.length <= 3 && c.options.join("").length <= 22}
          <SegmentedControl
            aria-label={k}
            value={String(args[k] ?? c.default ?? c.options[0])}
            onValueChange={(v) => onchange(k, v)}
            options={c.options.map((o) => ({ value: o, label: c.optionLabels?.[o] ?? o }))}
            class="w-full [&>button]:flex-1 [@media(pointer:coarse)]:h-[3.25rem] [@media(pointer:coarse)]:min-h-[3.25rem]"
          />
        {:else if c.type === "select"}
          <Select id="ctl-{k}" value={String(args[k] ?? c.default ?? c.options[0])} onchange={(e) => onchange(k, (e.currentTarget as HTMLSelectElement).value)}>
            {#each c.options as o (o)}<option value={o}>{c.optionLabels?.[o] ?? o}</option>{/each}
          </Select>
        {:else if c.type === "text"}
          <Input id="ctl-{k}" value={drafts[k] ?? String(args[k] ?? "")} oninput={(e) => onText(k, (e.currentTarget as HTMLInputElement).value)} />
        {:else if c.type === "number"}
          <Input
            id="ctl-{k}"
            type="number"
            min={c.min}
            max={c.max}
            disabled={off(c)}
            aria-describedby={off(c) ? `ctl-${k}-why` : undefined}
            step={c.step ?? 1}
            value={drafts[k] ?? String(clampNum(c, args[k] ?? c.default) ?? "")}
            oninput={(e) => {
              const v = (e.currentTarget as HTMLInputElement).value;
              drafts[k] = v;
              clearTimeout(timers[k]);
              timers[k] = setTimeout(() => v !== "" && onchange(k, Number(v)), 120);
            }}
          />
        {:else if c.type === "boolean"}
          <InkSwitch id="ctl-{k}" checked={Boolean(args[k])} label={k} hint={hint(k, c)} mono disabled={off(c)} describedby={off(c) ? `ctl-${k}-why` : undefined} onchange={(v) => onchange(k, v)} />
        {/if}
        {#if c.only && off(c)}<p id="ctl-{k}-why" class="text-meta text-ink-500">{L(c.only.why)}</p>{/if}
      </div>
    {/each}
    <button type="button" class="self-start text-meta font-medium text-ink-700 underline decoration-ink-300 underline-offset-4 hover:text-ink-900 min-h-8 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11" onclick={() => { for (const k of Object.keys(drafts)) delete drafts[k]; onreset(); }}
      >{t("stage.reset")}</button
    >
  </div>
{/if}
