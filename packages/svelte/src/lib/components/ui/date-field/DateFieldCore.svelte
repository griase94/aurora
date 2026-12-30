<!--
	DateFieldCore — the ONE date field. Two chromes wear it.

	Do not import this directly. Use `$lib/components/ui/date-field/DateField`
	for the compact 44px form control, or `$lib/components/ui/hero-field/DateField`
	for the big entry-modal field that sits beside a Betrag. Both are three-line
	wrappers around this file, so the parsing, the mask, the error contract and
	the quick chips can never drift apart again — which they had (two
	parser copies, two different sentences for the same mistake).

	The visible control stays a text input showing `TT.MM.JJJJ`. A native
	`<input type="date">` is banned repo-wide (`c9-date-input-lang.test.ts`) and stays banned: its display follows the OS locale,
	its chrome cannot wear the hero anatomy, and it cannot show a raw
	`30.02.2026` back to the person who typed it.

	Form integration is unchanged: a sibling hidden `<input name={name}>` always
	carries the canonical ISO `YYYY-MM-DD` (or "" when empty or rejected), so
	route actions and Zod schemas keep parsing ISO with no per-form transform.
-->
<script lang="ts" module>
	import type { DateChromeMessages } from './date-chrome.js';
	import { flushSync, untrack } from 'svelte';
	import { cn } from '../../../utils.js';
	import { FIELD_CLASS } from '../field-class/index.js';
	import { fieldWidthKnob, type FieldWidth } from '../_shared/control-size.js';
	import {
		HERO_WRAP,
		HERO_WRAP_ERROR,
		HERO_PREFIX,
		HERO_INPUT,
		HERO_MASK,
		HERO_INVALID_ICON,
		READONLY_FIGURE,
		READONLY_GLYPH
	} from '../hero-field/hero-field-class.js';
	import {
		maskDateInput,
		parseDateInput,
		isoToDisplay,
		convertDateText,
		type BoundMessage
	} from '../../../engines/date/input.js';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
	import FieldLock from '../_shared/FieldLock.svelte';
	import DatePicker from './DatePicker.svelte';
	import DateQuickPicks from './DateQuickPicks.svelte';
	import {
		DATE_QUICK_AT,
		resolveQuicks,
		type DateQuick,
		type DateQuickAt
	} from './quick-picks.js';
	import { dateChromeMessages, datePlaceholder } from './date-chrome.js';
	import { dateOrderOf } from '../../../engines/date/order.js';
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	import { getFieldLineHost } from '../field-group/field-line.js';
	import { onFormReset } from '../_shared/form-reset.js';

	export interface DateFieldCoreProps {
		/** Overrides of this instance's words (the dateChrome family). */
		messages?: Partial<DateChromeMessages>;
		/** Name of the hidden ISO input submitted with the form. */
		name: string;
		/**
		 * `$bindable` ISO date (`2026-09-28`); an empty string means no value.
		 * A one-way `value={data.x}` is an initial value with a reset: when the
		 * parent recomputes its source (an invalidate, another form's enhance, polling),
		 * the field shows that value again and an unsent edit is gone. A form
		 * that keeps the person's typing binds it to its own `$state`:
		 * `bind:value={form.x}`, not `bind:value={data.x}`.
		 */
		value?: string;
		required?: boolean;
		/** What an empty press says under this field, in the form's own words ("How much was it?"). Default: the shared sentence, `smartFieldMessages.required`. */
		requiredMessage?: string;
		disabled?: boolean;
		/**
		 * Shows the date as a value to read and copy: the text stays selectable,
		 * the calendar and the quick picks are off, the field drops to the
		 * read-only look of every field (`data-aurora-readonly`): the box with
		 * a lock, or the value alone.
		 */
		readonly?: boolean;
		id?: string;
		/** The earliest date, an ISO date; a date outside the bounds is rejected with a sentence, not silence. */
		min?: string;
		/** The latest date, an ISO date; the same rule as `min`. */
		max?: string;
		/** The caller's own wording for a bound violation. Gets the typed ISO. */
		minError?: BoundMessage;
		/** The caller's own wording for a date after `max`. Gets the typed ISO. */
		maxError?: BoundMessage;
		/** Days one tap away (`today`, `yesterday`, `tomorrow`, or the app's own): for dates near today, never a birthday. */
		quick?: DateQuick[];
		/**
		 * Where the quick picks stand: `auto` (`inside` on a screen from 48rem,
		 * `line` on a smaller one), `line` (the row under the frame), `inside`
		 * (in the frame, gone while the person types), `label` (the end of the label's row)
		 * or `calendar` (only in the calendar, at its head). `inside` and `label`
		 * fall back to `line` when the picks do not fit. Default: the app's
		 * `dateQuickAt` (`provideAurora`), else `auto`.
		 */
		quickAt?: DateQuickAt;
		/** Inclusive year range for the calendar's year select. Default `[J−10, J+1]`. */
		years?: [from: number, to: number];
		/** Names the calendar grid and titles the sheet. Falls back to aria-label. */
		label?: string;
		/**
		 * `field` = the 44px form canon, `row` = the toolbar canon, `pair` = the
		 * field grammar at the hero shell's 56px, for a date that shares a row
		 * with a Betrag (compact only), `strong` = `field` with a firmer and
		 * slightly larger date.
		 */
		size?: 'field' | 'strong' | 'row' | 'pair';
		/**
		 * Caps the field's width by its content type; default `full` (the column's
		 * width). The quick picks under the frame keep the column. With
		 * `size="hero"` it caps the frame too, except the figure of the `mask`
		 * engine, which fills its column.
		 */
		width?: FieldWidth;
		'aria-invalid'?: boolean;
		'aria-describedby'?: string;
		/** For callers with no visible <label> (bulk bars, sheets). */
		'aria-label'?: string;
		class?: string;
		/** Fires with the canonical ISO value whenever it changes. */
		onchange?: (iso: string) => void;

		// --- chrome, set by the two wrappers only -------------------------------
		variant?: 'compact' | 'hero';
		/** Pinned by existing specs: `datefield-input` / `date-field-input`. */
		inputTestId?: string;
		/**
		 * Wrapper testid. ONLY the hero sets one (`date-field`). Giving the compact
		 * chrome the same testid would put two of them on the reference app's expense fields, which
		 * has both chromes on one surface, and `getByTestId` is strict.
		 */
		wrapperTestId?: string;
		/** Prefix for the chip testids, so existing pins like `{testId}-heute` hold. */
		quickTestIdPrefix?: string;
	}
