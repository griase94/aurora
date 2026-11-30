<!-- The Aurora mark: three arcs rising from one baseline, the core and the
     two layers built on it. It belongs to the design system, not to any app,
     so every brand theme shows the same mark in the current ink; an app's
     own mark stays with its brand theme. -->
<script lang="ts">
  let { size = 28, class: cls = "" }: { size?: number; class?: string } = $props();
</script>

<svg viewBox="0 0 32 32" width={size} height={size} class={cls} aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-linecap="round">
  <path d="M4 25.5 C 6.5 11.5, 25.5 11.5, 28 25.5" stroke-width="2.6" />
  <path d="M9.25 25.5 C 11 17.75, 21 17.75, 22.75 25.5" stroke-width="2.3" opacity="0.62" />
  <path d="M14 25.5 C 14.75 22.25, 17.25 22.25, 18 25.5" stroke-width="2" opacity="0.36" />
</svg>
