<!--
	A page's head: an optional back line, the title (the page's one h1), a
	meta line and the page's one primary action. A docs-local stand-in for the
	page header an application composes from the kit; it places the primary
	by the kit's HEADER_ACTION rule.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import { HEADER_ACTION, type HeaderAction } from '@aurora/svelte/list-toolbar';

	let {
		title,
		backHref,
		backLabel,
		meta,
		primary,
		primaryPlacement = HEADER_ACTION
	}: {
		/** Omit when a hero below owns the h1: exactly one per page. */
		title?: string;
		backHref?: string;
		backLabel?: string;
		meta?: Snippet;
		/** The page's one primary action, on the title line from md. */
		primary?: Snippet;
		/** Where the primary stands below md: a full-width row or a 44px square. */
		primaryPlacement?: HeaderAction;
	} = $props();
</script>

<header data-page-header class={['flex flex-col gap-3', title ? 'mb-6' : 'mb-3']}>
	{#if backHref}
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			href={backHref}
			data-testid="page-header-back"
			class="-ml-1.5 flex min-h-11 w-fit items-center gap-1 rounded-control pr-2 pl-1 text-meta font-medium text-ink-500 transition-colors duration-(--dur-fast) hover:text-ink-900 focus-visible:focus-ring md:min-h-10"
		>
			<ChevronLeft class="size-icon-md" strokeWidth={2} aria-hidden="true" />
			<span>{backLabel ?? 'Zurück'}</span>
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/if}

	{#if title || meta}
		<!-- A wrapping row: the title keeps a 14rem floor, and an action that
		     would squeeze it below that drops under the title instead. -->
		<div class="flex flex-wrap items-start justify-between gap-x-3 gap-y-3">
			<div class="flex min-w-[min(100%,14rem)] flex-1 flex-col gap-1">
				{#if title}
					<h1 class="text-display font-semibold text-balance text-ink-900 hyphens-auto [hyphenate-limit-chars:10_4_4] [overflow-wrap:break-word]">
						{title}
					</h1>
				{/if}
				{#if meta}
					<div class="text-body text-pretty text-ink-500">{@render meta()}</div>
				{/if}
			</div>
			{#if primary}
				<div
					data-slot="page-header-primary"
					data-primary-placement={primaryPlacement}
					class={['flex shrink-0 items-center gap-2', primaryPlacement === 'row' && 'max-md:w-full max-md:*:flex-1']}
				>
					{@render primary()}
				</div>
			{/if}
		</div>
	{/if}
</header>
