<script lang="ts">
	// Story demo (not exported from the kit), and the fixture of FormFooter.gaps.test.ts: a form whose
	// gaps are of every kind. The page knows from its own values what is missing; the fields' guard
	// gives the sentences, and one list of them fills the summary after a refused press.
	import { CheckboxRow } from './checkbox/index.js';
	import { DateField } from './date-field/index.js';
	import * as Field from './field/index.js';
	import { FieldGroup } from './field-group/index.js';
	import { ErrorSummary } from './field-messages/index.js';
	import { FormFooter } from './form-footer/index.js';
	import { IbanField } from './iban-field/index.js';
	import { Input } from './input/index.js';
	import { MoneyField } from './money-field/index.js';
	import { smartSubmitGuard, type SmartGuardGap } from './smart-field/index.js';

	const uid = $props.id();
	const id = (name: string) => `${uid}-${name}`;

	let purpose = $state('');
	let cents = $state<number | null>(null);
	let date = $state('');
	let iban = $state('');
	let agreed = $state(false);

	const missing = $derived(
		[
			{ open: cents === null, label: 'Amount', target: id('amount') },
			{ open: !purpose, label: 'Purpose', target: id('purpose') },
			{ open: !date, label: 'Paid on', target: id('date') },
			{ open: !iban, label: 'IBAN', target: id('iban') },
			{ open: !agreed, label: 'Receipts', target: id('receipts') },
		].filter((gap) => gap.open),
	);

	let form = $state<HTMLFormElement>();
	let refused = $state.raw<SmartGuardGap[]>([]);
	const listed = $derived(refused.filter((gap) => missing.some(({ target }) => target === gap.target)));
	$effect(() => {
		if (!form) return;
		const guard = smartSubmitGuard(form);
		return guard.subscribe(() => (refused = guard.gaps()));
	});
</script>

<form bind:this={form} class="form-rows flex max-w-md flex-col" onsubmit={(e) => e.preventDefault()}>
	<ErrorSummary items={listed} announceKey={refused} />
	<FieldGroup label="Amount" for={id('amount')}>
		{#snippet children({ describedBy, invalid })}
			<MoneyField id={id('amount')} name="amount" required bind:cents {describedBy} {invalid} />
		{/snippet}
	</FieldGroup>
	<Field.Root for={id('purpose')} name="purpose" required>
		<Field.Label>Purpose</Field.Label>
		<Input bind:value={purpose} />
	</Field.Root>
	<FieldGroup label="Paid on" for={id('date')}>
		{#snippet children({ describedBy, invalid })}
			<DateField id={id('date')} name="date" required bind:value={date} {describedBy} {invalid} />
		{/snippet}
	</FieldGroup>
	<FieldGroup label="IBAN" for={id('iban')}>
		{#snippet children({ describedBy, invalid })}
			<IbanField id={id('iban')} name="iban" required bind:value={iban} {describedBy} {invalid} />
		{/snippet}
	</FieldGroup>
	<CheckboxRow id={id('receipts')} name="receipts" required bind:checked={agreed} label="I have the receipts" />
	<FormFooter {missing} submitLabel="Send" />
</form>
