<!--
	Specimens of the date field's quick picks (not exported): one entry form
	per `quickAt`, on a fixed today. `form` is the amount and the date of an
	expense as they stand in an app; `states` is one field per moment.
-->
<script lang="ts">
	import { DateField, type DateQuick, type DateQuickAt } from './index.js';
	import { FieldGroup } from '../field-group/index.js';
	import { MoneyField } from '../money-field/index.js';
	import { CARD_SURFACE } from '../card-class.js';
	import { addDays } from '../../../engines/date/calendar.js';

	let {
		show = 'form',
		quickAt = 'auto',
		picks = 'today-yesterday',
		size = 'hero',
		hint = false,
		beside = true,
		disabled = false,
		value = ''
	}: {
		show?: 'form' | 'states' | 'placements';
		quickAt?: DateQuickAt;
		picks?: 'today-yesterday' | 'today-tomorrow' | 'due' | 'long';
		size?: 'field' | 'hero';
		hint?: boolean;
		/** The amount stands beside the date, or above it. */
		beside?: boolean;
		disabled?: boolean;
		value?: string;
	} = $props();

	const TODAY = '2026-10-14';
	const YESTERDAY = addDays(TODAY, -1);
	const uid = $props.id();
	const PLACEMENTS: DateQuickAt[] = ['line', 'inside', 'label', 'calendar'];

	const LISTS: Record<typeof picks, DateQuick[]> = {
		'today-yesterday': ['today', 'yesterday'],
		'today-tomorrow': ['today', 'tomorrow'],
		due: [
			'tomorrow',
			{ key: 'in-14', label: 'In 14 Tagen', date: (today) => addDays(today, 14) },
			{ key: 'in-30', label: 'In 30 Tagen', date: (today) => addDays(today, 30) }
		],
		long: [
			'today',
			{ key: 'last-meeting', label: 'Tag der letzten Mitgliederversammlung', date: '2026-09-19' },
			{ key: 'year-start', label: 'Beginn des Geschäftsjahres', date: '2026-01-01' }
		]
	};
	const quick = $derived(LISTS[picks]);
	const past = $derived(picks === 'today-yesterday' || picks === 'long');
	const label = $derived(past ? 'Rechnungsdatum' : 'Fällig am');

	const STATES = $derived([
		{ id: 'empty', note: 'Empty', value: '', error: undefined, hint: undefined },
		{ id: 'picked', note: 'A pick taken', value: TODAY, error: undefined, hint: undefined },
		{ id: 'other', note: 'Another date', value: '2026-09-02', error: undefined, hint: undefined },
		{ id: 'refused', note: 'Refused empty', value: '', error: 'Gib das Datum vom Beleg ein.', hint: undefined },
		{ id: 'hint', note: 'With a hint', value: '', error: undefined, hint: 'Das Datum auf dem Kassenzettel.' },
		{ id: 'off', note: 'Disabled', value: '', error: undefined, hint: undefined, disabled: true }
	]);
</script>

{#snippet date(id: string, over: { value: string; error?: string; hint?: string; disabled?: boolean }, at: DateQuickAt = quickAt)}
	<FieldGroup {label} for={id} hint={over.hint} error={over.error}>
		{#snippet children({ describedBy, invalid })}
			{#key `${over.value}-${at}-${picks}-${size}`}
				<DateField
					{id}
					name={id}
					{label}
					engine="smart"
					{size}
					today={TODAY}
					direction={past ? 'past' : 'future'}
					max={past ? TODAY : undefined}
					min={past ? undefined : YESTERDAY}
					value={over.value}
					{quick}
					quickAt={at}
					disabled={over.disabled}
					aria-describedby={describedBy}
					aria-invalid={invalid}
				/>
			{/key}
		{/snippet}
	</FieldGroup>
{/snippet}

{#if show === 'form'}
	<div class="form-rows @container flex w-full max-w-xl flex-col {CARD_SURFACE} p-4 sm:p-5">
		<div class={['grid grid-cols-[minmax(0,1fr)] items-start gap-x-3 gap-y-4', beside && '@min-[25rem]:grid-cols-[minmax(0,1fr)_13rem]']}>
			<FieldGroup label="Betrag" for="{uid}-amount">
				{#snippet children({ describedBy, invalid })}
					<MoneyField id="{uid}-amount" name="amount" {size} cents={null} {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			{@render date(`${uid}-date`, { value, hint: hint ? 'Das Datum auf dem Beleg.' : undefined, disabled })}
		</div>
		<FieldGroup label="Wofür?" for="{uid}-what">
			{#snippet children({ describedBy })}
				<input
					id="{uid}-what"
					aria-describedby={describedBy}
					placeholder="z. B. Getränke für das Sommerfest"
					class="h-11 w-full rounded-control border border-(--field-edge) bg-(--au-field-ground) px-3 text-lead placeholder:text-(--placeholder) focus-visible:focus-ring"
				/>
			{/snippet}
		</FieldGroup>
	</div>
{:else if show === 'placements'}
	<div class="grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-5">
		{#each PLACEMENTS as at (at)}
			<div class="flex min-w-0 flex-col gap-3 {CARD_SURFACE} p-4">
				<p class="text-meta text-ink-500">quickAt="{at}"</p>
				{@render date(`${uid}-${at}-empty`, { value: '' }, at)}
				{@render date(`${uid}-${at}-filled`, { value: TODAY }, at)}
			</div>
		{/each}
	</div>
{:else}
	<div class="grid w-full grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-x-6 gap-y-5">
		{#each STATES as s (s.id)}
			<div class="min-w-0">
				<p class="mb-2 text-meta text-ink-500">{s.note}</p>
				{@render date(`${uid}-${s.id}`, s)}
			</div>
		{/each}
	</div>
{/if}
