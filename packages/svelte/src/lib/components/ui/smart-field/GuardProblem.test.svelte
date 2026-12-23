<script lang="ts">
	// A form the way an app writes one: one smart field installs the guard, the
	// other controls are native ones in each of their surroundings.
	import { CheckboxRow } from "../checkbox/index.js";
	import * as Field from "../field/index.js";
	import { Input } from "../input/index.js";
	import { RadioGroup } from "../radio-group/index.js";

	let { serverError }: { serverError?: string } = $props();
</script>

<form>
	<Field.Root required error={serverError} description="As on the letterbox">
		<Field.Label>Street</Field.Label>
		<Input />
	</Field.Root>
	<CheckboxRow label="I agree" required />
	<Field.Root>
		<Field.Label>Privacy</Field.Label>
		<CheckboxRow label="I have read it" required />
	</Field.Root>
	<RadioGroup
		label="Paid by"
		required
		items={[
			{ value: "card", label: "Card" },
			{ value: "cash", label: "Cash" }
		]}
	/>
	<button type="submit">Send</button>
</form>
