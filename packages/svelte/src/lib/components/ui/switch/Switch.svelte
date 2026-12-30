<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLInputAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { ControlSize } from "../_shared/control-size.js";
	import type { SwitchMessages } from "./messages.js";
	import type { SwitchThumbGlyph } from "./thumb-glyph.js";

	export type SwitchProps = WithElementRef<
		Omit<HTMLInputAttributes, "type" | "checked" | "size" | "value" | "children" | "role" | "readonly">,
		HTMLInputElement
	> & {
		/**
		 * On or off. With `pending`, bind it (`bind:checked` or a function
		 * binding) so a revert reaches the switch: a one-way `checked={x}` that
		 * is set back to the value it already had pushes no update.
		 */
		checked?: boolean;
		/** Called after the person turned the switch, with the state it now has. */
		onCheckedChange?: (checked: boolean) => void;
		/** The visible label. Without it, name the switch with `aria-label` or `aria-labelledby`. */
		children?: Snippet;
		/** One line under the label, linked as the description. */
		description?: string;
		/** `inline` (switch, then label) or `row` (label at the start, switch at the end, full width: settings lists). */
		layout?: "inline" | "row";
		/** Show the state as text ("On"/"Off") beside the track. */
		stateLabel?: boolean;
		/**
		 * A save is in flight: the thumb shows a spinner, the switch stays
		 * focusable and ignores activation (`aria-busy`). A write of the old
		 * value while pending (or as pending ends) is a refusal: the thumb
		 * travels back with a small shake. Bind `checked` when you use it.
		 */
		pending?: boolean;
		/** Submitted under `name` while off (the native checkbox submits nothing then); default none. */
		uncheckedValue?: string;
		/** Submitted while on; default `"on"`. */
		value?: string;
		/** Shows the state, cannot be changed, stays focusable and is submitted (`aria-readonly`). */
		readonly?: boolean;
		/** Marks the switch invalid: a required switch left off at submit. */
		invalid?: boolean;
		/** The control's scale; default `md`. */
		size?: ControlSize;
		/** Overrides the component's own words. */
		messages?: Partial<SwitchMessages>;
		/**
		 * What tells on from off besides colour: `check` (a check on the thumb
		 * while on), `plain` (position and colour only) or `marks` (I and O in
		 * the track). Unset, the context's `switchThumbGlyph` applies, else `check`.
		 */
		thumbGlyph?: SwitchThumbGlyph;
	};
</script>

<script lang="ts">
	/**
	 * @component
	 * Switch: an on/off setting that applies at once. A native checkbox with
	 * `role="switch"` carries focus, keyboard and the form value; the track and
	 * thumb are drawn over it. Inside a Field it takes the Field's id, name,
	 * description and error.
	 */
	import { getContext, untrack } from "svelte";
	import { announce } from "../../../a11y/announce.js";
	import { refuse } from "../../../motion/refuse.js";
	import { resolveControlSize } from "../_shared/control-size.js";
	import { onFormReset } from "../_shared/form-reset.js";
	import { useWords } from "../_shared/words.js";
	import { joinField } from "../field/join.js";
	import { switchMessagesEn } from "./messages.js";
	import { SWITCH_THUMB_GLYPH } from "./thumb-glyph.js";
	import "./switch.css";

	let {
		ref = $bindable(null),
		class: className,
		checked = $bindable(false),
		onCheckedChange,
		children,
		description,
		layout = "inline",
		stateLabel = false,
		pending = false,
		uncheckedValue,
		value,
		name,
		form,
		required,
		disabled,
		readonly,
		invalid,
		size,
		messages,
		thumbGlyph,
		...rest
	}: SwitchProps = $props();

	const words = useWords("switch", switchMessagesEn, () => messages);
	// The app-wide look, read by the context's well-known key (as useWords
	// reads the words) so the switch does not pull in the whole context.
	type Looks = { readonly switchThumbGlyph?: SwitchThumbGlyph } | undefined;
	const aurora = getContext<Looks>(Symbol.for("aurora.context"));
	const glyph = $derived(
		thumbGlyph ??
			(aurora ?? (globalThis as { [k: symbol]: Looks })[Symbol.for("aurora.fallback")])?.switchThumbGlyph ??
			SWITCH_THUMB_GLYPH,
	);
	const t = $derived(words());
	const uid = $props.id();
	const descId = `${uid}-d`;
	const labelId = `${uid}-l`;
	const initial = checked;

	// Inside a Field: id, name, required, disabled, readonly and the
	// describedby and invalid wiring come from the field; a prop set here wins.
	const describedBy = $derived(
		[description && descId, rest["aria-describedby"]].filter(Boolean).join(" ") || undefined,
	);
	const field = joinField(() => ({
		...rest,
		name,
		required,
		disabled,
		readonly,
		"aria-invalid": invalid,
		"aria-describedby": describedBy,
	}));
	// The description stands inside the wrapping label, so the label alone would
	// read it as part of the name: the name points at the label texts instead.
	const fieldLabelId = getContext<{ labelId: string } | undefined>(Symbol.for("aurora.field"))?.labelId;
	const labelledBy = $derived(
		rest["aria-labelledby"] ??
			(description && !rest["aria-label"]
				? [field?.active && fieldLabelId, children && labelId].filter(Boolean).join(" ") || undefined
				: undefined),
	);
	const off = $derived(field ? field.disabled : !!disabled);
	const locked = $derived(field ? field.readonly : !!readonly);
	const bad = $derived(field ? field.invalid : !!invalid);
	const fa = $derived(field?.attrs);
	const sz = $derived(resolveControlSize(size));

	// The value the person last chose; a caller write of the other value while
	// pending (or as pending ends) is a refusal.
	let chosen: boolean | undefined;
	// `pending` at mount is the initial state, not a save that started.
	let wasPending = untrack(() => pending);
	let refusals = $state(0);

	$effect.pre(() => {
		const c = checked;
		const p = pending;
		untrack(() => {
			if (chosen !== undefined && c !== chosen && (p || wasPending)) {
				chosen = undefined;
				refusals++;
			} else if (wasPending && !p) chosen = undefined;
			if (p && !wasPending) announce(t.pending, { from: ref ?? undefined });
			wasPending = p;
		});
	});

	$effect(() => {
		const owner = ref?.form;
		if (!owner) return;
		// The browser has cleared the input by then, and a caller that wrote
		// `checked` in its own reset listener keeps it.
		return onFormReset(
			owner,
			() => checked,
			(before) => {
				if (checked === before) checked = initial;
				if (ref) ref.checked = checked;
			},
		);
	});

	const blocked = () => pending || locked;

	function change(e: Event & { currentTarget: HTMLInputElement }) {
		rest.onchange?.(e);
		const next = e.currentTarget.checked;
		const prev = checked;
		checked = next; // a function binding may refuse: read it back
		e.currentTarget.checked = checked;
		if (checked !== next) refusals++;
		if (checked === prev) return;
		chosen = checked;
		onCheckedChange?.(checked);
	}
