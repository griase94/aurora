<script lang="ts">
	/**
	 * Checkbox — the Aurora selection checkbox. A transparent native <input>
	 * carries the semantics/keyboard/focus + form participation; a styled surrogate
	 * box renders the tick in the design tokens (the surrogate pattern the deleted
	 * ConfirmCheck introduced, generalised for plain selection — primary tone,
	 * optional label).
	 *
	 * Used for row/bulk selection (member list, matrix) where the raw <input>
	 * rendered the UA checkbox and drifted from the Kit visual. `checked` is
	 * bindable for uncontrolled use; controlled callers pass `checked` one-way +
	 * `onchange` (forwarded to the input, together with `data-testid`).
	 */
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import Check from '@lucide/svelte/icons/check';
	import Minus from '@lucide/svelte/icons/minus';
	import { cn } from '../../../utils.js';
	import { joinField } from '../field/join.js';

	let {
		ref = $bindable(null),
		checked = $bindable(false),
		indeterminate = false,
		onCheckedChange,
		disabled: disabledProp,
		readonly: readonlyProp,
		size = 'md',
		label,
		labelClass = '',
		contentClass = '',
		class: className = '',
		children,
		...rest
	}: {
		/** The native `<input>`; bindable. */
		ref?: HTMLInputElement | null;
		/** Whether the box is checked; bindable. */
		checked?: boolean;
		/**
		 * Mixed: some of what the box stands for is selected, not all
		 * („Alle offenen“ with 8 of 375 picked). Shown only while unchecked:
		 * the native `indeterminate` (announced „gemischt“) and a dash in the
		 * filled box. A toggle clears it, as the native one does.
		 */
		indeterminate?: boolean;
		/** The kit's one value API: fires with the new state after a toggle. */
		onCheckedChange?: (checked: boolean) => void;
		disabled?: boolean;
		/** Shows the state, cannot be changed, stays focusable and is submitted (`aria-readonly`). */
		readonly?: boolean;
		/** `md` (default) is the regular box; `sm` is the smaller box for dense lists. */
		size?: 'sm' | 'md';
		/** Accessible name applied to the wrapping label when there's no visible children label. */
		label?: string;
		/** Extra classes on the wrapping <label> (e.g. visible-label typography). */
		labelClass?: string;
		/**
		 * Classes on the element that holds `children` : the label's body.
		 *
		 * It exists because the body is one level below the `<label>`, and that
		 * level had no name. A caller whose children are a ROW rather
		 * than a word put the row classes on `labelClass`, which is the wrapper
		 * AROUND the box and the body, so the body never became a flex row: the
		 * Mitglieder card broke into three bands on a phone, 154px instead of 98,
		 * with the checkbox floating against the middle of a stack. The class
		 * chain said it plainly — `items-center` and a `gap` appeared twice,
		 * once from here and once from the caller, and neither reached the body.
		 *
		 * Naming the level is the fix rather than a flex wrapper at the callsite,
		 * so the next consumer with a composite label does not inherit the same
		 * afternoon.
		 */
		contentClass?: string;
		/** Extra classes on the surrogate box. */
		class?: string;
		children?: Snippet;
	} & Omit<HTMLInputAttributes, 'checked' | 'disabled' | 'readonly' | 'size' | 'class' | 'type'> = $props();

	const boxSize = $derived(size === 'sm' ? 'size-4' : 'size-5');
	const iconSize = $derived(size === 'sm' ? 'size-3' : 'size-3.5');
	/** Centres the box on the label's first line, where the line is taller than the box. */
	const firstLine = $derived(
		size === 'sm' ? 'mt-[max(0px,calc((1lh-1rem)/2))]' : 'mt-[max(0px,calc((1lh-1.25rem)/2))]'
	);

	/**
	 * The UNCHECKED box is drawn with `--control-border`, not `--input`.
	 * `--input` is the border of a FIELD, and a field can afford a quiet one:
	 * it is a filled rectangle with a placeholder in it, so the border is not
	 * what makes it visible. An unchecked checkbox is nothing BUT its border,
	 * which puts it squarely under WCAG 1.4.11's 3:1 for the boundary that
	 * IDENTIFIES a control — and `--input` measures 1.22:1 light / 1.54:1
	 * night against the card. `--control-border` measures 3.27:1 / 4.40:1,
	 * computed by the same `overSurface` + `wcag` pair that pins it in
	 * aurora-theme-contrast.test.ts. (This block said 1.14 / 4.06 / 4.29 until
	 * the contrast pass; no run produces those — 4.06 would need an alpha near 0.57.)
	 */

	const mixed = $derived(indeterminate && !checked);
	$effect(() => {
		if (ref) ref.indeterminate = mixed;
	});
	/** Checked and mixed share the filled box; only the glyph differs. */
	const filled = $derived(checked || mixed);

	// Inside a Field: id, name, required, disabled, readonly and the describedby and
	// invalid wiring come from the field; a prop set here wins, false too.
	const field = joinField(() => ({ ...rest, disabled: disabledProp, readonly: readonlyProp }));
	const disabled = $derived(field ? field.disabled : !!disabledProp);
	const locked = $derived(field ? field.readonly : !!readonlyProp);
	const invalid = $derived(field ? field.invalid : rest['aria-invalid'] === true || rest['aria-invalid'] === 'true');

	function handleChange(e: Event & { currentTarget: HTMLInputElement }) {
		onCheckedChange?.(e.currentTarget.checked);
	}
</script>

