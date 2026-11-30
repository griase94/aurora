<!--
	A record's hero card: what it is (kind and id), its name, one line under
	it, its figure in the money type's ink, its status and its actions, on the
	kit's card recipe. The hero owns the page's one h1. A docs-local stand-in
	for the detail hero an application composes from the kit.
-->
<script lang="ts" module>
	import { MONEY_TYPE_AMOUNT } from '@aurora/svelte/money-display';
	import type { Snippet } from 'svelte';

	export type DetailHeroTone = 'ink' | 'muted' | 'einnahme' | 'ausgabe' | 'spende';

	export interface DetailHeroProps {
		title: string;
		kind?: string;
		id?: string;
		meta?: Snippet;
		sub?: Snippet;
		lead?: Snippet;
		figureLabel?: string;
		figure?: string;
		figureTone?: DetailHeroTone;
		figureTestId?: string;
		status?: Snippet;
		actions?: Snippet;
		actionsPlacement?: 'band' | 'aside';
		children?: Snippet;
		class?: string;
		'data-testid'?: string;
	}

	export const DETAIL_HERO_TONE: Record<DetailHeroTone, string> = {
		ink: 'text-ink-900',
		muted: 'text-ink-500',
		...MONEY_TYPE_AMOUNT
	};
</script>

<script lang="ts">
	import { cn } from '@aurora/svelte/utils';
	import { CARD_PAD, CARD_SURFACE } from '@aurora/svelte/classes';

	let {
		title,
		kind,
		id,
		meta,
		sub,
		lead,
		figureLabel,
		figure,
		figureTone = 'ink',
		figureTestId,
		status,
		actions,
		actionsPlacement = 'band',
		children,
		class: className,
		'data-testid': testId = 'detail-hero'
	}: DetailHeroProps = $props();

	const actionsAside = $derived(!!actions && actionsPlacement === 'aside' && figure === undefined && !status);
	const hasAside = $derived(figure !== undefined || !!status || actionsAside);
	const uid = $props.id();
	const titleId = `${uid}-title`;
</script>

<section
	class={cn(CARD_SURFACE, CARD_PAD, '@container mb-6', className)}
	aria-labelledby={titleId}
	data-slot="detail-hero"
	data-testid={testId}
>
	<div
		class="flex flex-col gap-4 @2xl:flex-row @2xl:items-start @2xl:justify-between @2xl:gap-6"
	>
		<div class="flex min-w-0 flex-1 flex-wrap items-start gap-4">
			{#if lead}
				<div class="shrink-0" data-slot="detail-hero-lead">{@render lead()}</div>
			{/if}
			<div class="min-w-[min(100%,18rem)] flex-1">
				<h1
					id={titleId}
					data-slot="detail-hero-title"
					class="text-display font-bold text-balance text-ink-900 [overflow-wrap:break-word] hyphens-manual @max-[15rem]:hyphens-auto"
				>
					{title}
				</h1>
				{#if (kind && id) || id || meta}
					<p
						class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-ink-500"
						data-slot="detail-hero-meta"
					>
						{#if kind && id}<span>{kind}</span>{/if}
						{#if id}<span class="text-id text-ink-700" data-slot="detail-hero-id">{id}</span>{/if}
						{@render meta?.()}
					</p>
				{/if}
				{#if sub}
					<div class="mt-1 text-body text-pretty text-ink-500" data-slot="detail-hero-sub">
						{@render sub()}
					</div>
				{/if}
			</div>
		</div>
		{#if hasAside}
			<div class="flex shrink-0 flex-col @2xl:items-end @2xl:text-right" data-slot="detail-hero-figure">
				{#if figure !== undefined}
					{#if figureLabel}
						<div class="text-figure-label text-ink-500">{figureLabel}</div>
					{/if}
					<div
						class={cn(
							'text-figure-s font-bold whitespace-nowrap tabular-nums @max-xs:whitespace-normal @max-xs:[overflow-wrap:anywhere]',
							figureLabel && 'mt-1',
							DETAIL_HERO_TONE[figureTone]
						)}
						data-slot="detail-hero-amount"
						data-testid={figureTestId}
					>
						{figure}
					</div>
				{/if}
				{#if status}
					<div class={cn('flex', figure !== undefined && 'mt-2')} data-slot="detail-hero-status">
						{@render status()}
					</div>
				{/if}
				{#if actionsAside}
					<div
						class="flex flex-col gap-2.5 @xl:flex-row @xl:flex-wrap @xl:items-center @2xl:justify-end [&:not(:has(*))]:hidden"
						data-slot="detail-hero-actions"
						data-placement="aside"
					>
						{@render actions?.()}
					</div>
				{/if}
			</div>
		{/if}
	</div>
	{#if actions && !actionsAside}
		<div
			class="mt-5 flex flex-col gap-2.5 border-t border-hairline pt-4 @xl:flex-row @xl:flex-wrap @xl:items-center [&:not(:has(*))]:hidden"
			data-slot="detail-hero-actions"
		>
			{@render actions()}
		</div>
	{/if}
	{@render children?.()}
</section>
