<!--
	DateField — the ONE date field. The sizes of one control:

	- `size="field"` (default), `size="strong"` and `size="row"`: the compact 44px form control
	  (`row` takes the row height of its scope, 40px in a toolbar). Everyday dates in member
	  forms, settings, dialogs and rows. Pinned testid `datefield-input`.
	- `size="hero"`: the date that shares a row with a Betrag in an entry
	  form. Pinned testids `date-field` and `date-field-input`. How it looks
	  is the `heroAnatomy` knob (owner decision):
	  - `figure` (default, the owner's pick B): the Betrag's twin, the hero
	    anatomy of AmountField (`ui/hero-field/hero-field-class.ts`):
	    calendar glyph leading, the date as a bold right-aligned figure. In
	    a HeroPair the figure takes the Betrag's size (one size, never
	    stepped down on its own), and the pair stacks where a whole date
	    would not fit beside the Betrag.
	  - `field`: the field grammar every other date wears (value in the
	    field's weight, calendar trigger at the trailing edge), at the hero
	    shell's 56px so the row keeps one top and one bottom edge. The
	    first shipped form.

	Both are chromes over `DateFieldCore` — ONE mask, ONE parser, ONE set of
	error sentences. `ui/hero-field`'s DateField is a deprecated shim
	that renders this with `size="hero"`.

	TWO ENGINES, ONE FIELD (smart inputs landing, 29.10.2026). `engine` picks
	what runs inside the same anatomy:
	  - `mask` (DateFieldCore): the field main shipped until the flip; it posts
	    the ISO date in a hidden input under `name`.
	  - `smart` (SmartDateField): the same contract on the smart-field
	    foundation, plus words (`gestern`, `letzten Fr`), the year that arrives
	    on its own, arrow steps and the one live line. It posts the ISO date
	    through `formdata`; without JavaScript the visible text goes under
	    `name` and the server reads it with `parseDateText`.
	DATE_ENGINE below is the shipped default, one word, and the one place
	the owner's decision lands: `smart` (A, the shipped engine; a consuming
	app's server reads the posted dates with `parseDateText`, which also
	reads a no-JS post) or `mask` (B, the engine that shipped before). Both
	engines are imported statically: a form never swaps one for the other
	while it loads.
	There is no second date component: SmartDateField is this field's engine,
	not exported on its own.
-->
<script lang="ts" module>
	import { DEV } from 'esm-env';
	import DateFieldCore, { type DateFieldCoreProps } from './DateFieldCore.svelte';
	import { useAurora } from '../_shared/aurora-context.js';
	import type { HeroCalendarAt } from './date-trail.js';
	import SmartDateField, { type SmartDateFieldProps } from './SmartDateField.svelte';

	export type DateEngine = 'mask' | 'smart';

	/**
	 * The shipped engine: `smart` (A, shipped)
	 * or `mask` (B, the engine). One word for the whole app.
	 */
	export const DATE_ENGINE: DateEngine = 'smart';

	/** What only the smart engine reads; the mask engine ignores it. */
	export type SmartDateOptionsProps = Pick<
		SmartDateFieldProps,
		| 'today'
		| 'direction'
		| 'phrases'
		| 'yearRequired'
		| 'plausible'
		| 'stepKeys'
		| 'echo'
		| 'keyboard'
		| 'fieldCharge'
		| 'refusal'
		| 'problemLook'
		| 'statusAt'
		| 'seededCheck'
		| 'timing'
		| 'hint'
		| 'keepHint'
		| 'placeholder'
		| 'error'
		| 'messages'
		| 'onstate'
		| 'openAt'
	>;

	export type { DateQuick, DateQuickAt, DateQuickName, DateQuickOption } from './quick-picks.js';

	export type HeroDateAnatomy = 'field' | 'figure';

	/**
	 * The shipped look of `size="hero"` (the `heroAnatomy` default). `figure`
	 * matches the figure of an amount field beside it; `field` uses the field
	 * grammar at 56px.
	 */
	export const HERO_DATE_ANATOMY: HeroDateAnatomy = 'figure';

	/**
	 * The public contract: the whole core minus the chrome knobs, which this
	 * file sets from `size`.
	 */
	export type DateFieldProps = Omit<
		DateFieldCoreProps,
		'variant' | 'inputTestId' | 'wrapperTestId' | 'size'
	> & {
		/**
		 * `field` (default, 44px), `strong` (the same field with a firmer and slightly larger date,
		 * beside a MoneyField `size="strong"`), `row` (the row height of its scope: 40px, 44 under a
		 * finger) or `hero` (the large date beside a large amount).
		 */
		size?: 'field' | 'strong' | 'row' | 'hero';
		/**
		 * `size="hero"` only: `figure` (the amount's twin) or `field` (the
		 * field grammar at 56px). Defaults to `HERO_DATE_ANATOMY`; set it only to
		 * show both side by side in a specimen.
		 */
		heroAnatomy?: HeroDateAnatomy;
		/**
		 * `size="hero"` only, with the `figure` of the smart engine: the calendar
		 * at the `start` (default), as the sign of an amount beside it, or at the
		 * `end`, as in every other date field, for a large date above plain ones.
		 */
		calendarAt?: HeroCalendarAt;
		/**
		 * `mask` (the classic mask) or `smart` (words, year, steps, the
		 * live line). Defaults to `DATE_ENGINE`; set it only to show both side by
		 * side in a specimen, or in a form that has adopted the smart engine.
		 */
		engine?: DateEngine;
		/**
		 * Fires with the ISO date (or `""`) after the person changed `value`:
		 * the field writes it, reads it back and fires only when it changed,
		 * with the value read (a controlled `bind:value` that refuses the write
		 * gets no call). The mask engine commits on leave, on Enter and on a
		 * chip or calendar pick; the smart engine on every edit that changes the
		 * date (a keystroke that completes or breaks it, a chip, the calendar,
		 * the settle on leave). Never when the caller sets `value`, nor when a
		 * new `min`, `max` or today re-judges the shown date. `onchange` fires
		 * at the same moments with the same value.
		 */
		onValueChange?: (value: string) => void;
	} & Partial<SmartDateOptionsProps>;
