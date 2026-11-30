<script lang="ts">
	// Harness: FormGateLine under the German product pack, the way the app
	// provides it at its root.
	import { FieldMessagesProvider } from '../field-messages/index.js';
	import { fieldMessagesDe } from '../../../locales/de/field-messages.js';
	import FormGateLine, { type FormGateLineProps } from './FormGateLine.svelte';

	let props: FormGateLineProps = $props();
</script>

<FieldMessagesProvider messages={fieldMessagesDe}>
	<FormGateLine {...props} />
</FieldMessagesProvider>
