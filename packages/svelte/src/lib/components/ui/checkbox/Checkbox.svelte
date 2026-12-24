<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes, HTMLInputAttributes } from 'svelte/elements';
	import type { WithElementRef } from '../../../utils.js';
	import type { ControlSize } from '../_shared/control-size.js';

	/** Native input attributes reach the input (C-ROOT-4); `class` styles the whole control. */
	type Native = Omit<
		HTMLInputAttributes,
		'children' | 'checked' | 'disabled' | 'readonly' | 'size' | 'type'
	>;

	export type CheckboxProps = WithElementRef<Native, HTMLInputElement> & {
		/** Whether the box is checked; bindable. */
		checked?: boolean;
		/**
		 * Mixed: some of what the box stands for is selected, not all
		 * (“All open” with 8 of 375 picked). Shown only while unchecked:
		 * the native `indeterminate` (announced “mixed”) and a dash in the
		 * filled box. A toggle clears it, as the native one does.
		 */
		indeterminate?: boolean;
		/** The kit's one value API: fires with the new state after a toggle. */
		onCheckedChange?: (checked: boolean) => void;
		disabled?: boolean;
		/** Shows the state, cannot be changed, stays focusable and is submitted (`aria-readonly`). */
		readonly?: boolean;
		/** Marks the unchecked box as failing its question; set, it wins over the Field's and over `aria-invalid`. */
		invalid?: boolean;
		/**
		 * The control's scale; default `md`, and `sm` for dense lists. `sm` and `md` take the
		 * type around them, `lg` and `xl` set their own.
		 */
		size?: ControlSize;
		/** Accessible name applied to the wrapping label when there's no visible children label. */
		label?: string;
		/** The visible label. Without it, name the box with `label`. */
		children?: Snippet;
		/**
		 * A second line under the label's words, linked as the description. In a Field
		 * it is read before the Field's own description and error. A snippet holds
		 * inline content only: it sits inside the label.
		 */
		description?: string | Snippet;
		/** Attributes of the drawn box; its `class` is merged with the box's own. */
		boxProps?: Omit<HTMLAttributes<HTMLSpanElement>, 'children'>;
		/**
		 * Attributes of the element that holds `children`, the label's body. A label
		 * that is a row of its own (a name and an amount) gets its row classes here:
		 * on `class` they would lay out the box and the body instead.
		 */
		labelProps?: Omit<HTMLAttributes<HTMLSpanElement>, 'children'>;
		/**
		 * The old name of `class`.
		 * @deprecated Use `class`.
		 */
		labelClass?: string;
		/**
		 * The old name of the class on `labelProps`.
		 * @deprecated Use `labelProps={{ class }}`.
		 */
		contentClass?: string;
	};

	/**
	 * What a size draws: the box, its glyph, the type (only where the size sets one),
	 * the margin that centres the box on the label's first line, and the one that
	 * centres a first line lower than its box (`lg` and `xl`).
	 */
	const SIZES: Record<
		ControlSize,
		{ box: string; icon: string; type?: string; firstLine: string; words?: string }
	> = {
		sm: { box: 'size-4', icon: 'size-3', firstLine: 'mt-[max(0px,calc((1lh-1rem)/2))]' },
		md: { box: 'size-5', icon: 'size-3.5', firstLine: 'mt-[max(0px,calc((1lh-1.25rem)/2))]' },
		lg: {
			box: 'size-6',
			icon: 'size-4',
			type: 'text-lead',
			firstLine: 'mt-[max(0px,calc((1lh-1.5rem)/2))]',
			words: 'mt-[max(0px,calc((1.5rem-1lh)/2))]'
		},
		xl: {
			box: 'size-8',
			icon: 'size-5.5',
			type: 'text-title-s',
			firstLine: 'mt-[max(0px,calc((1lh-2rem)/2))]',
			words: 'mt-[max(0px,calc((2rem-1lh)/2))]'
		}
	};

	/** The messages already warned, per module: not state, nothing renders it. */
	const warned: Record<string, true> = {};
	/** Warn once per message (dev only; the caller checks `DEV`). */
	function warnOnce(message: string): void {
		if (warned[message]) return;
		warned[message] = true;
		console.warn(message);
	}
