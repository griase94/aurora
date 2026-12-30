<!--
	One month of a feed: a sticky head (calendar glyph, the month, its row
	count, the month's sum or its cash in and out) over the month's rows.
	content-visibility lets a long feed lay out only the months on screen. A
	docs-local stand-in for the month group an application composes from the
	kit.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { formatMoney } from '@aurora/svelte/money-display';
	import { stuck } from '@aurora/svelte/actions';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';

	let {
		label,
		subtotalCents,
		count,
		cashInCents: _cashInCents,
		cashOutCents: _cashOutCents,
		netLabel,
		sticky = true,
		children
	}: {
		label: string;
		subtotalCents?: number;
		count?: number;
		cashInCents?: number;
		cashOutCents?: number;
		netLabel?: string;
		sticky?: boolean;
		children?: Snippet;
	} = $props();

	let head = $state<HTMLElement>();

	$effect(() => {
		if (!sticky || !head) return;
		const handle = stuck(head);
		return () => handle.destroy();
	});

</script>

<section
	data-month-group
	class="month-group"
	style:--month-rows={count}
>
	<header
		bind:this={head}
		data-sticky={sticky ? '' : undefined}
		data-pinned-under={sticky ? '' : undefined}
		class={[
			'month-head @container flex flex-wrap items-center gap-x-4 gap-y-0.5 border-b border-hairline px-(--card-pad) py-2',
			sticky && 'month-sticky'
		]}
	>
		<div class="flex flex-[1_1_0%] items-start gap-2">
			<span class="flex h-lh flex-none items-center text-meta">
				<CalendarDays class="size-icon-sm text-ink-500" strokeWidth={1.75} aria-hidden="true" />
			</span>
			<h2 class="month-title min-w-0 text-meta font-semibold text-ink-900">
				<span class="whitespace-nowrap">{label}</span>{#if count !== undefined}<span
						class="font-normal whitespace-nowrap text-ink-500"
						>{count} {count === 1 ? 'Buchung' : 'Buchungen'}</span
					>{/if}
			</h2>
		</div>

		{#if subtotalCents !== undefined}
			<div class="ms-auto flex items-baseline gap-2 whitespace-nowrap">
				{#if netLabel}
					<span class="text-micro text-ink-500 @max-[30rem]:sr-only">{netLabel}</span>
				{/if}
				<span
					data-testid="month-subtotal"
					class="text-body font-semibold text-ink-900 tabular-nums"
					>{formatMoney(subtotalCents, 'always')}</span
				>
			</div>
		{/if}
	</header>
	{#if children}
		<div data-ledger>{@render children()}</div>
	{/if}
</section>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.month-group {
			--row-est: 3.5rem;
			content-visibility: auto;
			contain-intrinsic-size: auto 32rem;
		}
		.month-group[style*='--month-rows'] {
			contain-intrinsic-size: auto calc(var(--month-rows) * var(--row-est) + 2.5rem);
		}
		/* Rows on two lines. */
		@media (width < 48rem) {
			.month-group {
				--row-est: 3.9rem;
			}
		}
		@media (width < 32rem) {
			.month-group {
				--row-est: 4.35rem;
			}
		}
		.month-title {
			--sep: 0.875rem;
			display: flex;
			flex-wrap: wrap;
			margin-inline-start: calc(-1 * var(--sep));
			clip-path: inset(-0.5rem -0.5rem -0.5rem var(--sep));
		}
		.month-title > span::before {
			content: '·';
			content: '·' / '';
			display: inline-block;
			width: var(--sep);
			text-align: center;
			color: var(--ink-300);
			font-weight: 400;
		}
		.month-head {
			background-color: var(--card);
			background-image: linear-gradient(
				color-mix(in oklab, var(--secondary) 50%, transparent),
				color-mix(in oklab, var(--secondary) 50%, transparent)
			);
		}
		.month-sticky {
			position: sticky;
			top: var(--list-head-h, 0px);
			z-index: 5;
			transition: box-shadow var(--dur-fast) var(--ease-out);
		}
		.month-sticky:global([data-stuck]) {
			box-shadow:
				0 1px 0 var(--hairline),
				var(--elev-1-drop);
		}
	}

	@layer aurora-states {
		@media (prefers-reduced-motion: reduce) {
			.month-sticky {
				transition: none;
			}
		}
	}

	@layer aurora.components {
		:global(.month-group + .month-group) .month-head {
			border-top: 1px solid var(--hairline);
		}
	}
</style>
