<script lang="ts">
	/**
	 * Internal: hands a field the PAIR's shared line instead of its
	 * FieldGroup's. Rendered inside the FieldGroup's children snippet, so its
	 * context is the nearest one the field sees.
	 */
	import type { Snippet } from 'svelte';
	import { setFieldLineHost, type FieldLineHost } from '../field-group/field-line.js';

	let { host, children }: { host: FieldLineHost; children: Snippet } = $props();
	// svelte-ignore state_referenced_locally
	setFieldLineHost(host);
</script>

{@render children()}
