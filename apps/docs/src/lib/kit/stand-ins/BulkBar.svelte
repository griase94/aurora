<!--
	The bar a ListHead selection docks (ListHead's `selectionBar`): the exit,
	the count with its sum and the „all" box on the desk (ListHead draws them
	in the title bar on a phone), the query list's scope step, the gate
	sentence, a paid-on date, reminders, an exemption and the one commit. One
	DOM at every width: StickyActionBar is a phone foot that stops being one
	from md, so the commit exists exactly once. The commit is gated with
	`data-gate` and `aria-disabled`, never `disabled`, so a keyboard user still
	meets it and hears why nothing happens. A docs-local stand-in for the bulk
	bar an application composes from the kit (`members-bulk-*` test ids).
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { allOpenMixed, type ListHeadSelection } from '@aurora/svelte/list-toolbar';

	export interface BulkBarProps extends ListHeadSelection {
		count: number;
		allOpenLabel: string;
		allOpenChecked: boolean;
		allOpenIndeterminate?: boolean;
		allOpenDisabled?: boolean;
		onToggleAllOpen: () => void;
		gezahltAm: string;
		onPickDate: (iso: string) => void;
		dateLabel?: string;
		remindCount?: number;
		onRemind?: () => void;
		onExempt?: () => void;
		exemptLabel?: string;
		commitLabel: string;
		commitShortLabel?: string;
		onCommit: () => void;
		onExit: () => void;
		submitting?: boolean;
		gateText: string;
		pickerId?: string;
		testIdPrefix?: string;
		scope?: Snippet;
		sumCents?: number;
	}
</script>

<script lang="ts">
	import Bell from '@lucide/svelte/icons/bell';
	import Ban from '@lucide/svelte/icons/ban';
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import { Button } from '@aurora/svelte/button';
	import { Checkbox } from '@aurora/svelte/checkbox';
	import { CountBadge } from '@aurora/svelte/count-badge';
	import { StickyActionBar } from '@aurora/svelte/sticky-action-bar';
	import { DatePicker } from '@aurora/svelte/date-field';
	import { isoToDisplay } from '@aurora/svelte/date';
	import { formatMoney } from '@aurora/svelte/money-display';
	import { formatCount } from '@aurora/svelte/list-query';
	import { TOOLBAR_BUTTON } from '@aurora/svelte/list-toolbar';
	import { GateReason } from '@aurora/svelte/gate-line';

	let {
		count,
		allOpenLabel,
		allOpenChecked,
		allOpenIndeterminate,
		allOpenDisabled = false,
		onToggleAllOpen,
		gezahltAm,
		onPickDate,
		dateLabel = 'Bezahlt am',
		remindCount = 0,
		onRemind,
		onExempt,
		exemptLabel = 'Befreien…',
		commitLabel,
		commitShortLabel,
		onCommit,
		onExit,
		submitting = false,
		gateText,
		pickerId = 'selection-bar-date',
		testIdPrefix = 'members-bulk',
		scope,
		sumCents
	}: BulkBarProps = $props();
	const mixed = $derived(allOpenMixed({ count, allOpenChecked, allOpenIndeterminate }));

	const gated = $derived(count === 0);
	const canRemind = $derived(onRemind !== undefined && remindCount > 0 && !submitting);
	const canExempt = $derived(onExempt !== undefined && count > 0 && !submitting);
</script>

<StickyActionBar
	desktop="static"
	data-testid="selection-bar"
	class="flex flex-col gap-2 md:min-h-10 md:flex-row md:flex-wrap md:items-center md:gap-2"
