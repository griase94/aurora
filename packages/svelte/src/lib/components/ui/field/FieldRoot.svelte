<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { FieldWidth } from "../_shared/control-size.js";
	import type { FieldOrientation } from "./context.svelte.js";

	export type FieldRootProps = WithElementRef<Omit<HTMLAttributes<HTMLDivElement>, "children">, HTMLDivElement> & {
		/**
		 * The control's id; generated when absent. Set a custom id here, not on
		 * the control: the label is written before the control.
		 */
		for?: string;
		/** Form name handed to the control. */
		name?: string;
		required?: boolean;
		/** What an empty press says under this field, in the form's own words ("Which street?"), in a form with a submit guard. Default: the shared sentence, `smartFieldMessages.required`, or the control's own. */
		requiredMessage?: string;
		/** Also inherited from the nearest Fieldset or `provideFieldDefaults`; a disabled one above wins over `false` here. */
		disabled?: boolean;
		readonly?: boolean;
		/** Invalid without a message of its own (the message is on the enclosing Fieldset, say). */
		invalid?: boolean;
		/** Quiet help under the control; a snippet for rich content (a link). */
		description?: string | Snippet;
		/** The description stays while an error shows, which then stands below it: for one that says how to fill the field in (password rules). Default: what `AuroraRoot keepHint` says, else the error takes its place. */
		keepDescription?: boolean;
		/** The message; a list renders one line per entry. Non-empty makes the field invalid. */
		error?: string | readonly string[] | null;
		/**
		 * The identity of the answer that carries `error` (with SvelteKit
		 * `use:enhance`, pass `page.form`): an error the person stepped back by
		 * editing comes back when a new answer arrives, even with the same words.
		 */
		errorKey?: unknown;
		/**
		 * False for a one-value widget a `<label for>` cannot name (a radio
		 * group, a segmented control): the label renders as text with an id and
		 * the control is named by `aria-labelledby`. Default true. A control
		 * that joins as one (RadioGroup) switches the Field to this by itself.
		 */
		labelable?: boolean;
		/**
		 * Label above (`vertical`) or beside (`horizontal`) the control. `auto`:
		 * above while the field is narrower than 34rem, beside from there.
		 * Default: the nearest defaults, else `vertical`.
		 */
		orientation?: FieldOrientation;
		/** Content-type width of the control: `xs` 6rem, `sm` 10rem, `md` 20rem, `lg` 28rem, `full` 100 % (default); sets `--au-field-width`. */
		width?: FieldWidth;
		/** Show the word "optional" after the label. Required draws nothing. */
		optional?: boolean;
		/** The `Field.Label` and one control. */
		children: Snippet;
	};
</script>