</script>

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
	import { DEV } from 'esm-env';
	import Check from '@lucide/svelte/icons/check';
	import Minus from '@lucide/svelte/icons/minus';
	import { cn } from '../../../utils.js';
	import { resolveControlSize } from '../_shared/control-size.js';
	import { joinField } from '../field/join.js';

	let {
		ref = $bindable(null),
		checked = $bindable(false),
		indeterminate = false,
		onCheckedChange,
		disabled: disabledProp,
		readonly: readonlyProp,
		invalid,
		size,
		label,
		description,
		boxProps,
		labelProps,
		labelClass,
		contentClass,
		class: className,
		children,
		...rest
	}: CheckboxProps = $props();

	const uid = $props.id();
	const drawn = $derived(SIZES[resolveControlSize(size)]);
	/** Words stand beside the box. */
	const worded = $derived(!!(children || description));

	if (DEV) {
		$effect(() => {
			if (labelClass !== undefined)
				warnOnce('Aurora: Checkbox `labelClass` is deprecated: use `class`.');
			if (contentClass !== undefined)
				warnOnce('Aurora: Checkbox `contentClass` is deprecated: use `labelProps={{ class }}`.');
		});
	}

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

	const descriptionId = `${uid}-description`;
	const describedBy = $derived(
		[description && descriptionId, rest['aria-describedby']].filter(Boolean).join(' ') || undefined
	);
	// The description stands inside the label, so it would be part of the name too:
	// the Field's label and the words name the box by their ids then, unless the
	// caller names it (`label` names it on the element around everything).
	const byIds = $derived(
		!!description && (!!children || !label) && !rest['aria-label'] && !rest['aria-labelledby']
	);
	const labelId = $derived(labelProps?.id ?? (byIds ? `${uid}-label` : undefined));
	const ariaInvalid = $derived(invalid == null ? rest['aria-invalid'] : invalid ? 'true' : 'false');

	// Inside a Field: id, name, required, disabled, readonly and the describedby and
	// invalid wiring come from the field; a prop set here wins, false too.
	const field = joinField(() => ({
		...rest,
		disabled: disabledProp,
		readonly: readonlyProp,
		'aria-invalid': ariaInvalid,
		'aria-describedby': describedBy
	}));
	const labelledBy = $derived(
		byIds
			? [field?.labelId, children && labelId].filter(Boolean).join(' ') || undefined
			: (rest['aria-labelledby'] ?? field?.attrs?.['aria-labelledby'])
	);
	const disabled = $derived(field ? field.disabled : !!disabledProp);
	const locked = $derived(field ? field.readonly : !!readonlyProp);
	const bad = $derived(field ? field.invalid : ariaInvalid === true || ariaInvalid === 'true');

	if (DEV) {
		$effect(() => {
			// A `<label for>` elsewhere names it too: the wrapping label is the first.
			if (byIds && !labelledBy && (ref?.labels?.length ?? 0) < 2)
				warnOnce('Aurora: a Checkbox has a `description` and no name: pass `children`, or `label` for a box without words.');
		});
	}

	function handleChange(e: Event & { currentTarget: HTMLInputElement }) {
		onCheckedChange?.(e.currentTarget.checked);
	}
</script>