</script>

<script lang="ts">
	let {
		name,
		value = $bindable(''),
		required = false,
		requiredMessage,
		disabled = false,
		readonly = false,
		id,
		min,
		max,
		minError,
		maxError,
		quick,
		years,
		label,
		size = 'field',
		width,
		'aria-invalid': ariaInvalidProp,
		'aria-describedby': ariaDescribedBy,
		'aria-label': ariaLabel,
		class: className,
		onchange,
		variant = 'compact',
		inputTestId = 'datefield-input',
		wrapperTestId,
		quickAt,
		quickTestIdPrefix = 'date-field-quick',
		messages: ownMessages,
	}: DateFieldCoreProps = $props();
	const chrome = useMessages(dateChromeMessages, () => ownMessages);

	const uid = $props.id();
	/**
	 * Today, read fresh at every use (AuroraContext; the reference app counts in
	 * Europe/Berlin): two-digit years, the max bound's „heute" and
	 * the quick picks all count from it.
	 */
	const aurora = useAurora();
	const lineHost = getFieldLineHost();
	/** The order digits are typed and shown in: the context locale's (en-US `03/15/2026`). */
	const order = $derived(dateOrderOf(aurora.locale));
	/**
	 * The locale switched under the field: the shown text is rewritten group
	 * for group in the new order (`03.04.2026` → `04/03/2026`), so the next
	 * blur reads the same day, never its mirror. A half-typed date goes back
	 * to the committed value, and the native validity is recomputed.
	 */
	// svelte-ignore state_referenced_locally
	let shownOrder = order;
	$effect(() => {
		const next = order;
		untrack(() => {
			if (next === shownOrder) return;
			const converted = convertDateText(display, shownOrder, next);
			shownOrder = next;
			// A date still being typed is dropped for the committed value.
			display = converted ?? isoToDisplay(iso, next);
			if (converted === null) errorMessage = null;
			else if (errorMessage !== null) {
				const result = parseDateInput(display, { min, max, minError, maxError, today: aurora.today(), messages: chrome, order: next });
				errorMessage = result.ok || result.kind === 'empty' ? null : result.message;
			}
			revalidate();
		});
	});
	const formatHintId = `${uid}-date-format`;
	const errorId = `${uid}-date-error`;

	const normalisedProp = $derived(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '');

	let display = $state('');
	let iso = $state('');
	/** The sentence under the field, or null. Non-null IS the invalid state. */
	let errorMessage = $state<string | null>(null);
	let lastSynced = $state<string | null>(null);
	let inputEl: HTMLInputElement | undefined = $state();
	let triggerEl = $state<HTMLButtonElement | null>(null);

	function commit(next: string) {
		if (next === iso) return;
		const before = value;
		value = next;
		// A controlled caller may refuse or change the write: what we read back
		// is the value, and only a change of it is reported.
		const after = value ?? '';
		const stuck = /^\d{4}-\d{2}-\d{2}$/.test(after) ? after : '';
		iso = stuck;
		// What we read back is not news to the sync below: it must not re-seed
		// the text the person is still fixing.
		lastSynced = stuck;
		// A refused or changed date shows the caller's day; a rejected text
		// (errorMessage) stays for the person to fix.
		if (stuck !== next && errorMessage === null) display = isoToDisplay(stuck, order);
		if (after !== before) onchange?.(after);
	}

	/**
	 * Keep native validity in sync with the typed text on every keystroke: a
	 * non-empty but rejected date must block submission with a message instead of
	 * silently posting an empty hidden value. An empty field is left to `required`.
	 */
	function revalidate() {
		if (!inputEl) return;
		const result = parseDateInput(display, { min, max, minError, maxError, today: aurora.today(), messages: chrome, order });
		inputEl.setCustomValidity(
			result.ok || result.kind === 'empty' ? '' : result.message
		);
	}

	/**
	 * Mask as the human types. The dot is never asked of anyone again.
	 *
	 * Backspace needs the extra branch: deleting the auto-inserted dot from `15.`
	 * leaves `15`, which the mask would dutifully turn back into `15.` — the
	 * cursor would be stuck forever. When a deletion produces no change, the
	 * digit before the caret goes instead, which is what the person meant.
	 */
	function onInput(event: Event & { currentTarget: HTMLInputElement }) {
		const el = event.currentTarget;
		const raw = el.value;
		const caret = el.selectionStart ?? raw.length;
		// `inputType` is an InputEvent field; jsdom's fireEvent.input omits it, and
		// a plain Event carries nothing — so it is read defensively rather than cast.
		const inputType = (event as Event & { inputType?: string }).inputType;
		let masked = maskDateInput(raw, caret, order);

		if (
			typeof inputType === 'string' &&
			inputType.startsWith('delete') &&
			masked.display === display
		) {
			const head = raw.slice(0, caret).replace(/\d(?=\D*$)/, '');
			masked = maskDateInput(head + raw.slice(caret), head.length, order);
		}

		display = masked.display;
		el.value = masked.display;
		el.setSelectionRange(masked.caret, masked.caret);
		// A fresh keystroke retires the previous verdict — the field judges on
		// blur, not while someone is still mid-date.
		errorMessage = null;
		revalidate();
	}

	/**
	 * Parse what was typed and commit it to the hidden mirror. Called on blur —
	 * and on Enter, because Enter in a text input is an implicit form submit
	 * that never blurs the field first: with the commit on blur alone, a
	 * person who typed "11.03.2026" and pressed Enter submitted whatever the
	 * mirror held BEFORE they typed (today's date on the invoice payment form,
	 * measured in the go-live rehearsal, 19.09.2026) with no message anywhere.
	 * A mouse click on the submit button blurs first, which is why the bug only
	 * lived on the keyboard path.
	 */
	function commitTyped() {
		const result = parseDateInput(display, { min, max, minError, maxError, today: aurora.today(), messages: chrome, order });
		if (result.ok) {
			errorMessage = null;
			display = result.display;
			commit(result.iso);
		} else if (result.kind === 'empty') {
			errorMessage = null;
			display = '';
			commit('');
		} else {
			// The raw text STAYS. "30.02.2026" is never wiped back to the
			// placeholder — the person has to be able to see and fix what they typed.
			errorMessage = result.message;
			commit('');
		}
		revalidate();
	}

	function onBlur() {
		commitTyped();
	}

	/** This engine has no line to share: `inside` and `label` stand under the field too. */
	const inCalendar = $derived((quickAt ?? aurora.dateQuickAt ?? DATE_QUICK_AT) === 'calendar');
	const picks = $derived(
		resolveQuicks(quick, { today: aurora.today(), min, max, years, label: (k) => chrome.quickLabel(k) })
	);

	/**
	 * A value arriving from a chip or the calendar. It goes into the FIELD, never
	 * only into the hidden mirror — the person must always see the date they now
	 * have — and focus returns to the input so a screen reader reads it out.
	 */
	function setFromPicker(next: string) {
		errorMessage = null;
		display = isoToDisplay(next, order);
		commit(next);
		revalidate();
		inputEl?.focus();
	}

	/** Alt+↓ opens the calendar from the text field — the combobox convention. */
	function onKeydown(event: KeyboardEvent) {
		if (event.altKey && event.key === 'ArrowDown') {
			event.preventDefault();
			triggerEl?.click();
			return;
		}
		if (event.key === 'Enter') {
			// The browser submits the form as this event's default action, so
			// the hidden mirror has to be current BEFORE the handler returns:
			// commit, then flush Svelte's batched DOM update synchronously.
			commitTyped();
			flushSync();
		}
	}

	/**
	 * Sync external prop changes (parent reset, controlled binding). Only a
	 * value we did not read back ourselves (`lastSynced`, set by `commit`) is
	 * news: a parent that mirrors our onchange (`""` for a REJECTED date) or a
	 * caller that refused the write never wipes the raw text the person must
	 * fix, not even after the next keystroke clears the error. A real outside
	 * change replaces that text and its error.
	 */
	$effect(() => {
		if (normalisedProp !== lastSynced) {
			lastSynced = normalisedProp;
			iso = normalisedProp;
			display = isoToDisplay(normalisedProp, order);
			errorMessage = null;
			inputEl?.setCustomValidity('');
		}
	});

	// A form reset empties the typed text and leaves the hidden mirror as it was.
	const initial = value;
	$effect(() => {
		const el = inputEl;
		const form = el?.form;
		if (!el || !form) return;
		return onFormReset(
			form,
			() => value,
			(before) => {
				if (value === before) value = initial;
				lastSynced = iso = normalisedProp;
				display = isoToDisplay(iso, order);
				el.value = display;
				errorMessage = null;
				revalidate();
			}
		);
	});

	const ariaInvalid = $derived(errorMessage !== null || ariaInvalidProp === true);

	// While the field shows its own error, that error replaces the caller's
	// hint (FieldGroup hides the hint line; showing both stacked them), so
	// the field stops pointing at it too: a screen reader would otherwise read
	// the hint it can no longer see after the reason it was rejected. A hint
	// the group keeps (`keepHint`) is still there to be read.
	const describedBy = $derived(
		(errorMessage !== null
			? [errorId, lineHost?.keptHintId, formatHintId]
			: [ariaDescribedBy, formatHintId]
		)
			.filter(Boolean)
			.join(' ') || undefined
	);

	// A paired date sits in half a phone column: 152px at 390, 137 at 360,
	// 117 at 320 (400 % zoom). „27.10.2026" at 16px needs 92px of text, so
	// the field answers to its own width (the wrapper is the container), the
	// way the figure steps down (HERO_INPUT): first the insets and the
	// calendar zone narrow (44 → 36 → 32px, still past the 24px target
	// floor), then the value steps 16 → 15 → 13px. A refused value also makes
	// room for the alert icon, so it steps earlier. Measured to fit valid at
	// 320 and refused from a 136px half (fix2-sweep.mjs); below that HeroPair
	// stacks the row, so a refused date never clips.
	// Each step is a closed range (`@min-[a]:@max-[b]:`), so no two steps
	// ever match at once and the result never depends on rule order.
	const PAIR_INPUT = [
		'h-14 min-h-[calc(3.5rem*var(--field-box,1))]',
		// insets and the trigger's room: 12/44 → 10/36 below 11rem → 8/32 below 9rem
		'@min-[9rem]:@max-[11rem]:ps-[calc(0.625rem*var(--field-box,1))] @min-[9rem]:@max-[11rem]:pe-[min(2.25rem,36px)] @max-[9rem]:ps-[calc(0.5rem*var(--field-box,1))] @max-[9rem]:pe-[min(2rem,32px)]',
		'@min-[9rem]:@max-[11rem]:aria-invalid:pe-[calc(min(2.25rem,36px)+1.375rem)] @min-[9rem]:@max-[11rem]:aria-invalid:bg-position-[right_calc(min(2.25rem,36px)+0.125rem)_center] rtl:@min-[9rem]:@max-[11rem]:aria-invalid:bg-position-[left_calc(min(2.25rem,36px)+0.125rem)_center]',
		'@max-[9rem]:aria-invalid:pe-[calc(min(2rem,32px)+1.25rem)] @max-[9rem]:aria-invalid:bg-position-[right_calc(min(2rem,32px)+0.125rem)_center] rtl:@max-[9rem]:aria-invalid:bg-position-[left_calc(min(2rem,32px)+0.125rem)_center]',
		// the value: 16 → 15 below 8.75rem → 13 below 8.25rem; refused one step earlier
		'@min-[8.25rem]:@max-[8.75rem]:text-lead @max-[8.25rem]:text-body',
		'@min-[9.75rem]:@max-[10rem]:aria-invalid:text-lead @max-[9.75rem]:aria-invalid:text-body',
		// the placeholder: „TT.MM.JJJJ" is letters, not tabular digits, and runs
		// about 8 % wider than a date, so in a half it is set one role below the
		// value (13 below 11.5rem, 12 below 9.75rem). A refused empty half at a 360
		// phone needed 77px in 74 at 13px (fix2-placeholder.mjs).
		'@min-[9.75rem]:@max-[11.5rem]:placeholder:text-body @max-[9.75rem]:placeholder:text-meta'
	].join(' ');
	/**
	 * Room for a year typed one or two digits too long (`01.03.20266`): the
	 * reader names it on leave („Das Jahr hat eine Ziffer zu viel.") instead
	 * of the tenth character silently swallowing the key, as the smart
	 * engine does (it has no cap at all).
	 */
	const MASK_MAX = 12;
	/** The calendar zone of a paired date narrows with the field (see `PAIR_INPUT`). */
	const PAIR_TRIGGER = '@min-[9rem]:@max-[11rem]:w-[min(2.25rem,36px)] @max-[9rem]:w-[min(2rem,32px)]';

	/** The date of `size="strong"`, as the smart engine draws it (`.smart-strong`): in a field too
	 *  narrow for a whole date at that size it is firmer only. */
	const STRONG_INPUT =
		'font-semibold placeholder:font-normal @min-[12rem]:text-(length:--text-title-s) @min-[12rem]:pointer-fine:text-(length:--text-title-s)';

	const compactInput = $derived(
		cn(
			FIELD_CLASS,
			// The end inset keeps the digits clear of the calendar trigger, which is
			// 44 px at any text size (DatePicker); an
			// invalid field moves FIELD_CLASS's alert icon just inside it. A
			// read-only field has no trigger: FIELD_CLASS paints its lock there.
			'tabular-nums',
			!readonly && 'pe-[min(2.75rem,44px)] aria-invalid:pe-[calc(min(2.75rem,44px)+1.5rem)] aria-invalid:bg-position-[right_calc(min(2.75rem,44px)+0.125rem)_center] rtl:aria-invalid:bg-position-[left_calc(min(2.75rem,44px)+0.125rem)_center]',
			// The wrapper takes the width a scope names, so the button stays inside.
			'w-full',
			// A row control takes the row height of its scope (40px, 44px under a
			// finger, 32px in a compact scope), as every control in a row does.
			size === 'row' && '[--au-control-h-md:var(--au-control-h-row)]',
			// No line box around it: without its height a read-only field would
			// stand lower than its neighbours.
			'block',
			// The paired date: the same field, as tall as the
			// Betrag's hero shell beside it, so the row shares one top and one
			// bottom edge without the date wearing a second display figure.
			size === 'pair' && PAIR_INPUT,
			size === 'strong' && STRONG_INPUT,
			className
		)
	);

	/** Read-only and nothing else to show: an invalid or a disabled field keeps that look. */
	const locked = $derived(readonly && !ariaInvalid && !disabled);

	const heroInput = $derived(
		cn(HERO_INPUT, HERO_MASK, 'text-[color:var(--ink-900)]', ariaInvalid ? 'pr-2' : 'pr-2.5 sm:pr-4', locked && READONLY_FIGURE)
	);

	// The hero's calendar trigger: the 24px prefix box is its visible target,
	// and its hit area grows to exactly the prefix ZONE — from the shell's inner
	// edge to where the text input starts (6+24+2 = 32px on a phone, 14+24+8 =
	// 46px from sm) and the shell's full 56px height. The picker's default
	// extension was a centred 44px, which reached 8px into the input on a phone
	// and stole taps meant for the value. On a phone 44px of width is not there
	// to give without clipping a full date at 375px (see HERO_PREFIX), so the
	// zone is the honest maximum; it still clears the 24px minimum by a margin.
	// In a narrow half the picker's 44px box is 24px again, or the year is cut.
	const heroTrigger = cn(
		HERO_PREFIX,
		'@max-[9rem]:min-w-6 sm:@max-[12rem]:min-w-6',
		'before:left-[-6px] before:w-8 before:translate-x-0 sm:before:left-[-14px] sm:before:w-[46px]'
	);

	// The calendar needs a name for its grid and its sheet title. A caller with a
	// FieldGroup has a visible <label>, which `aria-label` mirrors only when there
	// is none — so this falls back rather than inventing a second source.
	const pickerLabel = $derived(label ?? ariaLabel ?? chrome.pickerLabel);