<!--
@component
One control with its label, description and error, wired by the field: the control joins through
`useFieldControl` and gets its id, name, `aria-describedby`, `aria-invalid`, `required` and `disabled`
without the caller writing one of them. Everything an attribute depends on is a prop of this root, so
the server HTML is already wired.
-->
<script lang="ts">
	import { onDestroy, untrack } from "svelte";
	import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
	import { cn } from "../../../utils.js";
	import { useAurora } from "../_shared/aurora-context.js";
	import { fieldRefusal } from "../_shared/field-refusal.svelte.js";
	import { fieldWidthKnob } from "../_shared/control-size.js";
	import { guardProblem } from "../_shared/guard-problem.svelte.js";
	import { formHasSummary } from "../field-messages/jump.js";
	import {
		errorState,
		getFieldGroup,
		readDefaults,
		setFieldContext,
		warnFieldOnce,
		type FieldControlAttrs,
	} from "./context.svelte.js";
	import "../field-group/form-rhythm.css";
	import "./field.css";

	let {
		ref = $bindable(null),
		class: className,
		for: forId,
		name,
		required = false,
		requiredMessage,
		disabled,
		readonly = false,
		invalid: invalidProp = false,
		description,
		keepDescription,
		error,
		errorKey,
		labelable = true,
		orientation,
		width,
		optional = false,
		children,
		...rest
	}: FieldRootProps = $props();

	const uid = $props.id();
	const controlId = $derived(forId ?? `${uid}-control`);
	const labelId = `${uid}-label`;
	const descriptionId = `${uid}-description`;
	const errorId = `${uid}-error`;
	const refusalId = `${uid}-refusal`;

	const defaults = readDefaults();
	const aurora = useAurora();
	const errors = errorState(
		() => error,
		() => errorKey,
	);

	/** The submit guard's word about the native control inside; the caller's error goes first, unless the word answers what the person just did. */
	const guard = guardProblem(() => ref, { answered: () => errors.dismiss() });
	/** Why the control inside refused a key, or changed a value. */
	const refusal = fieldRefusal(() => ref);

	const resolvedOrientation = $derived(orientation ?? defaults().orientation ?? "vertical");
	// A disabled Fieldset disables every control natively, so it wins over `disabled={false}`.
	const resolvedDisabled = $derived(!!(disabled || defaults().disabled));
	const errorShown = $derived(errors.messages.length > 0);
	const problem = $derived(errorShown ? null : guard.message);
	const failing = $derived(errorShown || problem !== null);
	const invalid = $derived(invalidProp || failing);
	// No error: the field stays valid, and what makes it invalid goes first.
	const refused = $derived(failing ? null : refusal.reason);
	// The app's word is about an error: a refused key comes while someone types, and a
	// row for it would move what stands below.
	const keeps = $derived(keepDescription ?? (failing && !!aurora.keepHint));
	const descriptionShown = $derived(!!description && ((!failing && refused === null) || keeps));
	const lineEmpty = $derived(!descriptionShown && !failing && refused === null);

	// The controls that joined, in order; the first holds the slot. A later
	// one (an outro swap) takes it when the holder is destroyed.
	let controls = $state.raw<{ focus?: () => (() => void) | undefined; labelable: boolean }[]>([]);
	// A control a label cannot name (a radio group's fieldset) makes the
	// label name it by id, even under a root left at the default.
	const named = $derived(labelable && (controls[0]?.labelable ?? true));

	const attrs = $derived<FieldControlAttrs>({
		id: controlId,
		name,
		required: named ? required || undefined : undefined,
		"aria-required": !named && required ? "true" : undefined,
		disabled: resolvedDisabled || undefined,
		readonly: readonly || undefined,
		"aria-invalid": invalid ? "true" : undefined,
		"aria-describedby":
			[descriptionShown && descriptionId, failing && errorId, refused !== null && refusalId]
				.filter(Boolean)
				.join(" ") || undefined,
		"aria-labelledby": named ? undefined : labelId,
	});

	// How many labels are rendered. Read through a function, not a derived: the
	// server would keep a derived's first answer.
	let labels = $state(0);
	const renderedLabelId = () => (labels > 0 ? labelId : undefined);

	setFieldContext({
		get controlId() {
			return controlId;
		},
		labelId,
		get renderedLabelId() {
			return renderedLabelId();
		},
		addLabel() {
			untrack(() => (labels += 1));
			return () => (labels -= 1);
		},
		get labelable() {
			return named;
		},
		get optional() {
			return optional;
		},
		get attrs() {
			return attrs;
		},
		get invalid() {
			return invalid;
		},
		get disabled() {
			return resolvedDisabled;
		},
		get required() {
			return required;
		},
		get readonly() {
			return readonly;
		},
		get orientation() {
			return resolvedOrientation;
		},
		get width() {
			return width ?? "full";
		},
		join(own, focus, controlLabelable = labelable) {
			const me = { focus, labelable: controlLabelable };
			untrack(() => {
				if (controls.length) warnFieldOnce("Field holds two controls; use a Fieldset");
				controls = [...controls, me];
				const id = own().id;
				if (id != null && id !== controlId) warnFieldOnce("Field: set the control's id on Field.Root `for`");
				if (controlLabelable && !labelable)
					warnFieldOnce("Field: the control's `labelable` differs from Field.Root `labelable`");
			});
			onDestroy(() => (controls = controls.filter((c) => c !== me)));
			const active = () => controls[0] === me;
			// The control's own value when it set one (false too), else the Field's.
			const flag = (key: string, fieldValue: boolean) => {
				const v = own()[key];
				return v != null ? v === true || v === "true" : active() && fieldValue;
			};
			return {
				get active() {
					return active();
				},
				get attrs() {
					if (!active()) return undefined;
					const o = own();
					const out: Record<string, unknown> = { ...attrs };
					for (const k in out) if (o[k] != null) out[k] = o[k];
					out["aria-describedby"] =
						[o["aria-describedby"], attrs["aria-describedby"]].filter(Boolean).join(" ") || undefined;
					return out as FieldControlAttrs;
				},
				get invalid() {
					return flag("aria-invalid", invalid);
				},
				get disabled() {
					return flag("disabled", resolvedDisabled);
				},
				get readonly() {
					return flag("readonly", readonly);
				},
				get required() {
					return flag("required", required);
				},
				get labelId() {
					return active() ? renderedLabelId() : undefined;
				},
			};
		},
		focusControl() {
			const focus = controls[0]?.focus?.();
			if (focus) focus();
			else if (ref) ref.querySelector<HTMLElement>(`[id="${CSS.escape(controlId)}"]`)?.focus();
		},
	});

	// A Fieldset counts the invalid Fields inside it (client state).
	const group = getFieldGroup();
	$effect(() => {
		if (group && invalid) return group.invalid();
	});

	const summaryOwned = $derived(formHasSummary(ref));
	const knob = $derived(fieldWidthKnob(width));
	const style = $derived(
		[knob && `--au-field-width: ${knob}`, rest.style]
			.filter(Boolean)
			.join("; ") || undefined,
	);