</script>

<label
	data-slot="switch"
	data-layout={layout}
	data-size={sz}
	data-state={checked ? "checked" : "unchecked"}
	data-pending={pending ? "" : undefined}
	data-disabled={off ? "" : undefined}
	data-readonly={locked ? "" : undefined}
	data-invalid={bad ? "" : undefined}
	class={[sz === "sm" ? "text-body" : sz === "xl" ? "text-title-s" : "text-lead", className]}
>
	<span data-slot="switch-control">
		<input
			bind:this={ref}
			type="checkbox"
			role="switch"
			data-slot="switch-input"
			class="switch-input"
			{checked}
			{value}
			{form}
			{name}
			disabled={off}
			aria-readonly={locked ? "true" : undefined}
			aria-busy={pending ? "true" : undefined}
			{...rest}
			aria-invalid={bad ? "true" : undefined}
			aria-describedby={describedBy}
			{...fa}
			aria-labelledby={labelledBy ?? fa?.["aria-labelledby"]}
			readonly={undefined}
			required={locked ? undefined : (field ? field.required : required) || undefined}
			onclickcapture={(e) => {
				rest.onclickcapture?.(e);
				if (blocked()) e.preventDefault();
			}}
			onkeydown={(e) => {
				rest.onkeydown?.(e);
				// Enter neither toggles nor submits the form from a switch.
				if (e.key === "Enter") e.preventDefault();
			}}
			onchange={change}
		/>
		<span data-slot="switch-track" data-state={checked ? "checked" : "unchecked"} aria-hidden="true">
			{#if glyph === "marks"}
				<span data-slot="switch-marks" class="switch-marks"></span>
			{/if}
			<span data-slot="switch-thumb" use:refuse={{ play: refusals, shake: true }}>
				{#if pending}
					<span data-slot="switch-spinner"></span>
				{:else if glyph === "check" && checked}
					<svg data-slot="switch-glyph" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg>
				{/if}
			</span>
		</span>
	</span>
	{#if children || description}
		<span data-slot="switch-text">
			{#if children}<span id={labelId} data-slot="switch-label">{@render children()}</span>{/if}
			{#if description}<span id={descId} data-slot="switch-description">{description}</span>{/if}
		</span>
	{/if}
	{#if stateLabel}
		<span data-slot="switch-state" aria-hidden="true">{checked ? t.on : t.off}</span>
	{/if}
	{#if uncheckedValue !== undefined && !checked}
		<input type="hidden" name={fa?.name ?? name} value={uncheckedValue} {form} disabled={off} />
	{/if}
</label>
