<!-- A large date above plain ones, as an entry form stacks them, with the calendar at either side. -->
<script lang="ts">
	import { FieldGroup } from '../field-group/index.js';
	import { AmountField } from '../hero-field/index.js';
	import { DateField, type HeroCalendarAt } from './index.js';

	const id = $props.id();
	const SIDES: { at: HeroCalendarAt; words: string }[] = [
		{ at: 'start', words: 'calendarAt="start" (default)' },
		{ at: 'end', words: 'calendarAt="end"' }
	];
	const STATES = [
		{ key: 'empty', label: 'Invoice date', value: '' },
		{ key: 'filled', label: 'Invoice date', value: '2026-09-12' },
		{ key: 'checked', label: 'Invoice date, understood', value: '2026-09-12', seededCheck: true },
		{ key: 'refused', label: 'Invoice date, refused', value: '2026-09-12', error: 'This invoice is already booked.' },
		{ key: 'readonly', label: 'Invoice date, read-only', value: '2026-09-12', readonly: true },
		{ key: 'disabled', label: 'Invoice date, off', value: '2026-09-12', disabled: true }
	] as const;
</script>

<div class="grid gap-8 sm:grid-cols-2" data-demo="hero-date-sides">
	{#each SIDES as side (side.at)}
		<section class="min-w-0" data-side={side.at}>
			<h3 class="mb-3 text-sm font-semibold text-ink-700"><code>{side.words}</code></h3>
			<div class="form-rows flex flex-col">
				<div data-state="amount">
				<FieldGroup label="Amount" for="{id}-{side.at}-amount">
					{#snippet children({ describedBy })}
						<AmountField id="{id}-{side.at}-amount" name="amount-{side.at}" value="42,80" direction="out" sign="minus" aria-describedby={describedBy} />
					{/snippet}
				</FieldGroup>
				</div>
				{#each STATES as state (state.key)}
					{@const own = `${id}-${side.at}-${state.key}`}
					<div data-state={state.key}>
						<FieldGroup label={state.label} for={own} error={'error' in state ? state.error : undefined}>
							{#snippet children({ describedBy, invalid })}
								<DateField
									id={own}
									size="hero"
									calendarAt={side.at}
									name="{state.key}-{side.at}"
									value={state.value}
									seededCheck={'seededCheck' in state ? state.seededCheck : undefined}
									readonly={'readonly' in state}
									disabled={'disabled' in state}
									aria-invalid={invalid}
									aria-describedby={describedBy}
								/>
							{/snippet}
						</FieldGroup>
					</div>
					{#if state.key === 'filled' || state.key === 'readonly'}
						{@const locked = state.key === 'readonly'}
						<div data-state={locked ? 'plain-readonly' : 'plain'}>
							<FieldGroup label={locked ? 'Paid on, read-only' : 'Paid on'} for="{own}-plain">
								{#snippet children({ describedBy })}
									<DateField id="{own}-plain" name="{state.key}-paid-{side.at}" value="2026-09-14" readonly={locked} aria-describedby={describedBy} />
								{/snippet}
							</FieldGroup>
						</div>
					{/if}
				{/each}
			</div>
		</section>
	{/each}
</div>
