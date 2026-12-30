<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLFieldsetAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { Density } from "../density/density.js";
	import type { FormRhythm } from "../field-group/form-rhythm.js";
	import type { FieldOrientation } from "../field/context.svelte.js";

	export type FieldsetRootProps = WithElementRef<Omit<HTMLFieldsetAttributes, "children">, HTMLFieldSetElement> & {
		/**
		 * `group` (default): several controls that answer one question (a date
		 * range, an address, a list of checkboxes); the legend reads as a label.
		 * `section`: a headed part of a long form; the legend holds a heading.
		 */
		variant?: "group" | "section";
		/**
		 * `section` only: the level of the heading inside the legend. Default 2, and 3
		 * inside a Dialog or Sheet, whose title is the level 2.
		 */
		headingLevel?: 2 | 3 | 4 | 5 | 6;
		/**
		 * `section` only: how the heading looks. `title`: a section title, the default on
		 * a page. `caps`: capitals with a line to the column's edge, one rank below a
		 * dialog's title and the default inside a Dialog or Sheet. `lead`: a size between
		 * a label and a section title, in sentence case, without a line.
		 */
		heading?: "title" | "caps" | "lead";
		/** Default orientation for every Field inside. */
		orientation?: FieldOrientation;
		/** Native: disables every native control inside; non-native controls read it through the field context. */
		disabled?: boolean;
		/** The group needs an answer: said after the legend, not drawn (a form marks what is optional). The Fields inside keep their own `required`. */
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
		/**
		 * The pitch of the fields inside, frame to next label: `auto`, `dense`, `tight`,
		 * `snug`, `regular` or `roomy`. Default: the nearest scope's, the app's `formRhythm`
		 * else `auto` (at most tight in a `compact` density).
		 */
		rhythm?: FormRhythm;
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
	import { onDestroy, untrack } from "svelte";
	import { cn } from "../../../utils.js";
	import { densityAttrs } from "../density/density.js";
	import { formRhythmAttrs } from "../field-group/form-rhythm.js";
	import { useAurora } from "../_shared/aurora-context.js";
	import { formHasSummary } from "../field-messages/jump.js";
	import { errorState, provideFieldDefaults, setFieldGroup } from "../field/context.svelte.js";
	import { inDialogContent } from "../dialog/context.js";
	import { setFieldsetContext, type FieldsetContext } from "./context.js";
	import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
	import "../field-group/form-rhythm.css";
	import "./fieldset.css";

	let {
		ref = $bindable(null),
		class: className,
		variant = "group",
		headingLevel,
		heading,
		orientation,
		disabled = false,
		required = false,
		invalid: invalidProp = false,
		description,
		error,
		errorKey,
		density,
		rhythm,
		children,
		...rest
	}: FieldsetRootProps = $props();

	const aurora = useAurora();
	// In a Dialog or a Sheet: their title is one rank above.
	const titled = inDialogContent();
	const look = $derived(heading ?? (titled ? "caps" : "title"));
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

	// A Legend renders the line after itself; without one the root renders it
	// after its children. On the server the Legend registers before that point.
	let hasLegend = $state(false);
	const ctx: FieldsetContext = {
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
			return headingLevel ?? (titled ? 3 : 2);
		},
		get heading() {
			return look;
		},
		get invalid() {
			return invalid;
		},
		get saysError() {
			return errorShown;
		},
		get required() {
			return required;
		},
		line,
		legend() {
			untrack(() => (hasLegend = true));
			// Runs in the Legend's init, so this is the Legend's teardown: the Root
			// renders the line again once the Legend is gone.
			onDestroy(() => (hasLegend = false));
		},
	};
	setFieldsetContext(ctx);

	const describedBy = $derived(
		[description && descriptionId, errorShown && errorId, rest["aria-describedby"]].filter(Boolean).join(" ") ||
			undefined,
	);
</script>

{#snippet line()}
	<!-- The group's own line, read before its parts. -->
	<div data-slot="fieldset-line" data-empty={description || errors.messages.length ? undefined : ""}>
		{#if typeof description === "string"}
			<p id={descriptionId} data-slot="fieldset-description" class="max-w-(--au-field-line-width,60ch) text-ink-500 text-pretty {variant === 'section' ? 'text-body' : 'text-meta'}">
				{description}
			</p>
		{:else if description}
			<div id={descriptionId} data-slot="fieldset-description" class="max-w-(--au-field-line-width,60ch) text-ink-500 text-pretty {variant === 'section' ? 'text-body' : 'text-meta'}">
				{@render description()}
			</div>
		{/if}
		<div
			id={errorShown ? errorId : undefined}
			aria-live={summaryOwned ? "off" : "polite"}
			data-slot="fieldset-error-live"
		>
			{#each errors.messages as message, i (i)}
				<p data-slot="fieldset-error" class="flex max-w-(--au-field-line-width,60ch) items-start gap-1.5 text-meta text-severity-critical-text">
					<CircleAlertIcon class="mt-px size-3.5 flex-none" aria-hidden="true" /><span class="text-balance">{message}</span>
				</p>
			{/each}
		</div>
	</div>
{/snippet}

<fieldset
	bind:this={ref}
	data-slot="fieldset"
	data-variant={variant}
	data-heading={variant === "section" ? look : undefined}
	data-invalid={invalid ? "" : undefined}
	data-disabled={disabled ? "" : undefined}
	data-required={required ? "" : undefined}
	{disabled}
	class={cn(variant === "section" && "fieldset-section", className)}
	{...densityAttrs(density)}
	{...formRhythmAttrs(rhythm)}
	data-app-form-rhythm={aurora.formRhythm}
	{...rest}
	{id}
	aria-describedby={describedBy}
	oninput={(e) => {
		rest.oninput?.(e);
		errors.dismiss();
	}}
>
	{@render children()}
	{#if !hasLegend}{@render line()}{/if}
</fieldset>