<!--
	The box is 20px (md) on a 44px hit area under a coarse pointer
	(`hit-area`), its edge `--control-border` (>= 3:1) at `--au-edges-mark-width`
	(1.5px, the radio's too: at 2px an optional checkbox was the darkest mark
	of its form), and checked is the pink fill with a white tick (`--primary`
	is #d6116f, >= 4.5:1 under white). Read-only dashes the edge, as on the radio.
	Focus is the same `focus-ring` outline every field wears, drawn on the box
	while the hidden input has keyboard focus. Disabled keeps the label legible
	(`ink-500`, no opacity) and quiets the box to the hairline on the well.
-->
<!-- The native input sits ON the drawn box (absolute, transparent), not
     `sr-only` beside it: an `sr-only` input's 1x1 box carried `margin: -1px`
     and lay just outside its label, so a click aimed at the input (a test
     runner, an assistive pointer) could land on whatever was underneath. On
     the box, the input is what a pointer hits; the label still toggles it. -->
<!-- `align-middle`: an inline-flex label sits on its first item's baseline,
     and the box has one only while it holds a tick, so a label in a line box
     (a row's lead slot) dropped 2px on checking. Middle is
     the same for every state. -->
<!-- The box stands on the label's FIRST line at any length: centred, it slid
     between the lines of a label that wraps. `1lh` is the label's own line, so
     a caller that sets the type on `labelClass` moves the box with it. A grid,
     so a label given a height (a row's `min-h-11`) keeps both in its middle. -->
<label
	class={cn(
		'group/checkbox inline-grid content-center items-start gap-2 align-middle',
		children && 'grid-cols-[auto_minmax(0,1fr)]',
		disabled ? 'cursor-not-allowed text-ink-500' : locked ? 'cursor-default' : 'cursor-pointer',
		labelClass
	)}
	aria-label={children ? undefined : label}
	data-slot="checkbox"
	data-disabled={disabled ? '' : undefined}
	data-readonly={locked ? '' : undefined}
>
	<span class="relative grid {boxSize} {children ? firstLine : ''} shrink-0 place-items-center">
		<input
			type="checkbox"
			bind:this={ref}
			bind:checked
			{disabled}
			class="peer absolute inset-0 z-10 m-0 size-full cursor-[inherit] appearance-none opacity-0"
			aria-readonly={locked ? 'true' : undefined}
			{...rest}
			{...field?.attrs}
			readonly={undefined}
			required={locked ? undefined : field ? field.required || undefined : rest.required}
			onclickcapture={(e) => {
				rest.onclickcapture?.(e);
				// The browser ignores `readonly` on a checkbox: refuse the toggle,
				// before any listener on the way can stop the event. It also asks
				// for a required tick nobody can set, so `required` rests above.
				if (locked) e.preventDefault();
			}}
			onchange={(e) => {
				rest.onchange?.(e);
				handleChange(e);
			}}
		/>
		<!-- Forced colours (a checked and an unchecked box both painted Canvas with a Canvas tick, so they looked the same): the box opts out
		     of the forcing and paints the system pairs itself, Highlight with a
		     HighlightText tick when checked, a CanvasText edge on Canvas when not,
		     GrayText when disabled. Its focus outline is drawn while the input
		     has focus, so it names a system colour too. Invalid (aria-invalid on
		     the input): the field family's critical edge on the
		     unchecked box; a checked box has answered the question. Forced
		     colours take the red away, so invalid keeps a shape there: a double
		     edge (dashed is read-only; an input keeps its in-field icon). -->
		<span
			class="hit-area grid size-full place-items-center rounded-inner border-[length:var(--au-edges-mark-width,1.5px)] transition-colors duration-(--dur-fast) peer-focus-visible:focus-ring forced-colors:forced-color-adjust-none forced-colors:peer-focus-visible:outline-[CanvasText] {disabled
				? filled
					? 'border-transparent bg-ink-300 forced-colors:border-[GrayText] forced-colors:bg-[GrayText]'
					: 'border-hairline bg-secondary forced-colors:border-[GrayText] forced-colors:bg-[Canvas]'
				: filled
					? 'border-primary bg-primary forced-colors:border-[Highlight] forced-colors:bg-[Highlight]'
					: invalid
						? 'border-severity-critical-accent bg-card forced-colors:border-[3px] forced-colors:border-double forced-colors:border-[CanvasText] forced-colors:bg-[Canvas]'
						: locked
							? 'border-dashed border-control-border bg-card forced-colors:border-[CanvasText] forced-colors:bg-[Canvas]'
							: 'border-control-border bg-card group-hover/checkbox:border-ink-500 forced-colors:border-[CanvasText] forced-colors:bg-[Canvas] forced-colors:group-hover/checkbox:border-[CanvasText]'} {className}"
			aria-hidden="true"
			data-slot="checkbox-box"
			data-state={checked ? 'checked' : mixed ? 'indeterminate' : 'unchecked'}
			data-invalid={invalid && !filled ? 'true' : undefined}
		>
			{#if mixed}
				<Minus
					class="{iconSize} text-primary-foreground {disabled
						? 'forced-colors:text-[Canvas]'
						: 'forced-colors:text-[HighlightText]'}"
					strokeWidth={3}
				/>
			{:else if checked}
				<Check
					class="{iconSize} text-primary-foreground {disabled
						? 'forced-colors:text-[Canvas]'
						: 'forced-colors:text-[HighlightText]'}"
					strokeWidth={3}
				/>
			{/if}
		</span>
	</span>
	{#if children}
		<span class={contentClass}>{@render children()}</span>
	{/if}
</label>
