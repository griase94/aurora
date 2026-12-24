<script lang="ts">
	/** Test host: one Stepper that a caller drives, with its value beside it. */
	import { provideAurora } from "../_shared/aurora-context.js";
	import type { MessagePack } from "../../../locales/types.js";
	import Stepper from "./Stepper.svelte";
	import type { StepState } from "./steps.js";

	interface Row {
		value: string;
		label: string;
		state?: StepState;
		word?: string;
		href?: string;
		disabled?: boolean | string;
	}

	let {
		rows,
		value = null,
		locale = "en",
		pack,
		refuse = false,
		body = false,
		onValueChange,
		...props
	}: {
		rows: Row[];
		value?: string | null;
		locale?: string;
		pack?: MessagePack;
		refuse?: boolean;
		body?: boolean;
		onValueChange?: (value: string | null) => void;
		interactive?: boolean;
		reach?: "done" | "all";
		layout?: "rail" | "bar";
	} = $props();

	provideAurora(() => ({ locale, messages: pack }));
	// svelte-ignore state_referenced_locally -- the caller's first value
	let held = $state(value);
</script>

{#snippet item(row: Row)}<p>body of {row.label}</p>{/snippet}

<Stepper
	aria-label="Closing March"
	items={rows}
	getState={(r) => r.state}
	getStateLabel={(r) => r.word}
	getHref={(r) => r.href}
	bind:value={() => held, (next) => (held = refuse ? held : next)}
	{onValueChange}
	item={body ? item : undefined}
	{...props}
/>
<output data-testid="held">{held}</output>
