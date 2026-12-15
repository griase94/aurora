<script lang="ts">
	/**
	 * Input — the Kit text field. Wears FIELD_CLASS, the ONE field baseline.
	 *
	 * This used to ship the shadcn default — `h-8 rounded-lg
	 * border-input … focus-visible:ring-3`. That put a second, contradicting
	 * baseline into the app: 33 callsites inherited a 32px control that
	 * disagreed with FIELD_CLASS on height, radius, border token AND ring width,
	 * and not one of them overrode it. MemberDialog stacked h-8 inputs against
	 * h-11 DateFields and an h-9 select in a single dialog because of it.
	 *
	 * The `file:` utilities stay — a file input still needs its button styled —
	 * and the aria-invalid/disabled states keep the Kit's own tokens.
	 */
	import type { HTMLInputAttributes, HTMLInputTypeAttribute } from "svelte/elements";
	import { cn, type WithElementRef } from "../../../utils.js";
	import { FIELD_CLASS } from "../field-class/index.js";
	import { nativeOwn, useFieldControl } from "../field/context.svelte.js";

	type InputType = Exclude<HTMLInputTypeAttribute, "file">;

	type Props = WithElementRef<
		Omit<HTMLInputAttributes, "type"> &
			({ type: "file"; files?: FileList } | {
				/**
				 * Any HTML input type. `file` goes with `files` (the picked FileList);
				 * every other type goes with `value`.
				 */
				type?: InputType;
				files?: undefined;
			})
	>;

	let {
		ref = $bindable(null),
		value = $bindable(),
		type,
		files = $bindable(),
		class: className,
		"data-slot": dataSlot = "input",
		...restProps
	}: Props = $props();

	// Inside a Field: id, name, required, disabled and the describedby and
	// invalid wiring come from the field; a prop set here wins.
	const field = useFieldControl(() => nativeOwn(restProps));

	// Placeholder, invalid (edge + icon), read-only, disabled and autofill all
	// live in FIELD_CLASS, so a raw `<input class={FIELD_CLASS}>` gets the same
	// states as this component.
	const BASE = cn(
		FIELD_CLASS,
		"min-w-0 transition-colors",
		// A file input keeps its button chrome.
		"file:h-6 file:inline-flex file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground"
	);
</script>

{#if type === "file"}
	<input
		bind:this={ref}
		data-slot={dataSlot}
		class={cn(BASE, className)}
		type="file"
		bind:files
		bind:value
		{...restProps}
		{...field.attrs}
	/>
{:else}
	<input
		bind:this={ref}
		data-slot={dataSlot}
		class={cn(BASE, className)}
		{type}
		bind:value
		{...restProps}
		{...field.attrs}
	/>
{/if}
