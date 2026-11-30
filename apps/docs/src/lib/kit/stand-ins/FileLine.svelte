<!--
	One attached file as a line: a receipt glyph, the file name and a short
	meta line. A docs-local stand-in for the attachment row an application
	shows under a submitted record; kit tokens only.
-->
<script lang="ts">
	import { cn } from '@aurora/svelte/utils';
	import Receipt from '@lucide/svelte/icons/receipt-euro';

	let {
		fileName,
		meta,
		class: className
	}: { fileName: string; meta?: string; class?: string } = $props();
</script>

<div
	class={cn('flex flex-wrap items-center gap-3 rounded-lg border border-hairline bg-secondary/40 px-3 py-2.5', className)}
	data-slot="file-line"
>
	<span
		class="grid size-9 flex-none place-items-center overflow-hidden rounded-control bg-card text-ink-500 shadow-[var(--shadow-card)] [&_svg]:size-4.5"
		aria-hidden="true"
	>
		<Receipt />
	</span>
	<span class="flex min-w-0 flex-1 basis-40 flex-col">
		<span class="truncate text-body font-semibold text-ink-900">{fileName}</span>
		{#if meta}<span class="text-micro text-ink-500">{meta}</span>{/if}
	</span>
</div>