</script>

{#snippet sentence(message: string)}
	<p data-slot="field-error" class="flex max-w-(--au-field-line-width,60ch) items-start gap-1.5 text-meta text-severity-critical-text">
		<CircleAlertIcon data-slot="field-error-icon" class="field-error-icon mt-px size-3.5 flex-none" aria-hidden="true" /><span
			class="text-balance">{message}</span
		>
	</p>
{/snippet}

<div
	bind:this={ref}
	data-slot="field"
	data-line={lineEmpty ? "empty" : "text"}
	data-hint={description ? "" : undefined}
	data-orientation={resolvedOrientation}
	data-width={width ?? "full"}
	data-invalid={invalid ? "" : undefined}
	data-disabled={resolvedDisabled ? "" : undefined}
	data-required={required ? "" : undefined}
	data-required-message={requiredMessage || undefined}
	data-readonly={readonly ? "" : undefined}
	class={cn(className)}
	{...rest}
	{style}
	oninput={(e) => {
		rest.oninput?.(e);
		// The server's error steps back on the next edit.
		errors.dismiss();
	}}
>
	{@render children()}
	<div data-slot="field-line" data-empty={lineEmpty ? "" : undefined}>
		{#if descriptionShown && typeof description === "string"}
			<p
				id={descriptionId}
				data-slot="field-description"
				class="max-w-(--au-field-line-width,60ch) text-meta text-ink-500 {description.length <= 100 ? 'text-balance' : 'text-pretty'}"
			>
				{description}
			</p>
		{:else if descriptionShown && typeof description === "function"}
			<div id={descriptionId} data-slot="field-description" class="max-w-(--au-field-line-width,60ch) text-meta text-ink-500 text-pretty">
				{@render description()}
			</div>
		{/if}
		<!-- Always mounted, so a message that appears after hydration is announced;
		     quiet when the form's ErrorSummary speaks for every field. -->
		<div
			id={errorShown ? errorId : undefined}
			aria-live={summaryOwned ? "off" : "polite"}
			data-slot="field-error-live"
		>
			{#each errors.messages as message, i (i)}
				{@render sentence(message)}
			{/each}
		</div>
		<!-- Outside the live region: the guard, or the control, has already spoken this sentence. -->
		{#if problem !== null}
			<div id={errorId} data-slot="field-problem" class="field-problem">{@render sentence(problem)}</div>
		{:else if refused !== null}
			<p id={refusalId} data-slot="field-refusal" class="max-w-(--au-field-line-width,60ch) text-meta text-balance text-ink-700">
				{refused}
			</p>
		{/if}
	</div>
</div>