</script>

<!-- Inside a FieldGroup the root dissolves (`display: contents`), so its
     parts become the group's own rows: the group's error line can then sit
     directly under the control and the quick chips move after it (`order`),
     instead of the message landing below the chips. Outside a
     group it stays a column of its own. -->
<div
	class="flex flex-col gap-[var(--space-label,0.375rem)] [[data-slot=field-group]>&]:contents"
	data-slot="date-field-root"
>
	{#if variant === 'hero'}
		<div
			class={cn(HERO_WRAP, ariaInvalid && HERO_WRAP_ERROR, className)}
			style="--hero-accent: var(--ink-500)"
			data-slot="date-field"
			data-hero-shell
			data-testid={wrapperTestId}
		>
			{#if readonly}
				<!-- Read-only has no calendar to open: the trigger goes (a
				     disabled button, whose :disabled dimmed the label as if
				     the whole field were off) and the lock takes its glyph's place, so
				     the figure keeps its ruler. Invalid or disabled, the glyph stays. -->
				<span class={cn(HERO_PREFIX, locked && READONLY_GLYPH)} aria-hidden="true" data-slot="date-field-glyph"
					>{#if locked}<FieldLock />{:else}<CalendarIcon class="size-5" />{/if}</span
				>
			{:else}
				<DatePicker
					bind:triggerEl
					{value}
					{min}
					{max}
					{minError}
					{maxError}
					{years}
					{quick}
					quickPlace={inCalendar ? 'head' : 'foot'}
					{disabled}
					label={pickerLabel}
					pickerId={uid}
					variant="hero"
					class={heroTrigger}
					onselect={setFromPicker}
				/>
			{/if}
			<input
				{id}
				type="text"
				inputmode="numeric"
				autocomplete="off"
				placeholder={datePlaceholder(chrome, order)}
				maxlength={MASK_MAX}
				bind:this={inputEl}
				value={display}
				oninput={onInput}
				onblur={onBlur}
				onkeydown={onKeydown}
				{required}
				data-required-message={requiredMessage || undefined}
				{disabled}
				{readonly}
				aria-invalid={ariaInvalid ? 'true' : undefined}
				aria-describedby={describedBy}
				aria-label={ariaLabel}
				data-testid={inputTestId}
				data-component="date-field"
				class={heroInput}
			/>
			{#if ariaInvalid}
				<CircleAlertIcon
					class={cn(HERO_INVALID_ICON, 'me-2.5 @min-[12.01rem]:me-3')}
					aria-hidden="true"
					data-slot="hero-invalid-icon"
				/>
			{/if}
			<input type="hidden" {name} value={iso} {disabled} />
		</div>
	{:else}
		<!-- The pair's wrapper is the container its steps answer to. Inline-size
		     containment drops the content from the wrapper's intrinsic width, so
		     it is declared (the 138px a full date needs at 16px), as HERO_WRAP
		     does: in a shrink-to-fit parent the field must not collapse. -->
		<div
			class={[
				'relative max-w-[var(--au-field-width,none)]',
				size === 'pair' && '@container [contain-intrinsic-inline-size:8.625rem]',
				size === 'strong' && '@container [contain-intrinsic-inline-size:12.625rem]'
			]}
			style:--au-field-width={fieldWidthKnob(width)}
			data-slot="date-field"
			data-testid={wrapperTestId}
		>
			<input
				{id}
				type="text"
				inputmode="numeric"
				autocomplete="off"
				placeholder={datePlaceholder(chrome, order)}
				maxlength={MASK_MAX}
				bind:this={inputEl}
				value={display}
				oninput={onInput}
				onblur={onBlur}
				onkeydown={onKeydown}
				{required}
				data-required-message={requiredMessage || undefined}
				{disabled}
				{readonly}
				aria-invalid={ariaInvalid ? 'true' : undefined}
				aria-describedby={describedBy}
				aria-label={ariaLabel}
				data-testid={inputTestId}
				data-component="date-field"
				class={compactInput}
			/>
			<input type="hidden" {name} value={iso} {disabled} />
			{#if !readonly}
				<DatePicker
					bind:triggerEl
					{value}
					{min}
					{max}
					{minError}
					{maxError}
					{years}
					{quick}
					quickPlace={inCalendar ? 'head' : 'foot'}
					{disabled}
					label={pickerLabel}
					pickerId={uid}
					variant="compact"
					class={size === 'pair' ? PAIR_TRIGGER : undefined}
					onselect={setFromPicker}
				/>
			{/if}
		</div>
	{/if}

	<!--
		The format, once, for screen readers only. A sighted person reads it off
		the placeholder; a screen-reader user was told the label and then left to
		guess whether dots were required. They are not, and now the field says so.
	-->
	<span id={formatHintId} class="sr-only">
		{chrome.digitsHint}
	</span>

	<!--
		`--sev-critical-text`, not `--sev-critical`: the fill token measures
		3.37:1 against the card in dark mode, under the 4.5:1 an error sentence
		needs, while the text token measures 6.5:1 in both themes. No icon on
		this line: the field draws it (FIELD_CLASS inside the compact field,
		HERO_INVALID_ICON at the hero's ruler), and one error shows one icon.
		The live region is always there, so the sentence is announced when a
		blur check makes it appear; empty, a negative margin gives back the gap.
	-->
	<div aria-live="polite" data-slot="date-field-error-live" class="empty:mt-[calc(-1*var(--space-label,0.375rem))]">{#if errorMessage !== null}<span
				id={errorId}
				class="block text-meta font-medium text-balance text-severity-critical-text"
				data-slot="date-field-error"
				data-testid="date-field-error">{errorMessage}</span
			>{/if}</div>

	{#if picks.length > 0 && !readonly && !inCalendar}
		<div class="[[data-slot=field-group]>[data-slot=date-field-root]>&]:order-1">
			<DateQuickPicks
				{picks}
				value={iso}
				{disabled}
				label={chrome.quickGroup}
				testIdPrefix={quickTestIdPrefix}
				onpick={setFromPicker}
			/>
		</div>
	{/if}
</div>
