<!--
	The lock at the inline end of a read-only field, for a field that draws its own status slot.
	A raw input in FIELD_CLASS paints the same glyph as a background (`--field-readonly-icon`).
	`--au-readonly-lock` scales it, so a scope without the lock leaves no room for one;
	`--field-lock` is its size (a hero figure draws it larger).
	Decorative: the native `readonly` is what a screen reader hears.
-->
<script lang="ts">
	import Lock from "@lucide/svelte/icons/lock";
	import { cn } from "../../../utils.js";

	let { class: className }: { class?: string } = $props();
</script>

<Lock
	data-slot="field-lock"
	aria-hidden="true"
	class={cn("size-[calc(var(--field-lock,0.875rem)*var(--au-readonly-lock,1))]! shrink-0 text-ink-500", className)}
/>
