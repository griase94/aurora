<script lang="ts">
	// One form, every kind of field, each with words of its own for an empty press.
	import { DateField } from "../date-field/index.js";
	import { EmailField } from "../email-field/index.js";
	import * as Field from "../field/index.js";
	import { FieldGroup } from "../field-group/index.js";
	import { IbanField } from "../iban-field/index.js";
	import { Input } from "../input/index.js";
	import { MoneyField } from "../money-field/index.js";
	import { RadioGroup } from "../radio-group/index.js";

	const items = [
		{ value: "card", label: "Card" },
		{ value: "cash", label: "Cash" }
	];
</script>

<form>
	<Field.Root required requiredMessage="Which street?">
		<Field.Label>Street</Field.Label>
		<Input />
	</Field.Root>
	<FieldGroup label="Purpose" for="purpose" requiredMessage="What was it for?">
		{#snippet children({ describedBy })}<Input id="purpose" required aria-describedby={describedBy} />{/snippet}
	</FieldGroup>
	<MoneyField id="amount" name="amount" label="Amount" required requiredMessage="How much was it?" />
	<FieldGroup label="Deposit" for="deposit" requiredMessage="How much is the deposit?">
		{#snippet children({ describedBy })}<MoneyField id="deposit" name="deposit" required {describedBy} />{/snippet}
	</FieldGroup>
	<FieldGroup label="Refund" for="refund" requiredMessage="Not this one.">
		{#snippet children({ describedBy })}
			<MoneyField id="refund" name="refund" required requiredMessage="How much comes back?" {describedBy} />
		{/snippet}
	</FieldGroup>
	<DateField id="day" name="day" label="Day" required requiredMessage="On which day?" />
	<DateField id="masked" name="masked" label="Masked" engine="mask" required requiredMessage="Until which day?" />
	<IbanField id="iban" name="iban" label="IBAN" required requiredMessage="Which account?" />
	<EmailField id="email" name="email" label="Email" required requiredMessage="Where do we write to?" />
	<Field.Root required requiredMessage="Who paid?">
		<Field.Label>Paid by</Field.Label>
		<RadioGroup {items} />
	</Field.Root>
	<Field.Root required>
		<Field.Label>City</Field.Label>
		<Input />
	</Field.Root>
	<button type="submit">Send</button>
</form>