{#snippet words(first: string | undefined = undefined)}
	{#if children}
		<span
			{...labelProps}
			id={labelId}
			class={cn(first, contentClass, labelProps?.class)}
			data-slot="checkbox-label">{@render children()}</span
		>
	{/if}
{/snippet}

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
     a caller that sets the type on `class` moves the box with it. A grid,
     so a label given a height (a row's `min-h-11`) keeps both in its middle. -->
<label
	class={cn(
		'group/checkbox inline-grid content-center items-start gap-2 align-middle text-pretty [overflow-wrap:break-word]',
		worded && 'grid-cols-[auto_minmax(0,1fr)]',
		drawn.type,
		disabled ? 'cursor-not-allowed text-ink-500' : locked ? 'cursor-default' : 'cursor-pointer',
		labelClass,
		className
	)}
	aria-label={children ? undefined : label}
	data-slot="checkbox"
	data-size={resolveControlSize(size)}
	data-disabled={disabled ? '' : undefined}
	data-readonly={locked ? '' : undefined}
	data-invalid={bad ? '' : undefined}
>
	<span class="relative grid {drawn.box} {worded ? drawn.firstLine : ''} shrink-0 place-items-center">
		<input
			type="checkbox"
			data-slot="checkbox-input"
			bind:this={ref}
			bind:checked
			{disabled}
			class="peer absolute inset-0 z-10 m-0 size-full cursor-[inherit] appearance-none opacity-0"
			aria-readonly={locked ? 'true' : undefined}
			{...rest}
			aria-invalid={ariaInvalid}
			aria-describedby={describedBy}
			{...field?.attrs}
			aria-labelledby={labelledBy}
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
		     has focus, so it names a system colour too. Invalid: the field family's critical edge on the
		     unchecked box; a checked box has answered the question. Forced
		     colours take the red away, so invalid keeps a shape there: a double
		     edge (dashed is read-only; an input keeps its in-field icon). -->
		<span
			{...boxProps}
			class={cn(
				`hit-area grid size-full place-items-center rounded-inner border-[length:var(--au-edges-mark-width,1.5px)] transition-colors duration-(--dur-fast) peer-focus-visible:focus-ring forced-colors:forced-color-adjust-none forced-colors:peer-focus-visible:outline-[CanvasText] ${disabled
						? filled
							? 'border-transparent bg-[light-dark(var(--ink-300),color-mix(in_srgb,var(--ink-900)_14%,transparent))] forced-colors:border-[GrayText] forced-colors:bg-[GrayText]'
							: 'border-control-border/60 bg-(--au-field-disabled-ground) forced-colors:border-[GrayText] forced-colors:bg-[Canvas]'
						: filled
							? 'border-primary bg-primary forced-colors:border-[Highlight] forced-colors:bg-[Highlight]'
							: bad
								? 'border-severity-critical-accent bg-(--au-field-ground) [background-clip:var(--au-field-ground-clip)] forced-colors:border-[3px] forced-colors:border-double forced-colors:border-[CanvasText] forced-colors:bg-[Canvas]'
								: locked
									? 'border-dashed border-control-border bg-(--au-field-ground) [background-clip:var(--au-field-ground-clip)] forced-colors:border-[CanvasText] forced-colors:bg-[Canvas]'
									: 'border-control-border bg-(--au-field-ground) [background-clip:var(--au-field-ground-clip)] group-hover/checkbox:border-ink-500 forced-colors:border-[CanvasText] forced-colors:bg-[Canvas] forced-colors:group-hover/checkbox:border-[CanvasText]'}`,
				boxProps?.class
			)}
			aria-hidden="true"
			data-slot="checkbox-box"
			data-state={checked ? 'checked' : mixed ? 'indeterminate' : 'unchecked'}
			data-invalid={bad && !filled ? 'true' : undefined}
		>
			{#if mixed}
				<Minus
					class="{drawn.icon} {disabled
						? 'text-[light-dark(var(--primary-foreground),var(--ink-500))] forced-colors:text-[Canvas]'
						: 'text-primary-foreground forced-colors:text-[HighlightText]'}"
					strokeWidth={3}
				/>
			{:else if checked}
				<Check
					class="{drawn.icon} {disabled
						? 'text-[light-dark(var(--primary-foreground),var(--ink-500))] forced-colors:text-[Canvas]'
						: 'text-primary-foreground forced-colors:text-[HighlightText]'}"
					strokeWidth={3}
				/>
			{/if}
		</span>
	</span>
	{#if description}
		<span data-slot="checkbox-text" class={cn('flex min-w-0 flex-col gap-0.5', drawn.words)}>
			{@render words()}
			<span id={descriptionId} data-slot="checkbox-description" class="text-meta text-ink-500">
				{#if typeof description === 'function'}{@render description()}{:else}{description}{/if}
			</span>
		</span>
	{:else}
		{@render words(drawn.words)}
	{/if}
</label>
