<!--
	A form with everything a field can say, for the form rhythm: plain and
	smart fields, a pair in one row, a date with quick picks, a checkbox, hints
	and errors. Demo only, not exported.
-->
<script lang="ts">
	import { FieldGroup, formRhythmAttrs, FORM_RHYTHMS, type FormRhythm } from './index.js';
	import { CARD_SURFACE } from '../card-class';
	import { CheckboxRow } from '../checkbox/index.js';
	import { DateField } from '../date-field/index.js';
	import { EmailField } from '../email-field/index.js';
	import { Input } from '../input/index.js';
	import { MoneyField } from '../money-field/index.js';
	import { Textarea } from '../textarea/index.js';

	let {
		rhythm = 'regular',
		says = 'hints',
		compare = false
	}: {
		rhythm?: FormRhythm;
		/** What the fields say: nothing, their hints, or an error each. */
		says?: 'nothing' | 'hints' | 'errors';
		/** Every rhythm side by side. */
		compare?: boolean;
	} = $props();

	const uid = $props.id();
	const hint = (text: string) => (says === 'nothing' ? undefined : text);
	const error = (text: string) => (says === 'errors' ? text : undefined);
</script>

{#snippet form(r: FormRhythm)}
	<div class="form-rows @container flex w-full flex-col {CARD_SURFACE} p-4 sm:p-5" {...formRhythmAttrs(r)}>
		<FieldGroup label="Name" for="{uid}-{r}-name" error={error('Gib deinen Namen ein.')}>
			{#snippet children({ describedBy, invalid })}
				<Input id="{uid}-{r}-name" value={says === 'errors' ? '' : 'Marlene Haberl'} aria-describedby={describedBy} aria-invalid={invalid} />
			{/snippet}
		</FieldGroup>
		<FieldGroup label="E-Mail" for="{uid}-{r}-mail" hint={hint('Für Rückfragen zu deiner Auslage.')} error={error('Gib deine E-Mail-Adresse ein.')}>
			{#snippet children({ describedBy, invalid })}
				<EmailField id="{uid}-{r}-mail" name="mail" {describedBy} {invalid} />
			{/snippet}
		</FieldGroup>
		<div class="form-rows grid gap-x-4 @min-[24rem]:grid-cols-2">
			<FieldGroup label="Betrag" for="{uid}-{r}-amount" error={error('Gib den Betrag ein.')}>
				{#snippet children({ describedBy, invalid })}
					<MoneyField id="{uid}-{r}-amount" name="amount" cents={null} {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Bezahlt am" for="{uid}-{r}-date" error={error('Gib das Datum vom Beleg ein.')}>
				{#snippet children({ describedBy, invalid })}
					<DateField
						id="{uid}-{r}-date"
						name="date"
						engine="smart"
						today="2026-10-14"
						max="2026-10-14"
						aria-describedby={describedBy}
						aria-invalid={invalid}
					/>
				{/snippet}
			</FieldGroup>
		</div>
		<FieldGroup label="Verwendungszweck" for="{uid}-{r}-why" hint={hint('Steht später auf dem Kontoauszug.')}>
			{#snippet children({ describedBy, invalid })}
				<Input id="{uid}-{r}-why" placeholder="Getränke für das Sommerfest" aria-describedby={describedBy} aria-invalid={invalid} />
			{/snippet}
		</FieldGroup>
		<FieldGroup label="Notiz" for="{uid}-{r}-note" optional>
			{#snippet children({ describedBy, invalid })}
				<Textarea id="{uid}-{r}-note" rows={2} aria-describedby={describedBy} aria-invalid={invalid} />
			{/snippet}
		</FieldGroup>
		<CheckboxRow label="Ich habe den Beleg noch" />
	</div>
{/snippet}

{#if compare}
	<div class="grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] items-start gap-5">
		{#each FORM_RHYTHMS as r (r)}
			<div class="flex min-w-0 flex-col gap-2">
				<p class="text-meta text-ink-500">formRhythm="{r}"</p>
				{@render form(r)}
			</div>
		{/each}
	</div>
{:else}
	<div class="w-full max-w-xl">{@render form(rhythm)}</div>
{/if}
