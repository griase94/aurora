<!-- A toggle for the stage tools: ink when pressed, never pink. Labelled
     where the toolbar has the room (three glyphs with a stray letter each read as a cipher); the shortcut lives in the tooltip ("Inspect · I")
     and in aria-keyshortcuts, never as a glyph suffix. The label is always
     shown: on a narrow stage the tools sit behind one labelled Tools button
     (Toolbar.svelte), never as three bare glyphs. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  let {
    pressed,
    label,
    kbd,
    onclick,
    children,
  }: {
    pressed: boolean;
    label: string;
    kbd: string;
    onclick: () => void;
    children: Snippet;
  } = $props();
</script>

<button
  type="button"
  aria-pressed={pressed}
  aria-keyshortcuts={kbd}
  title="{label} · {kbd}"
  {onclick}
  class="relative inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg border px-2 [@media(pointer:coarse)]:min-w-11 text-body font-medium transition-colors duration-(--sc-dur-quick) [@media(pointer:coarse)]:h-11 {pressed
    ? 'border-ink-900 bg-ink-900 text-background'
    : 'border-(--sc-chrome-edge) bg-transparent text-ink-700 hover:bg-secondary hover:text-ink-900'}"
>
  {@render children()}<span class="pr-0.5">{label}</span>
</button>