>
	<div class="max-md:hidden flex shrink-0 items-center gap-2">
		<Button
			variant="ghost"
			size="icon-toolbar"
			data-testid="{testIdPrefix}-cancel"
			aria-label="Auswahl beenden"
			onclick={onExit}
		>
			<X class="size-5" aria-hidden="true" />
		</Button>
		<span
			class="text-sm font-medium whitespace-nowrap text-ink-900 tabular-nums"
			aria-live="polite"
			aria-atomic="true"
			data-testid="{testIdPrefix}-count"
		>
			{formatCount(count)} ausgewählt{#if sumCents !== undefined && count > 0}<span class="text-ink-500"
					><span aria-hidden="true">&nbsp;·&nbsp;</span><span class="sr-only">, zusammen&nbsp;</span>{formatMoney(sumCents)}</span
				>{/if}
		</span>
		<Checkbox
			size="sm"
			checked={allOpenChecked}
			indeterminate={mixed}
			onchange={onToggleAllOpen}
			disabled={allOpenDisabled}
			data-testid="{testIdPrefix}-all-open"
			labelClass="ms-2 min-h-6 text-sm font-medium whitespace-nowrap text-ink-700"
		>
			{allOpenLabel}
		</Checkbox>
	</div>

	{#if scope}
		<div class="contents">{@render scope()}</div>
	{/if}

	{#if gated}
		<GateReason
			id="{testIdPrefix}-gate-reason"
			class="md:min-w-[min(100%,10rem)] md:flex-[1_1_12rem] md:justify-end md:text-right"
			data-testid="{testIdPrefix}-gate"
		>
			{gateText}
		</GateReason>
	{/if}

	<div
		data-slot="selection-bar-trail"
		class="flex min-w-0 flex-col gap-2 md:ml-auto md:flex-row md:flex-wrap md:items-center md:justify-end"
	>
		<div class="flex items-center gap-2 md:contents">
			<DatePicker
				value={gezahltAm}
				pickerId={pickerId}
				variant="bare"
				label={dateLabel}
				triggerLabel="{dateLabel} wählen – aktuell {isoToDisplay(gezahltAm)}"
				triggerTestId="selection-date"
				class="{TOOLBAR_BUTTON} min-w-0 flex-1 justify-center md:flex-none md:justify-start"
				onselect={onPickDate}
			>
				{#snippet trigger()}
					<span class="@container/dt flex min-w-0 flex-1 md:[container-type:normal]">
						<span class="flex min-w-0 flex-1 items-baseline justify-center gap-1 md:justify-start">
							<span class="truncate text-ink-500 @max-[13rem]/dt:sr-only">{dateLabel}</span>
							<span class="shrink-0 font-semibold tabular-nums">{isoToDisplay(gezahltAm)}</span>
						</span>
					</span>
				{/snippet}
			</DatePicker>
			{#if canRemind}
				<button
					type="button"
					onclick={() => onRemind?.()}
					data-testid="{testIdPrefix}-remind"
					aria-label="Erinnern – {formatCount(remindCount)} {remindCount === 1
						? 'Mitglied'
						: 'Mitglieder'}"
					class="{TOOLBAR_BUTTON} relative max-md:w-11 max-md:shrink-0 max-md:justify-center max-md:px-0"
				>
					<Bell class="size-4 shrink-0" aria-hidden="true" />
					<span class="max-md:sr-only">Erinnern</span>
					<span class="pointer-events-none max-md:absolute max-md:-top-1.5 max-md:-right-1.5 flex">
						<CountBadge count={remindCount} variant="solid" />
					</span>
				</button>
			{/if}
			{#if canExempt}
				<button
					type="button"
					onclick={() => onExempt?.()}
					data-testid="bulk-befreien"
					aria-label={exemptLabel}
					class="{TOOLBAR_BUTTON} max-md:w-11 max-md:shrink-0 max-md:justify-center max-md:px-0"
				>
					<Ban class="size-4 shrink-0" aria-hidden="true" />
					<span class="max-md:sr-only">{exemptLabel}</span>
				</button>
			{/if}
		</div>

		<Button
			size="md"
			data-control-scope="row"
			variant="primary"
			tone="success"
			onclick={() => {
				if (gated || submitting) return;
				onCommit();
			}}
			aria-disabled={gated || submitting}
			aria-label={!submitting && commitShortLabel ? commitLabel : undefined}
			data-gate={gated ? 'empty' : undefined}
			data-testid="{testIdPrefix}-commit"
			class="w-full data-[gate]:ring-inset md:w-auto"
		>
			<Check class="size-4 shrink-0" aria-hidden="true" />
			{#if submitting}Wird gebucht…{:else if commitShortLabel}<span class="md:max-lg:hidden">{commitLabel}</span><span
					class="hidden md:max-lg:inline">{commitShortLabel}</span
				>{:else}{commitLabel}{/if}
		</Button>
	</div>
</StickyActionBar>
