<script lang="ts">
	// Test harness (not exported): a Fieldset under an app that names a form
	// rhythm, as in a dialog: the context reaches it, the root element may not.
	import { AuroraRoot } from "../aurora-root/index.js";
	import type { FormRhythm } from "../field-group/form-rhythm.js";
	import * as Fieldset from "./index.js";

	let { app, own }: { app?: FormRhythm; own?: FormRhythm } = $props();
</script>

<AuroraRoot formRhythm={app}>
	<Fieldset.Root rhythm={own}><Fieldset.Legend>Address</Fieldset.Legend></Fieldset.Root>
</AuroraRoot>
