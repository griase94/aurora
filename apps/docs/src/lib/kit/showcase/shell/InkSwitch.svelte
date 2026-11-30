<!-- InkSwitch — the neutral boolean control the chrome needs (role="switch").
     Ink, never pink: the kit's Checkbox and TogglePill spend the action
     colour when on, and the chrome spends none. Proposed as a kit Switch
     primitive. -->
<script lang="ts">
  let {
    checked = $bindable(false),
    label,
    hint = "",
    onchange,
    id,
    mono = false,
    disabled = false,
    describedby,
  }: { checked?: boolean; label: string; hint?: string; onchange?: (v: boolean) => void; id?: string; mono?: boolean; disabled?: boolean; describedby?: string } = $props();
  function toggle() {
    checked = !checked;
    onchange?.(checked);
  }
</script>

<button
  type="button"
  role="switch"
  {id}
  aria-checked={checked}
  aria-describedby={describedby}
  {disabled}
  onclick={toggle}
  class="group inline-flex min-h-11 items-center gap-3 rounded-lg text-left text-sm text-ink-700 outline-none disabled:cursor-not-allowed disabled:[&>span]:opacity-55 md:min-h-8 [@media(pointer:coarse)]:min-h-11"
>
  <span
    aria-hidden="true"
    class="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-(--sc-dur-quick) {checked
      ? 'border-ink-900 bg-ink-900'
      : 'border-ink-500 bg-transparent'} group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-(color:--sc-focus)"
  >
    <span
      class="absolute top-1/2 size-3.5 -translate-y-1/2 rounded-full transition-[left,background-color] duration-(--sc-dur-quick) ease-(--sc-ease-work) motion-reduce:transition-none {checked
        ? 'left-[18px] bg-background'
        : 'left-[2px] bg-ink-500'}"
    ></span>
  </span>
  <span class="flex flex-col">
    <span class="font-medium text-ink-900 {mono ? 'sc-mono text-body' : ''}">{label}</span>
    {#if hint}<span class="text-xs text-ink-500">{hint}</span>{/if}
  </span>
</button>
