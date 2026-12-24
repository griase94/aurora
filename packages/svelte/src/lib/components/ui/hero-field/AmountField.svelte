<!--
	AmountField — the Betrag of an app form, as a skin of MoneyField.

	The field IS MoneyField (one money anatomy):
	`size="hero"` is MoneyField's hero (the AmountField anatomy it was
	built on: figure 700, the € in text-title-s, the sign box, the money
	accent), `size="field"` its 44px default size in ink. This file only keeps
	the app's AmountField contract, so its call sites need no edit:

	- `value` is a display string in the field's locale (`"12,50"` in
	  German), read like a paste: `"12"` is 12,00 €, never 12 cents
	  (MoneyField's `text`, not `cents`).
	- `locale` and `currency` come from AuroraContext unless given; with no
	  currency anywhere the field is a plain number (MoneyField's rule).
	- `onchange(cents | null)` fires on a change, never on mount.
	- The form receives INTEGER CENTS under `name`, through a hidden
	  input as before: MoneyField itself takes no name here, so a no-JS post
	  can never be read as cents it is not (a typed `1250` means 1.250,00 €,
	  a posted `1250` is 12,50 €; only the hidden input says cents).
	- `max` defaults to HERO_AMOUNT_MAX_CENTS, 9.999.999,99 €, the widest
	  figure the hero is set for: a larger amount is refused in the field
	  („Höchstens …") before the server answers. The app's Betrag cap
	  (`MAX_BETRAG_CENTS`) is the same number, pinned by a test in the reference app.

	The decimal rule lives on in MoneyField: a third decimal is refused at the caret with
	its reason (moneyThirdDecimal), never rounded and never silent.
-->
<script lang="ts" module>
	import { MoneyField, moneyConfig, parseMoneyText } from '../money-field/index.js';
	import type { MoneyInvalidFigure } from '../money-field/money-looks.js';
	import { signCaptionText } from './SignCaption.svelte';
	import { signCaptionMessages, type SignCaptionMessages } from './messages.js';
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	import type { Verdict } from '../smart-field/index.js';

	/**
	 * `neutral`: an amount that is no money role of the Verein's books, such as
	 * a member's own Auslage on the submit form (it comes back to them): ink,
	 * no plum edge or sign.
	 */
	/**
	 * The default upper bound in cents, inclusive: 9.999.999,99 €, the widest
	 * figure the hero is set for. Core owns it (no domain import); the
	 * app's Betrag cap `MAX_BETRAG_CENTS` equals it, and
	 * a test in the reference app fails if the two ever part.
	 */
	export const HERO_AMOUNT_MAX_CENTS = 999_999_999;

	export type AmountType = 'ausgabe' | 'einnahme' | 'spende' | 'neutral';
	export type AmountSign = 'minus' | 'plus' | 'none';
	/**
	 * `hero` (default): the 56px Betrag of an entry form, the figure in its
	 * money accent. `field`: a plain 44px form field, ink value in the body
	 * size, for an amount among ordinary fields (a Beitragssatz beside its
	 * Fälligkeit and Beschluss).
	 */
	export type AmountFieldSize = 'hero' | 'field';

	/**
	 * how a SIGNED hero (an Ausgabe's −, an
	 * Einnahme's or a Spende's +) offers sums on a phone. In the signed hero
	 * MoneyField's round ＋ key sat beside the sign („− 42,00 € (+)") and read
	 * as a sign toggle.
	 *  - `key` (A, main's): the round ＋ key in the field;
	 *  - `line` (B, recommended): „+ Betrag" as a labelled action in the line,
	 *    outside the figure, with the live sum before it;
	 *  - `text` (C): the text keyboard (it has a +), no key;
	 *  - `off` (D): plain amounts on a phone, sums only with a keyboard.
	 * An unsigned hero and the field size keep MoneyField's own default.
	 */
	export type HeroPhoneSums = 'key' | 'line' | 'text' | 'off';
	export const HERO_PHONE_SUMS: HeroPhoneSums = 'line';

	export interface AmountFieldProps {
		/** Name of the hidden integer-cents input submitted with the form. */
		name: string;
		/** Initial display value in the field's locale (`"12,50"` in German). */
		value?: string;
		/** Overrides of this instance's words (the signCaption family). */
		messages?: Partial<SignCaptionMessages>;
		/** ISO 4217. Default: AuroraContext's currency (none: a plain number). */
		currency?: string;
		/** BCP 47. Default: AuroraContext's locale. */
		locale?: string;
		/** Transaction-type accent (default ausgabe/plum). */
		type?: AmountType;
		/** Optional leading sign glyph. */
		sign?: AmountSign;
		/** `field` (default) is a regular form field; `hero` is the large Betrag figure of a booking form. */
		size?: AmountFieldSize;
		/** Upper bound in cents, inclusive. Default `HERO_AMOUNT_MAX_CENTS` (9.999.999,99 €). */
		max?: number;
		required?: boolean;
		disabled?: boolean;
		id?: string;
		placeholder?: string;
		'aria-invalid'?: boolean;
		'aria-describedby'?: string;
		class?: string;
		/** Fires with the parsed cents (or null when empty/invalid). */
		onchange?: (cents: number | null) => void;
		/**
		 * The field's verdict on what it holds (`empty`, `partial`, `valid`,
		 * `invalid` …), for the form's gate line (gateGap): a 0,00 in a
		 * required Betrag is wrong, not missing.
		 */
		onverdict?: (verdict: Verdict) => void;
		/**
		 * Signed hero only: set it only to compare. Default `HERO_PHONE_SUMS`.
		 * @studio
		 */
		phoneSums?: HeroPhoneSums;
		/**
		 * Treat the pointer as coarse, for a specimen that shows the touch layout. Default: the media query.
		 * @studio
		 */
		touch?: boolean;
		/**
		 * Hero on a touch screen: set it only to compare. Default `MONEY_HERO_TOUCH_SIZE`.
		 * @studio
		 */
		touchSize?: 'role' | 'fit';
		/**
		 * Hero while invalid: set it only to compare. Default `MONEY_INVALID_FIGURE`.
		 * @studio
		 */
		invalidFigure?: MoneyInvalidFigure;
	}

	// The accent colours the sign, the € glyph and the amount itself. The green
	// takes its AA rung (5.4:1 plum, 5.7:1 violet; the green fill is 3.18:1, and
	// the figure sits under the large-text threshold on a phone).
	const accentVar: Record<AmountType, string> = {
		ausgabe: 'var(--type-ausgabe)',
		einnahme: 'var(--einnahme-ink-aa)',
		spende: 'var(--type-spende)',
		neutral: 'var(--ink-900)'
	};

	/**
	 * The seed's cents, read as the field reads it (a paste into an empty
	 * field), in the field's locale and currency (`XXX`: a plain number).
	 */
	function seedCents(value: string, locale: string, currency: string | undefined): number | null {
		if (value.trim() === '') return null;
		const r = parseMoneyText(value, moneyConfig({ locale, currency: currency ?? 'XXX' }));
		return r.rounded ? null : r.minor;
	}
</script>

<script lang="ts">
	let {
		name,
		value = '',
		currency,
		locale,
		messages: ownMessages,
		type = 'ausgabe',
		sign = 'none',
		size = 'hero',
		max = HERO_AMOUNT_MAX_CENTS,
		required = false,
		disabled = false,
		id,
		placeholder,
		'aria-invalid': ariaInvalid,
		'aria-describedby': ariaDescribedBy,
		class: className,
		onchange,
		onverdict,
		phoneSums: phoneSumsProp,
		touch,
		touchSize,
		invalidFigure
	}: AmountFieldProps = $props();
	const signT = useMessages(signCaptionMessages, () => ownMessages);
	const aurora = useAurora();

	const signed = $derived(size === 'hero' && sign !== 'none');
	const phoneSums = $derived(signed ? (phoneSumsProp ?? HERO_PHONE_SUMS) : 'key');

	// `$props.id()` has to BE the initializer of its own declaration.
	const uid = $props.id();
	const fieldId = $derived(id ?? `${uid}-betrag`);

	// `value` seeds the field once (uncontrolled, as before); the cents follow
	// the person's edits through MoneyField's `cents`.
	// svelte-ignore state_referenced_locally
	let cents = $state<number | null>(seedCents(value, locale ?? aurora.locale, currency ?? aurora.currency));
	// svelte-ignore state_referenced_locally
	const seedText = value;
</script>

<div class="contents" data-slot="amount-field" data-size={size} data-testid="amount-field">
	<MoneyField
		id={fieldId}
		bind:cents
		text={seedText}
		{currency}
		{locale}
		size={size === 'hero' ? 'hero' : 'default'}
		accent={size === 'hero' ? accentVar[type] : undefined}
		sign={size === 'hero' ? sign : 'none'}
		{max}
		{required}
		{disabled}
		{placeholder}
		invalid={ariaInvalid === true}
		describedBy={ariaDescribedBy}
		oncents={(c) => onchange?.(c)}
		onstate={onverdict ? (st) => onverdict(st.verdict) : undefined}
		{phoneSums}
		{touch}
		heroTouchSize={touchSize}
		{invalidFigure}
		signSentence={signed && type !== 'neutral' ? signCaptionText(type, signT) : undefined}
		class={className}
		data-testid="amount-field-input"
	/>
	<input type="hidden" {name} value={cents ?? ''} {disabled} />
</div>
