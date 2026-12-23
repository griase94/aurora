<!--
	A Fieldset with every kind of field that keeps its place in the form rhythm
	in its own way: plain in a Field, smart, smart and disabled, a pair with one
	shared line, the mask date, a group of checkboxes, a part of the form with a
	rhythm of its own. Demo only, not exported.
-->
<script lang="ts">
	import { formRhythmAttrs, type FormRhythm } from './index.js';
	import { Button } from '../button/index.js';
	import { CARD_SURFACE } from '../card-class';
	import { Checkbox } from '../checkbox/index.js';
	import { DateField } from '../date-field/index.js';
	import { EmailField } from '../email-field/index.js';
	import * as Field from '../field/index.js';
	import { FieldGroup } from './index.js';
	import * as Fieldset from '../fieldset/index.js';
	import { Input } from '../input/index.js';
	import { PostcodeCity } from '../postcode-city/index.js';

	let {
		disabled = false,
		rhythm = 'auto'
	}: {
		/** Every smart field is disabled, as while a form is being saved. */
		disabled?: boolean;
		rhythm?: FormRhythm;
	} = $props();

	const uid = $props.id();
</script>

<div class="w-full max-w-md {CARD_SURFACE} p-4 sm:p-5">
	<Fieldset.Root variant="section" {rhythm}>
		<Fieldset.Legend>Neues Mitglied</Fieldset.Legend>
		<Field.Root>
			<Field.Label>Name</Field.Label>
			<Input value="Marlene Haberl" />
		</Field.Root>
		<Field.Root description="Steht auf der Mitgliedskarte.">
			<Field.Label>Rufname</Field.Label>
			<Input />
		</Field.Root>
		<FieldGroup label="E-Mail" for="{uid}-mail">
			{#snippet children({ describedBy, invalid })}
				<EmailField id="{uid}-mail" name="mail" value="marlene@example.org" {disabled} {describedBy} {invalid} />
			{/snippet}
		</FieldGroup>
		<PostcodeCity idPrefix="{uid}-pc" {disabled} />
		<FieldGroup label="Mitglied seit" for="{uid}-since">
			{#snippet children({ describedBy, invalid })}
				<DateField
					id="{uid}-since"
					name="since"
					engine="mask"
					today="2026-10-14"
					aria-describedby={describedBy}
					aria-invalid={invalid}
				/>
			{/snippet}
		</FieldGroup>
		<Fieldset.Root variant="group">
			<Fieldset.Legend>Training am</Fieldset.Legend>
			{#each ['Montag', 'Mittwoch'] as day (day)}
				<Field.Root name="days">
					<Checkbox value={day}>{day}</Checkbox>
				</Field.Root>
			{/each}
		</Fieldset.Root>
		<div class="flex items-end gap-2" data-testid="field-and-button" {...formRhythmAttrs('tight')}>
			<Field.Root class="min-w-0 flex-1">
				<Field.Label>Einladung an</Field.Label>
				<Input type="email" />
			</Field.Root>
			<Button variant="secondary">Senden</Button>
		</div>
	</Fieldset.Root>
</div>