</script>

<script lang="ts">
	let {
		size = 'field',
		heroAnatomy = HERO_DATE_ANATOMY,
		calendarAt,
		engine = DATE_ENGINE,
		value = $bindable(''),
		onValueChange,
		today,
		direction,
		phrases,
		yearRequired,
		plausible,
		stepKeys,
		echo,
		keyboard,
		fieldCharge,
		refusal,
		problemLook,
		statusAt,
		seededCheck,
		timing,
		hint,
		keepHint,
		placeholder,
		error,
		messages,
		onstate,
		openAt,
		...props
	}: DateFieldProps = $props();

	// Smart-only props on the mask engine do nothing: say so while developing,
	// instead of a silently ignored `echo` or `keyboard`.
	if (DEV) {
		$effect(() => {
			if (engine === 'smart') return;
			const given = Object.entries({ direction, phrases, yearRequired, plausible, stepKeys, echo, keyboard, fieldCharge, refusal, problemLook, statusAt, calendarAt, seededCheck, timing, hint, keepHint, placeholder, error, messages, onstate, openAt })
				.filter(([, v]) => v !== undefined)
				.map(([k]) => k);
			if (given.length) {
				console.warn(`DateField: ${given.join(', ')} only take effect with engine="smart"; the mask engine ignores them.`);
			}
			if (size === 'hero' && heroAnatomy === 'figure' && props.width && props.width !== 'full')
				console.warn('DateField: the mask engine\'s hero figure fills its column; `width` has no effect there.');
		});
	}

	/**
	 * The app's today (AuroraContext; the reference app counts in Europe/Berlin),
	 * like the mask, the calendar and the server parser: never the
	 * device's day, which differs around midnight and from abroad.
	 */
	const aurora = useAurora();
	const smartToday = $derived(today ?? aurora.today());

	/** The first two picks keep the test ids callers have pinned (`date-field-quick-heute`). */
	const QUICK_TESTID_KEYS = { today: 'heute', yesterday: 'gestern' } as const;

	/** Both engines call this after a write that changed `value`, with the value read back. */
	const report = (iso: string) => {
		props.onchange?.(iso);
		onValueChange?.(iso);
	};

</script>

{#snippet smartField(variant: 'compact' | 'hero', smartSize: 'field' | 'strong' | 'row' | 'pair', inputTestId: string, wrapperTestId: string | undefined = undefined)}
	<SmartDateField
		name={props.name}
		bind:value
		required={props.required}
		requiredMessage={props.requiredMessage}
		disabled={props.disabled}
		readonly={props.readonly}
		id={props.id}
		min={props.min}
		max={props.max}
		minError={props.minError}
		maxError={props.maxError}
		quick={props.quick}
		quickAt={props.quickAt}
		years={props.years}
		label={props.label}
		aria-invalid={props['aria-invalid']}
		aria-describedby={props['aria-describedby']}
		aria-label={props['aria-label']}
		class={props.class}
		onchange={report}
		quickTestIdPrefix={props.quickTestIdPrefix ?? 'date-field-quick'}
		quickTestIdKeys={QUICK_TESTID_KEYS}
		size={smartSize}
		width={props.width}
		{variant}
		{calendarAt}
		{inputTestId}
		{wrapperTestId}
		today={smartToday}
		{direction}
		{phrases}
		{yearRequired}
		{plausible}
		{stepKeys}
		{echo}
		{keyboard}
		{fieldCharge}
		{refusal}
		{problemLook}
		{statusAt}
		{seededCheck}
		{timing}
		{hint}
		{keepHint}
		{placeholder}
		{error}
		{messages}
		{onstate}
		{openAt}
	/>
{/snippet}

<!--
	`wrapperTestId` only on the hero: `AusgabeFields` puts both sizes on one
	surface, and a second `date-field` testid would make every strict
	`getByTestId` on it ambiguous.
-->
{#snippet maskField()}
	{#if size === 'hero' && heroAnatomy === 'figure'}
		<DateFieldCore
			{...props}
			bind:value
			onchange={report}
			variant="hero"
			inputTestId="date-field-input"
			wrapperTestId="date-field"
		/>
	{:else if size === 'hero'}
		<DateFieldCore
			{...props}
			bind:value
			onchange={report}
			size="pair"
			variant="compact"
			inputTestId="date-field-input"
			wrapperTestId="date-field"
		/>
	{:else}
		<DateFieldCore {...props} bind:value onchange={report} {size} variant="compact" inputTestId="datefield-input" />
	{/if}
{/snippet}

{#if engine === 'smart'}
	{#if size === 'hero' && heroAnatomy === 'figure'}
		{@render smartField('hero', 'field', 'date-field-input', 'date-field')}
	{:else if size === 'hero'}
		{@render smartField('compact', 'pair', 'date-field-input', 'date-field')}
	{:else}
		{@render smartField('compact', size, 'datefield-input')}
	{/if}
{:else}
	{@render maskField()}
{/if}
