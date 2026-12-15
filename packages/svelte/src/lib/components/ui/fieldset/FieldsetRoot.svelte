<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLFieldsetAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { Density } from "../density/density.js";
	import type { FieldOrientation } from "../field/context.svelte.js";

	export type FieldsetRootProps = WithElementRef<Omit<HTMLFieldsetAttributes, "children">, HTMLFieldSetElement> & {
		/**
		 * `group` (default): several controls that answer one question (a date
		 * range, an address, a list of checkboxes); the legend reads as a label.
		 * `section`: a headed part of a long form; the legend holds a heading.
		 */
		variant?: "group" | "section";
		/** `section` only: the level of the heading inside the legend. Default 2. */
		headingLevel?: 2 | 3 | 4 | 5 | 6;
		/** Default orientation for every Field inside. */
		orientation?: FieldOrientation;
		/** Native: disables every native control inside; non-native controls read it through the field context. */
		disabled?: boolean;
		required?: boolean;
		invalid?: boolean;
		/** Quiet help under the legend; a snippet for rich content. */
		description?: string | Snippet;
		/** A message about the group as a whole ("Choose at least one day"); a list renders one line per entry. */
		error?: string | readonly string[] | null;
		/** The identity of the answer that carries `error`: a stepped-back error returns when a new answer arrives. */
		errorKey?: unknown;
		/** Spacing scope for what is inside; default from the context. */
		density?: Density;
		/** The `Fieldset.Legend` and the Fields. */
		children: Snippet;
	};
</script>

<!--
@component
A native `<fieldset>` without a box: several controls that answer one question (`group`), or a
headed section of a long form (`section`). Hands `orientation` and `disabled` to every Field
inside; its description and error sit under the Legend and describe the group.
-->
<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "../../../utils.js";
	import { densityAttrs } from "../density/density.js";
	import { formHasSummary } from "../field-messages/jump.js";
	import { errorState, provideFieldDefaults, setFieldGroup } from "../field/context.svelte.js";
	import { setFieldsetContext } from "./context.js";
	import "./fieldset.css";

	let {
		ref = $bindable(null),
		class: className,
		variant = "group",
		headingLevel = 2,
		orientation,
		disabled = false,
		required = false,
		invalid: invalidProp = false,
		description,
		error,
		errorKey,
		density,
		children,
		...rest
	}: FieldsetRootProps = $props();

	const uid = $props.id();
	const id = $derived(rest.id ?? uid);
	const descriptionId = `${uid}-description`;
	const errorId = `${uid}-error`;

	const errors = errorState(
		() => error,
		() => errorKey,
	);
	const errorShown = $derived(errors.messages.length > 0);
	const invalid = $derived(invalidProp || errorShown);

	let invalidCount = $state(0);
	setFieldGroup({
		invalid() {
			untrack(() => invalidCount++);
			return () => untrack(() => invalidCount--);
		},
	});
	provideFieldDefaults(() => ({ orientation, disabled }));

	const summaryOwned = $derived(formHasSummary(ref));

	setFieldsetContext({
		get id() {
			return id;
		},
		get variant() {
			return variant;
		},
		get invalidCount() {
			return invalidCount;
		},
		get headingLevel() {
			return headingLevel;
		},
		get invalid() {
			return invalid;
		},
		get description() {
			return description;
		},
		descriptionId,
		errorId,
		get messages() {
			return errors.messages;
		},
		get summaryOwned() {
			return summaryOwned;
		},
	});

	const describedBy = $derived(
		[description && descriptionId, errorShown && errorId, rest["aria-describedby"]].filter(Boolean).join(" ") ||
			undefined,
	);
</script>

<fieldset
	bind:this={ref}
	data-slot="fieldset"
	data-variant={variant}
	data-invalid={invalid ? "" : undefined}
	data-disabled={disabled ? "" : undefined}
	data-required={required ? "" : undefined}
	{disabled}
	class={cn(className)}
	{...densityAttrs(density)}
	{...rest}
	{id}
	aria-describedby={describedBy}
	oninput={(e) => {
		rest.oninput?.(e);
		errors.dismiss();
	}}
>
	{@render children()}
</fieldset>
