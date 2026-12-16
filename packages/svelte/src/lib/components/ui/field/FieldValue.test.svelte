<script lang="ts">
	// Harness for field-value.test.ts: one Input or Textarea in a form, its
	// bound value readable from outside. `oneway` passes the value without a
	// binding, as a caller does that listens with `onValueChange`.
	import { untrack } from "svelte";
	import Input from "../input/input.svelte";
	import Textarea from "../textarea/textarea.svelte";

	let {
		kind = "input",
		initial,
		oneway = false,
		upper = false,
		onValueChange,
		onBound,
		...rest
	}: {
		kind?: "input" | "textarea";
		initial?: string | number | null;
		oneway?: boolean;
		/** The one-way caller writes back in capitals. */
		upper?: boolean;
		onValueChange?: (value: string) => void;
		/** The bound value as a caller reads it inside `onValueChange`. */
		onBound?: (value: string | number | null | undefined) => void;
		[key: string]: unknown;
	} = $props();
	let v = $state<string | number | null | undefined>(untrack(() => initial));
	let text = $derived(v as string | null | undefined);
	const heard = (next: string) => {
		onValueChange?.(next);
		onBound?.(v);
		if (oneway) v = upper ? next.toUpperCase() : next;
	};
</script>

<form>
	{#if kind === "textarea"}
		{#if oneway}
			<Textarea value={text} onValueChange={heard} {...rest} />
		{:else}
			<Textarea bind:value={() => text, (next) => (v = next)} onValueChange={heard} {...rest} />
		{/if}
	{:else if oneway}
		<Input value={v} onValueChange={heard} {...rest} />
	{:else}
		<Input bind:value={v} onValueChange={heard} {...rest} />
	{/if}
</form>
<!-- Not an <output>: a form reset empties that one too. -->
<p data-bound>{JSON.stringify(v ?? null)}</p>
