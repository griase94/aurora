<script lang="ts">
	// Test harness (not exported): one Fieldset in either variant, under an app's words or none.
	import { provideAurora } from "../_shared/aurora-context.js";
	import * as Fieldset from "./index.js";

	let { variant, required, word }: { variant?: "group" | "section"; required?: boolean; word?: string } = $props();
	provideAurora(() => ({ messages: word ? { field: { required: word } } : {} }));
</script>

<Fieldset.Root {variant} {required}><Fieldset.Legend>Days</Fieldset.Legend></Fieldset.Root>
