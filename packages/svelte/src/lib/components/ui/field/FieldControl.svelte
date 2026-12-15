<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { FieldControlAttrs } from "./context.svelte.js";

	export type FieldControlProps = {
		/** Renders the control; spread `props` on its native element. */
		children: Snippet<[{ props: FieldControlAttrs }]>;
	};
</script>

<!--
@component
For a control that does not read the field's context (a third-party input): it receives the
field's attributes as `props` and spreads them on its native element. Renders no element of its own.
-->
<script lang="ts">
	import { useFieldControl } from "./context.svelte.js";

	let { children }: FieldControlProps = $props();

	const field = useFieldControl(() => ({}));
</script>

{@render children({ props: field.attrs })}
