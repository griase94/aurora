<!--
	MoneyField — the amount field that calculates.

	Three receipts, one field: type `12,50 + 3,20 + 8,90` and the line keeps
	the sum as you go (`= 24,60 €`). Leave the field and it settles to `24,60`,
	with the working one tap away: „Aus 12,50 + 3,20 + 8,90 gerechnet ·
	Rechenweg zeigen". `3 × 4,50` just works; `10 : 3` says it rounded; a third
	decimal, a letter, a leading minus are refused with a reason, never dropped.
	Paste from anywhere: a bank statement, a spreadsheet column or a list in
	one line (summed), and when a pasted line or a `1,234` could mean two
	amounts, the field asks instead of picking.

	Two channels, never one: `cents` (number | null) is the money, `text` is
	what the person typed. A digits-only text is never read as minor units.

	The currency stands where the locale writes it, at the formatter's gap
	(owner decision, 29.09): after the value in the overlay
	(`12,50 €`), or before it as a lead (`£12.50`). When the text no
	longer fits, a trailing symbol moves to the edge instead of drifting. Hero
	size: the value is right-aligned against the symbol, and an optional sign
	glyph leads (the product maps ausgabe / einnahme / spende to `accent`).
	A refused key makes the symbol step aside, so the popped glyph has room.

	On phones (coarse pointer) a quiet `＋` key sits after the symbol:
	the decimal pad has no plus. It arrives with the first digit; a tap types
	`+` through the engine; focus and the keyboard stay.

	When a sum collapses to its result, the result lands: its ink arrives from
	the accent and settles (420 ms; a colour step under reduced motion).

	Forms get integer cents under `name` through `formdata` (display ≠
	payload). Without JS the typed text is posted and the server reads it with
	`parseMoneyText` from money-paste.ts: same rules, same module.
-->
<script lang="ts" module>
	/**
	 * The smallest the hero figure gets when the formatted amount is wider
	 * than its column (px): the IBAN's rest-fit floor, the type ramp's
	 * `text-body` step. Under it, the figure scrolls.
	 */
	export const MONEY_HERO_FIT_FLOOR = 13;

	/**
	 * The hero figure's size on a touch screen (decision;
	 * iOS Safari zooms into a focused input under 16 px):
	 *  - `role` (C, shipped): the column's role steps never go under 16 px on
	 *    a coarse pointer, so a usual amount is 16 px; only a figure that does
	 *    not fit its room steps below (the fit, down to MONEY_HERO_FIT_FLOOR),
	 *    so every digit still shows (15 px at 360 to 412 for short figures, from the role steps, not from fitting);
	 *  - `fit` (A): the role steps as on a desktop (15 px in a narrow pair
	 *    column), and the fit below them.
	 * B (16 px always, a long figure scrolls) is a specimen page's CSS only: it
	 * shows the blocker again („123.456,7 €" at 320).
	 */
	export type MoneyHeroTouchSize = 'role' | 'fit';
	export const MONEY_HERO_TOUCH_SIZE: MoneyHeroTouchSize = 'role';
	import type { ProblemLook } from '../smart-field/problem-look.js';
	import type { FieldWidth } from '../_shared/control-size.js';
	import type {
		MoneyComposingLook,
		MoneyHeroTap,
		MoneyInvalidFigure,
		MoneySignPlace,
		MoneySumInk,
		MoneySumPlace
	} from './money-looks.js';
	import type {
		FieldCharge,
		RefusalMode,
		SmartFieldState,
		TimingOptions,
		Validation
	} from '../smart-field/index.js';
	import type { MoneyGroupCut, MoneyPasteBeside } from './money-expr.js';
	import type { MoneyMessages } from './money-messages.js';
	import type { MoneyParsed } from './money-mask.js';

	export interface MoneyFieldProps {
		id: string;
		/** Form name; the form receives integer minor units (cents) under it. */
		name?: string;
		/**
		 * `$bindable`. The amount in minor units while the value is valid, else
		 * null. The only money channel: seed with it, read it back from it.
		 */
		cents?: number | null;
		/**
		 * `$bindable`. The text as typed (`12,50+3,20`), for drafts and display.
		 * While `groupCut` asks, the amount in question ends in a `?` (`1,23?`), and a field seeded
		 * with that asks again.
		 * A seed is read like a paste, never as minor units: `"12"` is 12,00.
		 * When both are given, `cents` wins.
		 */
		text?: string;
		/**
		 * ISO 4217. Default: AuroraContext's currency. Aurora names none: with
		 * no currency anywhere the field reads and prints a plain number (two
		 * decimals, no symbol) and development warns once.
		 */
		currency?: string;
		/** A BCP 47 language tag. Default: AuroraContext's locale. */
		locale?: string;
		/** Default false: the sign is the accent glyph, not a character. */
		allowNegative?: boolean;
		/** Lower bound in minor units (cents), inclusive: under it the line says “At least …”. */
		min?: number;
		/** Upper bound in minor units (cents), inclusive: over it the line says “At most …”. */
		max?: number;
		/** Expressions on/off (a unit price may want plain numbers). Default true. */
		calculate?: boolean;
		/**
		 * A paste with other numbers beside its one amount (`Invoice 4711 250.00`): `ask` (default)
		 * takes nothing and offers the amount as a chip; `take` takes the amount and says in the line
		 * what it left out, where every other number is a date or a reference (`Invoice 4711`, `#12`).
		 * Every other text (`48.90 of which 7.81`, `Room 214 $80.00`) is asked about either way.
		 */
		pasteBeside?: MoneyPasteBeside;
		/**
		 * A grouped amount cut by a deletion (`1,234.00` without its last four characters): `digits`
		 * (default) keeps the digits and sets the groups anew (`123`); `ask` leaves the text (`1,23`)
		 * and offers both readings as chips (123.00 and 1.23). Until one is taken there is no amount.
		 */
		groupCut?: MoneyGroupCut;
		/** The `＋` key on coarse pointers. Default true. */
		plusKey?: boolean;
		/**
		 * How sums are typed on a phone: `key` (default) the decimal pad plus the in-field ＋ key; `line` the decimal pad with a labelled “+ Amount” action in the field's line; `text` the text keyboard whenever the field calculates; `off` plain amounts on coarse pointers, sums only with a keyboard.
		 * @studio
		 */
		phoneSums?: 'key' | 'line' | 'text' | 'off';
		/**
		 * Treat the pointer as coarse (a kiosk, a preview of the phone layout).
		 * Default: read from `(pointer: coarse)`.
		 */
		touch?: boolean;
		/**
		 * The sign in words (“Booked as an expense with a minus.”), the hint a
		 * signed hero rests on. While the line offers its own voice (`phoneSums`
		 * “+ Amount”), the description keeps this sentence, so a screen reader
		 * never loses what the sign means. AmountField passes it.
		 */
		signSentence?: string;
		/**
		 * Hero on a touch screen: set it only to compare. Default `MONEY_HERO_TOUCH_SIZE`.
		 * @studio
		 */
		heroTouchSize?: MoneyHeroTouchSize;
		/**
		 * What a sum shows after leave: `result` (default) the result, with
		 * “Sum of … · Show working” in the line; `expression` the
		 * working stays in the field, the result in the line; `ghost` the
		 * result, with the working small beside it.
		 */
		afterLeave?: 'result' | 'expression' | 'ghost';
		/** Operator glyphs in the input: as typed (default) or `× : −`. */
		glyphs?: 'typed' | 'math';
		/**
		 * The symbol where the locale writes it (default), at the formatter's gap in the
		 * default size, or always at the trailing edge.
		 */
		currencyPlace?: 'hairline' | 'edge';
		/** Hero skins: a CSS colour for the value, sign, symbol and edge (`var(--type-ausgabe)`). */
		accent?: string;
		/** Hero skins: a leading sign glyph. */
		sign?: 'minus' | 'plus' | 'none';
		/**
		 * While an expression is in the field: where the € and the sign go (default `MONEY_COMPOSING`).
		 * @studio
		 */
		composingLook?: MoneyComposingLook;
		/**
		 * While a sum is typed: the hero sign's opacity (default `MONEY_SIGN_DIM`).
		 * @studio
		 */
		composingSignDim?: number;
		/**
		 * How the live sum is set in the line (default `MONEY_SUM_INK`).
		 * @studio
		 */
		sumInk?: MoneySumInk;
		/**
		 * Hero: where the live sum and the working stand in the line (default `MONEY_SUM_PLACE`).
		 * @studio
		 */
		sumPlace?: MoneySumPlace;
		/**
		 * What a pointer that focuses a prefilled hero does (default `MONEY_HERO_TAP`).
		 * @studio
		 */
		heroTap?: MoneyHeroTap;
		/**
		 * Hero, while invalid: whether sign, figure and € keep the money colour (default `MONEY_INVALID_FIGURE`).
		 * @studio
		 */
		invalidFigure?: MoneyInvalidFigure;
		/**
		 * Hero: the sign in its box at the leading edge, or hugging the figure (default `MONEY_SIGN_PLACE`).
		 * @studio
		 */
		signPlace?: MoneySignPlace;
		/** How the field says no: `escalate` (default), `pop` or `tint`. */
		refusal?: RefusalMode;
		/**
		 * How a shown problem looks. Default `PROBLEM_LOOK`.
		 * @studio
		 */
		problemLook?: ProblemLook;
		/**
		 * The field's own charge drawing: the ring at the trailing edge, the
		 * bottom edge, both, or `none` (default: an amount has no progress of
		 * its own to draw). What they draw is the same number the
		 * action reads: `chargeOf` (the product's, else the steady default), so
		 * a product that passes `chargeOf` (a budget used, say) and
		 * `fieldCharge="ring"` sees the ring follow it.
		 */
		fieldCharge?: FieldCharge;
		/**
		 * Keep the ring at rest (foundation `ringAtRest`): with a ring in
		 * `fieldCharge`, the ring stays after the pause and on leave and shows
		 * the charge (a budget at 0.50 stays visible with no check). Default
		 * false: the typing-only ring.
		 */
		ringAtRest?: boolean;
		/** The foundation's timing switches (`{ problemAtRest: false }`: on leave only). */
		timing?: Partial<TimingOptions>;
		/** `default` is a regular form field; `hero` is the large amount figure of an entry form. */
		size?: 'default' | 'hero';
		/** Caps the field's width by its content type; default `full` (the column's width). */
		width?: FieldWidth;
		required?: boolean;
		/** What an empty press says under this field, in the form's own words ("How much was it?"). Default: the shared sentence, `smartFieldMessages.required`. */
		requiredMessage?: string;
		disabled?: boolean;
		readonly?: boolean;
		/** Server / form error: shown at once, gone on the next edit. */
		error?: string;
		/** An example value for an empty field; default `0,00` in the locale's form. The label names the field. */
		placeholder?: string;
		enterkeyhint?: 'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send';
		describedBy?: string;
		invalid?: boolean;
		/** Standalone only (inside a FieldGroup, the group's). */
		hint?: string;
		/** The hint stays while the field shows an error, which then stands below it: for a hint that says how to fill the field in. Inside a FieldGroup, the group's. Default: what `AuroraRoot keepHint` says, else the error takes its place. */
		keepHint?: boolean;
		/** Names the field when it stands on its own, outside a FieldGroup. */
		label?: string;
		/** Message overrides for this field, merged over the defaults of its message pack. */
		messages?: Partial<MoneyMessages>;
		/** Called whenever the field's state changes: its value, what the engine made of it and any problem. */
		onstate?: (s: SmartFieldState<MoneyParsed>) => void;
		/**
		 * The action charge `<Button chargeFor={id}>` reads (0..1). Default:
		 * steady, never a strobe. A sum being typed is open (0) until it settles,
		 * since its moment is the result landing; a single amount is 1 once it is
		 * valid and not zero and keeps that while it is on its way (`12,` →
		 * `12,5`); 0,00 € is nothing to send.
		 */
		chargeOf?: (s: SmartFieldState<MoneyParsed>) => number;
		/** The amount in minor units, or null (empty, partial, invalid). Fires on change, not on mount. */
		oncents?: (cents: number | null) => void;
		class?: string;
		'data-testid'?: string;
	}
</script>

<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import { cn } from '../../../utils.js';
	import {
		SmartField,
		SmartSuggestion,
		keepFocus,
		smartFieldMessages,
		type Note,
		type SmartFieldApi
	} from '../smart-field/index.js';
	import { getFieldLineHost } from '../field-group/field-line.js';
	import { formatPlainAmount, joinMoneyParts, moneyParts } from '../../../engines/money/format.js';
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	import { onFormReset } from '../_shared/form-reset.js';
	import { warnNoCurrency } from '../money/no-currency.js';
	import { DEV } from 'esm-env';
	import { evaluateMoney, formatAmountRaw, isOp, markCuts, moneyConfig, readCuts, recallCuts, type MoneySettled } from './money-expr.js';
	import { createMoneyMask, validateMoney } from './money-mask.js';
	import {
		MONEY_COMPOSING,
		MONEY_HERO_TAP,
		MONEY_INVALID_FIGURE,
		MONEY_SIGN_DIM,
		MONEY_SIGN_PLACE,
		MONEY_SUM_INK,
		MONEY_SUM_PLACE
	} from './money-looks.js';
	import { moneyMessages } from './money-messages.js';
	import { pasteInto, type MoneyChoice, type MoneyNote } from './money-paste.js';

	let {
		id,
		name,
		cents = $bindable(null),
		text = $bindable(''),
		currency: currencyProp,
		locale: localeProp,
		allowNegative = false,
		min,
		max,
		calculate = true,
		pasteBeside = 'ask',
		groupCut = 'digits',
		plusKey = true,
		phoneSums = 'key',
		touch,
		signSentence,
		heroTouchSize = MONEY_HERO_TOUCH_SIZE,
		afterLeave = 'result',
		glyphs = 'typed',
		currencyPlace = 'hairline',
		accent,
		sign = 'none',
		composingLook = MONEY_COMPOSING,
		composingSignDim = MONEY_SIGN_DIM,
		sumInk = MONEY_SUM_INK,
		sumPlace = MONEY_SUM_PLACE,
		heroTap = MONEY_HERO_TAP,
		signPlace = MONEY_SIGN_PLACE,
		invalidFigure = MONEY_INVALID_FIGURE,
		refusal,
		problemLook,
		fieldCharge = 'none',
		ringAtRest = false,
		timing,
		size = 'default',
		width,
		required = false,
		requiredMessage,
		disabled = false,
		readonly = false,
		error,
		placeholder,
		enterkeyhint,
		describedBy,
		invalid = false,
		hint,
		keepHint,
		label,
		messages,
		onstate,
		chargeOf,
		oncents,
		class: className,
		'data-testid': testId
	}: MoneyFieldProps = $props();
	/** This field's own, also where it is drawn anew under its old id in a form that knew that one. */
	const uid = $props.id();

	const host = getFieldLineHost();
	const aurora = useAurora();
	const locale = $derived(localeProp ?? aurora.locale);
	/** No currency from the prop or the context: a plain number, no symbol. */
	const plain = $derived(!(currencyProp ?? aurora.currency));
	// `XXX` is ISO 4217's "no currency": two decimals, so the engine reads
	// the plain number as it reads cents.
	const currency = $derived(currencyProp ?? aurora.currency ?? 'XXX');
	$effect(() => {
		if (DEV && plain) warnNoCurrency('MoneyField');
	});
	const m = useMessages(moneyMessages, () => messages);
	const sm = useMessages(smartFieldMessages);

	// A phone (coarse pointer), from the media query unless `touch` says so.
	let coarseMq = $state(false);
	const coarse = $derived(touch ?? coarseMq);
	// No sums where the keyboard has no +.
	const calcOn = $derived(calculate && !(phoneSums === 'off' && coarse));
	/**
	 * What a deletion has cut inside a group (`groupCut="ask"`), read together with the text it left.
	 * The same text typed anew is no question (`retyped`), until an undo brings the cut one back.
	 */
	const cuts = new Set<string>();
	const retyped = new Set<string>();
	const cfg = $derived({
		...moneyConfig({ locale, currency, allowNegative, calculate: calcOn, min, max, pasteBeside }),
		groupCut,
		cuts,
		retyped
	});
	/** An amount as a sentence shows it: `24,60 €` with the formatter's gap. */
	const fmt = (minor: number) =>
		plain ? formatPlainAmount(minor, { locale }) : joinMoneyParts(moneyParts(minor, { currency, locale }));
	/** Where and how the locale writes the symbol (`12,50 €`, `£12.50`); none for a plain number. */
	const parts = $derived.by(() => {
		const p = moneyParts(0, { currency, locale });
		return plain ? { ...p, currency: '', gap: '', currencyFirst: false } : p;
	});

	let field = $state<SmartFieldApi>();
	let input = $state<HTMLInputElement>();

	// ── what the last settle left (the working, a rounding) ─────────────────
	let settled = $state<MoneySettled | null>(null);
	let announceOnLeave = false;
	let landing = $state(false);
	let landTimer: ReturnType<typeof setTimeout> | undefined;
	function onsettle(s: MoneySettled) {
		// Settling is no edit: a question about what stood there goes on.
		if (ask && field?.getRaw() === ask.now)
			ask.now = (afterLeave === 'expression' && s.expressionRaw) || s.raw;
		if (s.expression || s.roundedFrom) {
			settled = s;
			announceOnLeave = true;
			if (s.expression && afterLeave !== 'expression') land();
			return;
		}
		// Leaving again without an edit keeps what the result came from.
		if (settled && s.raw !== settled.raw) settled = null;
		announceOnLeave = false;
	}
	/** The result lands: restart the ink animation even on a second sum. */
	function land() {
		landing = false;
		clearTimeout(landTimer);
		requestAnimationFrame(() => {
			landing = true;
			landTimer = setTimeout(() => (landing = false), 480);
		});
	}

	const mask = createMoneyMask({
		config: () => cfg,
		messages: () => m,
		bidiRemoved: () => sm.bidiRemoved,
		format: (minor) => fmt(minor),
		onsettle,
		glyphs: () => glyphs,
		afterLeave: () => afterLeave,
		own: (t) => t === writing,
		onpasterefused: () => {
			if (ask) ask = null;
		},
		hasSign: () => size === 'hero' && (sign === 'minus' || sign === 'plus')
	});

	// ── two channels in: cents (money) and text (typed); never mixed ────────
	// The shell's value is its canonical both ways (cents, `2460`); every seed
	// and remount shows it through the mask's `fromCanonical` (`24,60`). A
	// typed text that is digits only is not cents: it goes in as its amount
	// in minor units (`12` → `1200`), never as the bare digits.
	const minorDigits = $derived(cfg.minor);
	const textToShell = (t: string) =>
		/^\d+$/.test(t) ? (BigInt(t) * 10n ** BigInt(minorDigits)).toString() : t;
	let shellValue = $state(cents != null ? String(cents) : textToShell(text ?? ''));
	function reseed(t: string) {
		settled = null;
		shellValue = t;
	}
	let lastCentsOut: number | null = cents ?? null;
	let lastTextOut = text ?? '';
	$effect(() => {
		const c = cents ?? null;
		untrack(() => {
			if (c === lastCentsOut) return;
			lastCentsOut = c;
			reseed(c === null ? '' : String(c));
		});
	});
	$effect(() => {
		const t = text ?? '';
		untrack(() => {
			if (t === lastTextOut) return;
			lastTextOut = t;
			reseed(textToShell(t));
		});
	});

	/** What the page handed in, for a form that is gone by the time its reset is done. */
	const start = untrack(() => ({
		cents: cents ?? null,
		text: cents != null ? formatAmountRaw(BigInt(cents), cfg) : (text ?? '')
	}));
	let raw = $state(untrack(() => readCuts(start.text, cfg) ?? start.text));
	let lastNotified: number | null | undefined = undefined;

	/**
	 * The hero's live sum carries the role's sign wherever the field's own
	 * sign steps back: c (`line`, no sign in the field), b (`edge`, dimmed:
	 * the sign belongs to the result the line states) and a scrolled long
	 * sum, whose sign is out of sight (direction by
	 * colour alone otherwise, WCAG 1.4.1).
	 */
	// The start of the value is out of view (measureScroll, below).
	let scrolled = $state(false);
	const sumSigned = $derived(
		size === 'hero' && sign !== 'none' && (composingLook !== 'stick' || scrolled)
	);
	/**
	 * The live sum with the hero's sign after its „= " („= −27,80 €"); a
	 * messages override without that lead is left as it is, never cut.
	 */
	function signedSum(t: string): string {
		if (!sumSigned || !t.startsWith('= ')) return t;
		return `= ${sign === 'minus' ? '−' : '+'}${t.slice(2)}`;
	}
	/**
	 * An open question about a paste speaks for the field: its chips stand where
	 * the field's own problem would, an empty required field waits for the
	 * answer, and the first submit stops at the question once.
	 */
	function validate(r: string): Validation<MoneyParsed> {
		const v = judge(r);
		if (!openAsk || r !== openAsk.now) return v;
		return {
			...v,
			verdict: v.verdict === 'empty' && required ? 'partial' : v.verdict,
			problem: undefined,
			problemShort: undefined,
			problemNow: undefined,
			suggestion: { kind: 'chip', value: `paste-${uid}-${openAsk.nr}`, confident: true }
		};
	}
	function judge(r: string): Validation<MoneyParsed> {
		const v0 = validateMoney(r, cfg, m, fmt);
		const v1 = v0.progressText ? { ...v0, progressText: signedSum(v0.progressText) } : v0;
		const v =
			sumInk === 'strong' && v1.progressText?.startsWith('= ') ? { ...v1, progressEmphasis: true } : v1;
		// Required: 0,00 € is nothing to send (the charge says so too), unless
		// `min` explicitly allows 0.
		if (required && v.verdict === 'valid' && v.parsed?.cents === 0 && (min ?? 1) > 0) {
			// „0“ is how every amount under one euro starts: while the person is
			// still in the field it is on its way (`0`, `0,`, `0,0`), and the
			// sentence waits for leave and submit. Settle turns it
			// into `0,00`, which is no prefix, so Enter still gets the sentence.
			if (focusedNow && /^0([.,]0?)?$/.test(r)) {
				return { ...v, verdict: 'partial' as const, canonical: undefined, parsed: null, problem: undefined };
			}
			return { ...v, verdict: 'invalid' as const, canonical: undefined, parsed: null, problem: m.moneyZero(fmt(0)) };
		}
		// After a settle the field holds the result; the working travels with it.
		if (settled && v.parsed && r === settled.raw) {
			v.parsed = {
				...v.parsed,
				expression: settled.expression,
				rounded: settled.rounded,
				terms: settled.terms
			};
		}
		return v;
	}

	function handleState(s: SmartFieldState<MoneyParsed>) {
		const before = raw;
		raw = field?.getRaw() ?? raw;
		if (ask && raw !== ask.now) ask = null;
		// „12,50 +" (the „+ Betrag" key, a typed operator): the amount so far
		// still stands until the next operand. As null, the gate said „Fehlt
		// noch: Betrag" for one keystroke right after the tap; the settle
		// drops the operator, so this is also what a submit would send.
		const pending =
			s.verdict === 'partial' && isOp(raw.trimEnd().slice(-1)) ? evaluateMoney(raw, cfg).minor : null;
		const c =
			s.verdict === 'valid'
				? (s.parsed?.cents ?? null)
				: pending != null && pending > 0
					? pending
					: null;
		if (c !== lastCentsOut) {
			lastCentsOut = c;
			cents = c;
		}
		// A question about a cut group goes out with the text it is about.
		const out = markCuts(raw, cfg);
		if (out !== lastTextOut) {
			lastTextOut = out;
			text = out;
		}
		if (c !== lastNotified) {
			if (lastNotified !== undefined) oncents?.(c);
			lastNotified = c;
		}
		lineBusy = !!s.shown;
		refusingNow = s.refusing;
		requestAnimationFrame(measureScroll);
		// A new visit to the field starts untyped; the person's first edit in it
		// (the raw text changing while focused) brings „+ Betrag".
		// (One state can carry both the focus and the first keys: a test, a fast
		// autofill-then-type. Then the edit counts.)
		if (s.focused && !focusedNow) typedThisFocus = raw !== before;
		else if (s.focused && raw !== before) typedThisFocus = true;
		focusedNow = s.focused;
		onstate?.(s);
	}
	let focusedNow = $state(false);
	/** The person edited the value since focus last came (phoneSums `line`). */
	let typedThisFocus = $state(false);
	/** A refusal reason holds the line (SmartFieldState.refusing). */
	let refusingNow = $state(false);
	const measureScroll = () => (scrolled = (input?.scrollLeft ?? 0) > 0);
	// ── the action charge (no strobe, no spring per operand) ──
	let heldCharge = 0;
	function autoChargeOf(s: SmartFieldState<MoneyParsed>): number {
		const full = s.verdict === 'valid' && (s.parsed?.cents ?? 0) !== 0;
		// A sum that evaluates can be sent (Enter and the button settle it
		// first), so it is as ready as a single amount: no dip to 0 when ＋ is
		// tapped, and the shell's hold-before-bloom caps it until the pause
		// (no strobe, because nothing flips per operand).
		if (full) return (heldCharge = 1);
		// On its way (`12,` or `12,50 +`): keep what it was.
		if (s.focused && s.verdict === 'partial') return heldCharge;
		return (heldCharge = 0);
	}
	/** A problem or server error holds the line (the working is not shown). */
	let lineBusy = $state(false);

	// ── the line: the working, a rounding, or a question ────────────────────
	// What the field holds after the settle (afterLeave `expression` keeps the working in it).
	const settledHolds = $derived(
		settled && afterLeave === 'expression' && settled.expressionRaw ? settled.expressionRaw : settled?.raw
	);
	const showSettled = $derived(!!settled && raw === settledHolds);
	// The sentence the description reads while the settle's outcome stands.
	const settledSentence = $derived.by(() => {
		const st = settled;
		if (!st) return '';
		if (st.expression) {
			const said =
				afterLeave === 'expression' && st.minor != null
					? m.moneySumLive(fmt(st.minor))
					: st.rounded
						? m.moneyFromExprRounded(st.expression)
						: m.moneyFromExpr(st.expression);
			return st.rounded && afterLeave === 'expression' ? `${said} ${m.moneyRounded}` : said;
		}
		return st.roundedFrom ? m.moneyRoundedFrom(st.roundedFrom) : '';
	});
	// Whether the line has something for it (C shows the working in the field).
	const settledLine = $derived(
		!!settled &&
			(afterLeave === 'ghost' ? settled.rounded || !!settled.roundedFrom : !!settledSentence)
	);
	const ghostWorking = $derived(
		afterLeave === 'ghost' && showSettled && settled?.expression ? settled.expression : null
	);
	// The `1,234` question, and that of a cut group: both readings as chips, asked at once.
	const ambiguity = $derived(raw ? evaluateMoney(raw, cfg).ambiguous : null);
	// A pasted line with several amounts: nothing went in; which one?
	let ask = $state<{
		choices: MoneyChoice[];
		/** What the field held at the paste, and the part of it that was selected. */
		raw: string;
		at: number;
		to: number;
		/** What it holds now: the same, or that settled by a leave. */
		now: string;
		letter?: string;
		/** The spelling of the choices: another locale or currency would read them anew. */
		format: string;
		/** Each question holds a submit once, also the same one asked again. */
		nr: number;
	} | null>(null);
	let asks = 0;
	const format = $derived(`${locale}|${currency}`);
	/** The question, while somebody can answer it. */
	const openAsk = $derived(disabled || readonly || ask?.format !== format ? null : ask);
	/** A text the field puts back itself (`own` of the mask). */
	let writing: string | null = null;
	function write(t: string) {
		writing = t;
		field?.replace(t, undefined, undefined, { rest: false });
		writing = null;
	}
	function onnotes(notes: Note[]): Note[] {
		const pick = (notes as (Note & MoneyNote)[]).find((n) => n.key === 'moneyPastePick');
		if (pick && pick.key === 'moneyPastePick') {
			// The paste kept the value AND the selection: the answer replaces
			// exactly what was selected when it was pasted.
			const r0 = field?.getRaw() ?? '';
			const d = mask.display(r0);
			const s0 = d.toRaw(input?.selectionStart ?? 0);
			const s1 = d.toRaw(input?.selectionEnd ?? s0);
			ask = {
				choices: pick.choices,
				raw: r0,
				at: Math.min(s0, s1),
				to: Math.max(s0, s1),
				now: r0,
				letter: pick.letter,
				format,
				nr: ++asks
			};
			// What was said before was about the text before this act, as at an edit.
			field?.dismissError();
		}
		return notes.filter((n) => n.key !== 'moneyPastePick');
	}
	const question = $derived<{
		lead: string;
		amounts: { label: string; take: () => void }[];
	} | null>(
		openAsk
			? {
					lead: openAsk.letter ? m.moneyLookAlikeLead(openAsk.letter) : m.moneyAmbiguous.lead,
					amounts: openAsk.choices.map((c) => ({
						label: fmt(c.minor),
						take: () => takeChoice(c)
					}))
				}
			: ambiguity && !readonly && !disabled
				? {
						lead: m.moneyAmbiguous.lead,
						amounts: [ambiguity.thousands, ambiguity.decimal].map((r) => ({
							label: fmt(r.minor),
							take: () => pick(r.raw, ambiguity.start, ambiguity.end)
						}))
					}
				: null
	);
	const questionText = $derived(
		!question
			? undefined
			: question.lead !== m.moneyAmbiguous.lead
				? `${question.lead} ${question.amounts[0]?.label ?? ''}?`
				: m.moneyAsk(question.amounts.map((a) => a.label))
	);
	// A question is news whenever it appears or changes, even when the line
	// already held a chip voice (the settled working): say it. The shell's
	// gate drops a repeat of the same sentence said by the paste itself.
	let lastAsked: string | undefined;
	$effect(() => {
		const q = questionText;
		untrack(() => {
			// Only for the person's own action, never a prefill at mount.
			if (q && q !== lastAsked && focusedNow) field?.say(q);
			lastAsked = q;
		});
	});

	function takeChoice(c: MoneyChoice) {
		const a = openAsk;
		if (!a) return;
		ask = null;
		// A leave settled the text since: the answer goes where the paste was meant to go.
		const p = a.now === a.raw ? null : pasteInto(a.raw, a.at, a.to, c.raw, cfg);
		if (p && !p.refused) write(p.raw);
		else if (p) field?.replace(c.raw, a.now.length, a.now.length);
		else field?.replace(c.raw, a.at, a.to);
		field?.focus();
	}

	function showExpression() {
		const w = settled;
		if (!w?.expressionRaw) return;
		settled = null;
		// Bringing the working back is not taking a suggestion: no rest outcome.
		write(w.expressionRaw);
		field?.focus();
	}

	function pick(t: string, a: number, b: number) {
		if (disabled) return;
		field?.replace(t, a, b, { roll: true });
		field?.focus();
	}

	/** The `＋` key: typing `+` through the engine, so it is exactly a keystroke. */
	function plus() {
		const el = input;
		if (!el || disabled || readonly) return;
		if (document.activeElement !== el) {
			el.focus();
			const end = el.value.length;
			el.setSelectionRange(end, end);
		}
		el.dispatchEvent(
			new InputEvent('beforeinput', {
				inputType: 'insertText',
				data: '+',
				bubbles: true,
				cancelable: true
			})
		);
	}

	/** `3 × 4,50` as a reader says it: „3 mal 4,50“. */
	const spoken = (expr: string) =>
		expr
			.split(' ')
			.map((t) => m.moneySpokenOps[t] ?? t)
			.join(' ');
	/**
	 * The working kept to one row: „12,50 + … + 10 : 3“ beyond three terms.
	 * It elides at + and − only, so a × or : term stays whole (a cut „… : 3“
	 * would read as if the whole sum were divided).
	 */
	const shortWorking = (expr: string) => {
		const t = expr.split(' ');
		const cuts: number[] = []; // indices of the + / − tokens between terms
		t.forEach((tok, i) => {
			if (i > 0 && (tok === '+' || tok === '−' || tok === '-')) cuts.push(i);
		});
		if (cuts.length < 3) return expr;
		const first = t.slice(0, cuts[0]).join(' ');
		const lastOp = cuts[cuts.length - 1]!;
		return `${first} ${t[cuts[0]!]} … ${t[lastOp]} ${t.slice(lastOp + 1).join(' ')}`;
	};

	// The sentence in three parts: the words before the working, the working,
	// the words after it. Only the working gives way when the row is short, so
	// „gerechnet“ / „Gerundet – aus“ always stay readable.
	const MARK = '\u0001';
	function sentenceParts(expr: string, rounded: boolean): [string, string, string] {
		const whole = rounded ? m.moneyFromExprRounded(MARK) : m.moneyFromExpr(MARK);
		const at = whole.indexOf(MARK);
		return [whole.slice(0, at), shortWorking(expr), whole.slice(at + 1)];
	}

	function onleave() {
		const s = settled;
		if (announceOnLeave && s?.minor != null) {
			// A multiplier or divisor is a count, not an amount: say the working.
			const said =
				s.expressionRaw && /[*/xX×÷:]/.test(s.expressionRaw.slice(1))
					? m.moneyAnnounceExpr(fmt(s.minor), spoken(s.expression ?? ''))
					: m.moneyAnnounce(fmt(s.minor), s.terms);
			field?.say(s.rounded ? `${said} ${m.moneyRounded}` : said);
		}
		announceOnLeave = false;
	}

	/**
	 * „· Rechenweg zeigen" that wraps to a row of its own drops its dot: a
	 * separator never starts a row. Decided from the widths
	 * WITH the dot, so hiding it can never pull the action back up and loop.
	 *
	 * The same action keeps an end-aligned working (`end`)
	 * clear of the label edge: a working that would start less than
	 * `NEAR_MISS_REM` right of the line's start is set flush with it instead
	 * (`data-flush` on the line). „Aus 24,60 + 3,20 gerechnet · Rechenweg
	 * zeigen" all but filled a 310 px Betrag and started 8 px right of
	 * „Betrag", which read as an indent, not as end alignment. A short working keeps its place under the figure.
	 */
	const NEAR_MISS_REM = 3;
	function dotKeep(node: HTMLElement) {
		const parent = node.parentElement;
		const dot = node.querySelector<HTMLElement>('.money-dot');
		if (!parent || !dot || typeof ResizeObserver === 'undefined') return;
		// Wrapped is read from the layout itself, with the dot in place: the
		// action stands on a row below the sentence's last row. Arithmetic on
		// widths missed a band at 342-348 px where the action already shared
		// the row and the dot was gone.
		const check = () => {
			const before = node.previousElementSibling as HTMLElement | null;
			node.removeAttribute('data-wrapped');
			parent.removeAttribute('data-flush');
			if (!before) return;
			const b = before.getBoundingClientRect();
			const k = node.getBoundingClientRect();
			node.toggleAttribute('data-wrapped', k.top >= b.bottom - 1);
			// Read in the final rows (wrapped or not), still end-aligned: the
			// free room left of the sentence's first row.
			const start = parent.getBoundingClientRect().left + parseFloat(getComputedStyle(parent).paddingLeft);
			const free = before.getBoundingClientRect().left - start;
			const nearMiss = NEAR_MISS_REM * parseFloat(getComputedStyle(document.documentElement).fontSize);
			parent.toggleAttribute('data-flush', free > 0.5 && free < nearMiss);
		};
		const ro = new ResizeObserver(check);
		ro.observe(parent);
		check();
		return { destroy: () => ro.disconnect() };
	}

	// A hero holds its figure at the trailing edge, so a tap in the empty room
	// to its left put the native caret at position 0, and what came next was
	// typed IN FRONT of the figure: „10:3" over 24,60 read 10 : 324,60. A pointer
	// that focuses a hero with a value puts the caret at the end, unless it pressed the figure itself (then it goes where the
	// press was, as in any text).
	$effect(() => {
		const el = input;
		if (!el || size !== 'hero') return;
		let toEnd = false;
		let selectAll = false;
		const down = (e: PointerEvent) => {
			toEnd = false;
			if (el.value === '') return;
			const focusing = el.ownerDocument.activeElement !== el;
			const text = el.parentElement?.querySelector<HTMLElement>('.smart-overlay > .smart-sizer');
			const left = text?.getBoundingClientRect().left;
			const leftOfFigure = left !== undefined && e.clientX < left - 2;
			// money-tap `select`: any focusing press selects the whole figure.
			// A press in the empty room left of the figure goes to its end even
			// when the field already has focus: after an edit, a tap there put
			// the caret at 0 and the next 9 made 42,00 into 942,00.
			toEnd = focusing ? heroTap === 'select' || left === undefined || leftOfFigure : leftOfFigure;
			selectAll = focusing && heroTap === 'select';
		};
		// Placed at once on pointerup, again before the first key if one
		// comes before the next frame, and once more in that frame as a
		// backstop: a key typed with the click never lands at 0, in front of
		// the figure (under load the rAF-only place lost
		// „+3,20" to the native caret).
		let pending = false;
		const place = () => {
			if (el.ownerDocument.activeElement !== el) return;
			const end = el.value.length;
			if (selectAll) el.setSelectionRange(0, end);
			else el.setSelectionRange(end, end);
		};
		const up = () => {
			if (!toEnd) return;
			toEnd = false;
			pending = true;
			place();
			requestAnimationFrame(() => {
				if (!pending) return;
				pending = false;
				place();
			});
		};
		const beforeKey = () => {
			if (!pending) return;
			pending = false;
			place();
		};
		el.addEventListener('pointerdown', down);
		el.addEventListener('pointerup', up);
		el.addEventListener('keydown', beforeKey, { capture: true });
		el.addEventListener('beforeinput', beforeKey, { capture: true });
		return () => {
			el.removeEventListener('pointerdown', down);
			el.removeEventListener('pointerup', up);
			el.removeEventListener('keydown', beforeKey, { capture: true });
			el.removeEventListener('beforeinput', beforeKey, { capture: true });
		};
	});

	onMount(() => {
		input?.addEventListener('scroll', measureScroll);
		const mq = matchMedia('(pointer: coarse)');
		coarseMq = mq.matches;
		const onMq = () => (coarseMq = mq.matches);
		mq.addEventListener('change', onMq);
		// The shell goes back with the form, and what the page holds follows its state. A
		// dialog that closes with the reset has no state left: then it is written here.
		let gone = false;
		const form = input?.form;
		const offReset = form
			? onFormReset(
					form,
					() => ({ cents, text }),
					(before) => {
						// A question and a working belong to what stood there before.
						ask = null;
						settled = null;
						// Both or neither: they are one amount, and the page may have written one of them.
						if (!gone || cents !== before.cents || text !== before.text) return;
						cents = start.cents;
						text = start.text;
					}
				)
			: () => {};
		return () => {
			gone = true;
			offReset();
			input?.removeEventListener('scroll', measureScroll);
			mq.removeEventListener('change', onMq);
			clearTimeout(landTimer);
		};
	});

	// ── the currency: where the locale writes it, at its gap ────────────────
	const symbol = $derived(plain ? '' : parts.currency || cfg.symbol);
	const currencyName = $derived.by(() => {
		try {
			return new Intl.DisplayNames(sm.lang, { type: 'currency' }).of(currency) ?? currency;
		} catch {
			return currency;
		}
	});
	const example = $derived(placeholder ?? formatAmountRaw(0, cfg));
	// `lead`: the locale writes the symbol first (£12.50) and the field shows it
	// there; `hairline`: it hugs the value from behind; `edge`: trailing edge,
	// where the hero has a symbol that follows its figure.
	const place = $derived<'lead' | 'hairline' | 'edge'>(
		currencyPlace === 'edge' ? 'edge' : parts.currencyFirst ? 'lead' : size === 'hero' ? 'edge' : 'hairline'
	);
	const ghost = $derived(
		place === 'edge'
			? ''
			: place === 'lead'
				? raw === ''
					? example
					: ''
				: raw === ''
					? `${example}${parts.gap}${symbol}`
					: `${parts.gap}${symbol}`
	);
	const hasNumber = $derived(/\d/.test(raw));
	/** An expression is in the field (an operator after the first term). */
	const exprNow = $derived(hasNumber && /\d\s*[-+*/xX×÷:−]/.test(raw));
	// `phoneSums="line"`: while the field holds a number on a
	// phone, its line offers the plus as a labelled action, with the live sum
	// before it once there is one (the action's chip outranks the progress
	// voice, so the sum is said here).
	const plusLine = $derived(
		phoneSums === 'line' &&
			coarse &&
			calcOn &&
			plusKey &&
			focusedNow &&
			// Only once the person types in this visit to the field: a detail form
			// that opens with focus in a filled Betrag keeps its sign caption.
			typedThisFocus &&
			hasNumber &&
			!disabled &&
			!readonly &&
			!question &&
			// A refusal reason or a problem is why the key did nothing: it keeps
			// the line for its hold time, then „+ Betrag" comes back.
			!refusingNow &&
			!lineBusy
	);
	const plusLineSum = $derived.by(() => {
		if (!plusLine || !exprNow) return '';
		const ev = evaluateMoney(raw, cfg);
		if (ev.minor === null) return '';
		return signedSum(m.moneySumLive(fmt(ev.minor)));
	});

	// The hero's live sum and its working stand under the
	// figure (the line is the FieldGroup's, outside this component, so it is
	// marked here, as PostcodeCity marks its open list).
	// „+ Betrag" stands there too, alone or after the live sum: one edge in every
	// state, so the action never jumps from left to right under the thumb that
	// just tapped it.
	const sumOnLine = $derived(
		size === 'hero' && sumPlace !== 'start' && (exprNow || !!settled?.expression || plusLine)
	);
	const sumLine = () =>
		document.querySelector<HTMLElement>(`[data-smart-line][data-smart-for="${CSS.escape(id)}"]`);
	// A frame narrower than its column (`width`, `--au-field-width`): the line
	// keeps the column, so its end is not the figure's. The sum starts with the
	// frame. Whether it is narrower changes with the column.
	let narrowed = $state(false);
	$effect(() => {
		if (!sumOnLine) return;
		const frame = input?.closest('[data-slot="smart-shell"]');
		const line = sumLine();
		if (!frame || !line) return;
		const read = () =>
			(narrowed = line.getBoundingClientRect().width - frame.getBoundingClientRect().width > 1);
		read();
		if (typeof ResizeObserver === 'undefined') return;
		const ro = new ResizeObserver(read);
		ro.observe(frame);
		ro.observe(line);
		return () => ro.disconnect();
	});
	$effect(() => {
		const place = sumOnLine ? sumPlace : null;
		const line = sumLine();
		if (!line) return;
		if (place && !narrowed) line.setAttribute('data-money-sum-place', place);
		else line.removeAttribute('data-money-sum-place');
		return () => line.removeAttribute('data-money-sum-place');
	});

	// ── hero fit: the figure shows whole ───────────────────────────────────
	// The hero's type comes from its column (8cqi between 18 and 24 px, a role
	// down in a narrow cell), but the FORMATTED figure (group dots, the ",00"
	// still to come, an expression) can be wider than that column: at 390 a
	// 1.234,50 blurred to „1.234,5C €" and 1.234.567,89 read as „1.234.56€".
	// When the figure does not fit its room, its size steps down (never under
	// MONEY_HERO_FIT_FLOOR) until it does, at rest and while typing; only a
	// figure still too wide at the floor scrolls, as before. Set on the shell
	// as `--money-fit`, so the shell's own measure (fits, scrolled) runs again.
	$effect(() => {
		if (size !== 'hero') return;
		const el = input;
		void raw;
		void focusedNow;
		void ghost;
		if (!el) return;
		const shell = el.closest<HTMLElement>('.smart-shell');
		const overlay = shell?.querySelector<HTMLElement>('.smart-overlay');
		if (!shell || !overlay) return;
		let gone = false;
		// A new value starts with its status mark; only a figure still too wide
		// at the floor gives the mark's room to the digits (below).
		shell.removeAttribute('data-money-crowded');
		const fits = () =>
			overlay.scrollWidth <= overlay.clientWidth + 0.5 && el.scrollWidth <= el.clientWidth + 1;
		const fitNow = () => {
			if (gone) return;
			shell.style.removeProperty('--money-fit');
			if (fits()) return;
			const base = parseFloat(getComputedStyle(el).fontSize) || 18;
			const need = Math.max(overlay.scrollWidth, el.scrollWidth);
			const room = Math.min(overlay.clientWidth, el.clientWidth);
			let px = Math.max(MONEY_HERO_FIT_FLOOR, Math.floor(((base * room) / need) * 2) / 2);
			if (px >= base) return;
			shell.style.setProperty('--money-fit', `${px}px`);
			while (px > MONEY_HERO_FIT_FLOOR && !fits()) {
				px -= 0.5;
				shell.style.setProperty('--money-fit', `${px}px`);
			}
			// Still too wide at the floor (99.999.999,00 at 360 to 390, a public
			// Auslage's 9.999.999,99 at 375): the status mark steps aside so the
			// figure is whole. The red edge and the line still say an over-limit
			// figure is wrong; the mark is the one thing here that repeats.
			// Never taken back for the same value, so the mark cannot flicker; the
			// widened input refits through the observer below.
			if (!fits() && !shell.hasAttribute('data-money-crowded'))
				shell.setAttribute('data-money-crowded', '');
		};
		fitNow();
		const frame = requestAnimationFrame(fitNow);
		void document.fonts?.ready.then(fitNow);
		// The shell's width, and the input's: the input narrows inside the same
		// shell when the status mark takes its room (an over-limit figure's alert
		// icon), and the figure must fit again then („99.999.999,0 €").
		let width = shell.clientWidth;
		let inputWidth = el.clientWidth;
		const ro =
			typeof ResizeObserver === 'undefined'
				? null
				: new ResizeObserver(() => {
						if (shell.clientWidth === width && el.clientWidth === inputWidth) return;
						width = shell.clientWidth;
						inputWidth = el.clientWidth;
						fitNow();
					});
		ro?.observe(shell);
		ro?.observe(el);
		return () => {
			gone = true;
			cancelAnimationFrame(frame);
			ro?.disconnect();
			shell.removeAttribute('data-money-crowded');
		};
	});

	const curId = $derived(`${id}-currency`);
	const workingId = $derived(`${id}-working`);
	// While the line holds the working, the description is its sentence, not
	// the line (whose button label would be read as part of it).
	const askId = $derived(`${id}-ask`);
	// The line's own text says the currency when it shows an amount (`= 15,70
	// €`), so the currency's name is added only where it does not.
	const liveSum = $derived.by(() => {
		if (!focusedNow || !raw) return false;
		const ev = evaluateMoney(raw, cfg);
		return ev.minor !== null && (ev.expression || ev.rounded);
	});
	const signId = $derived(`${id}-sign`);
	// The sign in words stays in the description whenever the line shows
	// something other than its caption („+ Betrag", a live sum, the working,
	// a question): at 1440 the sum state read only „= −19,90 €".
	// `invalid`: the group's error holds the line.
	const askLine = $derived(!!question && !lineBusy && !invalid);
	const workingLine = $derived(!!showSettled && !!settledSentence && !lineBusy);
	const signRef = $derived(
		signSentence && (plusLine || (liveSum && !lineBusy) || askLine || workingLine) ? ` ${signId}` : ''
	);
	const described = $derived(
		askLine
			? `${askId}${signRef}`
			: workingLine
				? `${curId} ${workingId}${signRef}`
				: `${describedBy ?? (host ? host.hintId : `${id}-line`)}${signRef}${liveSum && !lineBusy ? '' : ` ${curId}`}`
	);
</script>

{#snippet leadAffix()}
	{#if size === 'hero' && sign !== 'none'}
		<span class="money-sign" data-slot="money-sign">{sign === 'minus' ? '−' : '+'}</span>
	{/if}
	{#if ghostWorking}
		<span class="money-was" data-slot="money-was">{ghostWorking} =</span>
	{/if}
	{#if place === 'lead'}
		<span class="money-lead" data-slot="money-currency">{symbol}</span>
	{/if}
{/snippet}

{#snippet trail()}
	<!-- The ＋ key is a typing aid: it shows while the field is focused and
	     holds a number, never at rest after the leave. -->
	<span class="money-cur" data-slot="money-currency-edge" aria-hidden="true">{symbol}</span>
	{#if calcOn && plusKey && phoneSums === 'key' && !disabled && !readonly}
		<button
			type="button"
			class="money-plus hit-area"
			data-slot="money-plus"
			data-ready={(hasNumber && focusedNow) || undefined}
			tabindex="-1"
			aria-hidden={hasNumber && focusedNow ? undefined : 'true'}
			aria-label={m.moneyPlusKey}
			use:keepFocus
			onclick={plus}
		>
			<Plus aria-hidden="true" />
		</button>
	{/if}
{/snippet}

{#snippet suggestionLine()}
	{#if plusLine && !question && !(showSettled && settledLine)}
		<span class="money-working" data-slot="money-plus-line">
			{#if plusLineSum}<span class="money-plus-sum">{plusLineSum}</span><span class="money-dot" aria-hidden="true"
					>·</span
				>{/if}<button
				type="button"
				class="money-show money-plus-action hit-area"
				data-smart-chip=""
				data-slot="money-plus-action"
				aria-label={m.moneyPlusKey}
				tabindex="-1"
				use:keepFocus
				onclick={plus}><Plus aria-hidden="true" />{m.moneyPlusLine}</button
			>
		</span>
	{:else if question}
		<span class="money-ask" data-slot="money-ask" data-lookalike={openAsk?.letter ? '' : undefined}>
			<span class="money-ask-lead">{question.lead}</span>
			{#each question.amounts as a, i (a.label)}
				{@const last = i === question.amounts.length - 1}
				{@const mark = last ? m.moneyAmbiguous.tail : i < question.amounts.length - 2 ? ',' : ''}
				<!-- The comma and the question mark stay with their chip.
				     „oder" travels with the last chip, so a narrow row never leaves
				     it alone on a line of its own. -->
				<span class="money-chip-unit"
					>{#if last && i > 0}<span class="money-ask-or">{m.moneyAmbiguous.or}</span>{/if}<SmartSuggestion
						kind="completion"
						for={id}
						keepWhole
						value={a.label}
						messages={{ acceptCompletion: sm.acceptCorrection }}
						onaccept={a.take}
					/>{#if mark}<span class="money-ask-mark" aria-hidden="true">{mark}</span>{/if}</span
				>
			{/each}
		</span>
	{:else if settled && afterLeave === 'expression'}
		<span class="money-working" data-slot="money-working">
			<span>{settled.minor != null ? m.moneySumLive(fmt(settled.minor)) : ''}</span>
			{#if settled.rounded}<span class="money-rounded">{m.moneyRounded}</span>{/if}
		</span>
	{:else if settled?.expression && afterLeave === 'result'}
		<span class="money-working" data-slot="money-working">
			<!-- Rounded: one sentence, so the line stays one row at 390. -->
			<span class="money-sentence"
				>{#each [sentenceParts(settled.expression, settled.rounded)] as sp (sp)}<span class="money-sentence-edge"
						>{sp[0]}</span
					><span class="money-formula">{sp[1]}</span><span class="money-sentence-edge">{sp[2]}</span
					>{/each}</span
			>
			<span class="money-keep" use:dotKeep
				><span class="money-dot" aria-hidden="true">·</span>
			<button
				type="button"
				class="money-show hit-area"
				data-smart-chip=""
				data-slot="money-show"
				use:keepFocus
				onclick={showExpression}>{m.moneyShowWorking}</button
			></span>
		</span>
	{:else if settled?.expression && settled.rounded}
		<span class="money-working" data-slot="money-rounded">
			<span>{m.moneyRounded}</span>
		</span>
	{:else if settled?.roundedFrom}
		<span class="money-working" data-slot="money-rounded">
			<span>{m.moneyRoundedFrom(settled.roundedFrom)}</span>
		</span>
	{/if}
{/snippet}

<!-- While a question asks which amount was meant, the figure is not taken
     yet: it wears the open ink, never the settled accent. -->
<div
	class={cn('money-field', className)}
	data-slot="money-field"
	data-size={size}
	data-currency={place}
	data-empty={raw === '' || undefined}
	data-charge={fieldCharge}
	data-landing={landing || undefined}
	data-coarse={coarse || undefined}
	data-touch-size={size === 'hero' && coarse ? heroTouchSize : undefined}
	data-plus={(coarse && calcOn && plusKey && phoneSums === 'key' && !disabled && !readonly) || undefined}
	data-scrolled={scrolled || undefined}
	data-signed={(size === 'hero' && sign !== 'none') || undefined}
	data-expr={exprNow || undefined}
	data-composing-now={(exprNow && focusedNow) || undefined}
	data-composing-look={composingLook}
	data-invalid-figure={size === 'hero' ? invalidFigure : undefined}
	style:--money-sign-dim={composingSignDim}
	data-sign-place={size === 'hero' && sign !== 'none' ? signPlace : undefined}
	style:--money-sign-glyph={sign === 'minus' ? '"−"' : sign === 'plus' ? '"+"' : undefined}
	style:--money-gap-w={place === 'lead' ? (parts.gap ? '0.2em' : size === 'hero' ? '0.0625em' : '0') : undefined}
	style:--money-symbol={size === 'hero' && place === 'lead' ? JSON.stringify(symbol) : undefined}
	style:--money-accent={disabled ? undefined : question ? 'var(--st-open-ink)' : accent}
	data-pending={question ? '' : undefined}
>
	<SmartField
		bind:this={field}
		bind:input
		bind:value={shellValue}
		{id}
		{name}
		{mask}
		onhistory={() => {
			recallCuts(cfg);
			return false;
		}}
		{validate}
		{required}
		{requiredMessage}
		{disabled}
		{readonly}
		{error}
		{size}
		{width}
		fit={false}
		{enterkeyhint}
		{invalid}
		{hint}
		{keepHint}
		{label}
		{ghost}
		ghostKind="struct"
		ghostInFit
		placeholder={!readonly && (place === 'edge' || size === 'hero') ? example : undefined}
		inputmode={phoneSums === 'text' && calcOn ? 'text' : 'decimal'}
		autocomplete="transaction-amount"
		autocapitalize="off"
		numeric
		check={false}
		describedBy={described}
		lead={(size === 'hero' && sign !== 'none') || place === 'lead' || ghostWorking
			? leadAffix
			: undefined}
		{trail}
		suggestion={question || (showSettled && settledLine) || plusLine ? suggestionLine : undefined}
		suggestionWhen="now"
		softStop
		suggestionAnnounce={questionText}
		suggestionDescribe={plusLine ? plusLineSum : undefined}
		{onnotes}
		onstate={handleState}
		chargeOf={chargeOf ?? autoChargeOf}
		{refusal}
		{problemLook}
		{fieldCharge}
		{ringAtRest}
		{timing}
		{onleave}
		class="money-shell"
		data-testid={testId}
	/>
	<!-- The currency's name, read with the field's description; never on its
	     own in the reading order (`hidden` still counts for aria-describedby). -->
	<span id={curId} hidden>{plain ? '' : m.moneyInCurrency(currencyName)}</span>
	{#if settledSentence}<span id={workingId} hidden>{settledSentence}</span>{/if}
	{#if questionText}<span id={askId} hidden>{questionText}</span>{/if}
	{#if signSentence}<span id={signId} hidden>{signSentence}</span>{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* The symbol in the overlay reads as part of the formatted amount: the
		   value's ink and weight, not a ghost's. While empty, the example
		   and its symbol are the structural placeholder. */
		.money-field:not([data-empty]) :global(.smart-ghost[data-kind='struct']) {
			color: var(--ink-700);
			font-weight: inherit;
		}
		/* An amount has no check, and by default no ring: the
		   status slot takes no room, so nothing sits after the symbol and the hero
		   value meets its €. It stays in the DOM, invisible, at the trailing edge
		   with a real box: it is the origin a Button's `fly` completion flies
		   from, and `display: none` would give it none. Asked for
		   (`fieldCharge` ring), it is the shell's own slot again. */
		.money-field[data-charge='none'] :global(.smart-status:not([data-s='alert'], [data-s='lock'])) {
			position: absolute;
			inset-inline-end: 0.75rem;
			top: 50%;
			translate: 0 -50%;
			margin: 0;
			visibility: hidden;
			pointer-events: none;
		}

		/* The trailing symbol: only when the overlay cannot carry it (the text
		   does not fit, a composition runs), and always at the edge / in hero. */
		.money-cur {
			display: none;
			/* When shown it is inline-block from the start, so a refusal's step
			   (translate) never changes the layout. */
			color: var(--ink-700);
			font-weight: 500;
			font-variant-numeric: tabular-nums;
		}
		.money-field[data-currency='hairline'] :global(.money-shell:not([data-fits]) .money-cur),
		.money-field[data-currency='hairline'] :global(.money-shell[data-composing] .money-cur),
		.money-field[data-currency='edge'] .money-cur {
			display: inline-block;
		}

		/* With the symbol in front or in the overlay, and the ＋ key only under a
		   finger, nothing stands behind the amount: the trail goes, an empty status
		   leaves the row, and the input reaches the field's edge (smart-field.css). */
		.money-field[data-currency='lead']:not([data-plus], [data-size='hero']) :global(.smart-trail),
		.money-field[data-currency='hairline']:not([data-plus], [data-size='hero']) :global(.money-shell[data-fits]:not([data-composing]) .smart-trail) {
			display: none;
		}
		.money-field:not([data-plus], [data-size='hero'], [data-currency='edge']) :global(.smart-status[data-s='none']) {
			position: absolute;
			inset-inline-end: calc(var(--smart-pad-x, 0.75rem) * var(--field-box, 1));
			top: 50%;
			translate: 0 -50%;
			margin: 0;
			pointer-events: none;
		}
		.money-field[data-currency='hairline']:not([data-plus], [data-size='hero']) :global(.money-shell[data-fits]:not([data-lead], [data-composing])) {
			--_reach-start: var(--_reach);
		}
		.money-field[data-currency='lead']:not([data-plus], [data-size='hero']) :global(.money-shell[data-status='none']),
		.money-field[data-currency='hairline']:not([data-plus], [data-size='hero']) :global(.money-shell[data-fits]:not([data-composing])[data-status='none']) {
			--_reach-end: var(--_reach);
		}
		.money-field[data-currency='lead']:not([data-plus], [data-size='hero'])[data-charge='none'] :global(.money-shell:not([data-status='alert'], [data-status='lock'])),
		.money-field[data-currency='hairline']:not([data-plus], [data-size='hero'])[data-charge='none'] :global(.money-shell[data-fits]:not([data-composing]):not([data-status='alert'], [data-status='lock'])) {
			--_reach-end: var(--_reach);
		}

		/* The leading symbol (£12.50): it hugs the value at the locale's gap. */
	}

	/* Over the shell's own utilities (FIELD_SHELL_CLASS's gap, padding and
	   card ground), so in `utilities` with a heavier selector
	   (packages/svelte/src/lib/styles/layers.ts). */
	@layer utilities {
		.money-field[data-currency='lead'] :global(.smart-shell) {
			column-gap: 0;
		}
	}

	@layer aurora.components {
		.money-field[data-currency='lead'] :global(.smart-trail) {
			margin-left: 0.5rem;
		}
		.money-lead {
			padding-inline-end: var(--money-gap-w, 0);
			color: var(--ink-700);
		}
		/* Disabled: the symbol dims with the amount (the shell paints the figure
		   ink-500), wherever it stands: the hairline one in the overlay, the one
		   at the edge, the leading one. Never stronger than what it names, the
		   same grammar as SmartField's affixes. */
		.money-field:has(:global(input:disabled)) :global(.smart-ghost[data-kind='struct']),
		.money-field:has(:global(input:disabled)) .money-cur,
		.money-field:has(:global(input:disabled)) .money-lead {
			color: var(--ink-500);
		}
	}

	@layer aurora-states {
		@media (forced-colors: active) {
			.money-field:has(:global(input:disabled)) :global(.smart-ghost[data-kind='struct']),
			.money-field:has(:global(input:disabled)) .money-cur,
			.money-field:has(:global(input:disabled)) .money-lead,
			.money-field:has(:global(input:disabled)) :global(.smart-overlay > .smart-sizer::before) {
				color: GrayText;
			}
		}
	}

	@layer aurora.components {
		/* A refused key: the symbol steps aside so the popped glyph has room,
		   tinted like the refusal, and comes back. Reduced motion: the tint only. */
		/* Only the symbol that is showing steps: the hairline one in the overlay
		   (while the overlay can be trusted), or the trailing one where it is the
		   visible one. Never a change of display: a translate only. */
		.money-field[data-currency='hairline']
			:global(.money-shell[data-popping][data-fits]:not([data-composing]) .smart-ghost[data-kind='struct']) {
			display: inline-block;
			animation: money-step var(--money-step-dur) var(--ease-out);
		}
		.money-field[data-currency='hairline'] :global(.money-shell[data-popping]:not([data-fits]) .money-cur),
		.money-field[data-currency='edge'] :global(.money-shell[data-popping] .money-cur) {
			animation: money-step-edge var(--money-step-dur) var(--ease-out);
		}
		.money-field :global(.money-shell[data-popping] .money-lead) {
			animation: money-tint var(--money-step-dur) var(--ease-out);
		}
		@keyframes money-step {
			0% {
				translate: 0;
			}
			8%,
			62% {
				translate: 1em;
				color: var(--smart-accent, var(--primary-text));
			}
			100% {
				translate: 0;
			}
		}
		/* The edge € has the shell's padding (0.75rem) and its border behind it: a
		   full em step would cross the border (measured: 1 px past it). */
		@keyframes money-step-edge {
			0% {
				translate: 0;
			}
			8%,
			62% {
				translate: 0.625rem;
				color: var(--smart-accent, var(--primary-text));
			}
			100% {
				translate: 0;
			}
		}
		@keyframes money-tint {
			8%,
			62% {
				color: var(--smart-accent, var(--primary-text));
			}
		}
		/* With the ＋ key right after it, the trailing € has no room to the side:
		   it dips below the line and fades while the refused glyph rises above
		   it, so the two never overprint and the € never slides under the key
		  . */
		.money-field[data-plus][data-currency='edge'] :global(.money-shell[data-popping] .money-cur),
		.money-field[data-plus][data-currency='hairline']
			:global(.money-shell[data-popping]:not([data-fits]) .money-cur) {
			animation-name: money-dip;
		}
		@keyframes money-dip {
			8%,
			62% {
				translate: 0 0.8em;
				opacity: 0;
				color: var(--smart-accent, var(--primary-text));
			}
		}
	}

	@layer aurora-states {
		@media (prefers-reduced-motion: reduce) {
			.money-field :global(.money-shell[data-popping] .smart-ghost[data-kind='struct']),
			.money-field :global(.money-shell[data-popping] .money-cur) {
				animation-name: money-tint !important;
			}
		}
		/* Hero: the refused glyph rises where the € stands (the value's last slot).
		   Without the dip's motion the € steps out of sight for the pop instead of
		   printing under it („0,00b€"). */
		@media (prefers-reduced-motion: reduce) {
			.money-field[data-size='hero'] :global(.money-shell[data-popping] .money-cur) {
				animation: none !important;
				opacity: 0;
			}
		}
	}

	@layer aurora.components {
		/* The ＋ key: phones only (the decimal pad has no plus). Keyboards type +.
		   Its place is kept from the start, so nothing shifts when it arrives with
		   the first digit (there is nothing to add to before that). */
		.money-plus {
			display: none;
			place-items: center;
			width: 1.75rem;
			height: 1.75rem;
			border-radius: 999px;
			color: var(--ink-700);
			background: var(--secondary);
			cursor: pointer;
			touch-action: manipulation;
		}
		.money-plus :global(svg) {
			width: 1rem;
			height: 1rem;
			stroke-width: 2.25;
		}
		.money-plus:not([data-ready]) {
			visibility: hidden;
			opacity: 0;
			scale: 0.6;
			pointer-events: none;
		}
		.money-field[data-coarse] .money-plus {
			display: inline-grid;
		}
		/* At rest the hero has no key to keep a place for: the figure gets that
		   room (at 390 the hidden key's 28 px slot was part of the clip). The
		   slot comes with focus, before the first digit, so typing never moves it. */
		.money-field[data-size='hero'][data-coarse]:not(:focus-within) .money-plus:not([data-ready]) {
			display: none;
		}
		.money-plus:active {
			background: color-mix(in oklch, var(--smart-accent, var(--primary-text)) 16%, var(--card));
			color: var(--smart-accent, var(--primary-text));
		}
		@media (prefers-reduced-motion: no-preference) {
			/* Arrives on the spring, leaves faster on the exit curve. */
			.money-plus {
				transition:
					opacity var(--dur-fast) var(--ease-out),
					scale var(--dur-base) var(--ease-spring),
					visibility 0s,
					background-color var(--dur-instant) var(--ease-out),
					color var(--dur-instant) var(--ease-out);
			}
			.money-plus:not([data-ready]) {
				transition:
					opacity var(--dur-instant) var(--ease-exit),
					scale var(--dur-instant) var(--ease-exit),
					visibility 0s var(--dur-instant);
			}
			.money-plus[data-ready]:active {
				scale: 0.9;
			}
		}

		/* The result lands: its ink arrives from the accent and settles. */
		.money-field[data-landing] :global(.smart-input) {
			animation: money-land var(--money-land-dur) var(--ease-out);
		}
		@keyframes money-land {
			from {
				color: var(--smart-accent, var(--primary-text));
			}
		}
	}

	@layer aurora-states {
		@media (prefers-reduced-motion: reduce) {
			.money-field[data-landing] :global(.smart-input) {
				animation: money-land var(--money-land-dur) steps(1, end);
			}
		}
	}

	@layer aurora.components {
		/* ── hero: the AmountField anatomy (ui/hero-field/hero-field-class.ts) ─────
		   ONE money anatomy: the hero MoneyField is the Betrag field. The shell is
		   the field (FIELD_SHELL_CLASS: the field edge, never an accent mix; focus
		   and the critical edge are its own) at the hero's 56px on the hero
		   ground, an inline-size container with HERO_WRAP's declared intrinsic
		   width; the sign sits in HERO_PREFIX's 24px box; the figure is
		   HERO_INPUT's (700, right-aligned, tabular, 8cqi between 18 and 24px,
		   stepping down a role in a narrow cell); the € is HERO_SUFFIX's
		   title-s 700 in the accent; an alert sits after it. */
		.money-field[data-size='hero'] :global(.smart-shell) {
			container-type: inline-size;
			contain-intrinsic-inline-size: 9.5rem;
		}
	}

	/* The hero's gap, padding and ground override the shell's own
	   utilities (FIELD_SHELL_CLASS), so in `utilities` with a heavier selector
	   (packages/svelte/src/lib/styles/layers.ts). */
	@layer utilities {
		.money-field[data-size='hero'] :global(.smart-shell) {
			gap: 0;
			padding-inline: 0;
		}
		.money-field[data-size='hero'] :global(.smart-shell:not(:has(input:disabled))) {
			background: var(--au-field-hero-surface, var(--au-field-hero-ground, var(--au-field-ground)));
			background-clip: var(--au-field-ground-clip);
		}
		.money-field[data-size='hero'] :global(.smart-shell:not([data-tone]):has(input[readonly]:enabled)) {
			background: color-mix(
				in srgb,
				var(--au-field-hero-surface, var(--au-field-hero-ground, var(--au-field-ground))) calc(var(--au-readonly-box, 1) * 100%),
				transparent
			);
			background-clip: var(--au-field-ground-clip);
		}
	}

	@layer aurora.components {
		/* invalid-figure (money-looks.ts): while the field is invalid, red is
		   the one colour in it. `ink` takes the money colour off sign, figure
		   and €; `figure` off figure and € only. Set on the shell, under the
		   root's inline --money-accent, which a rule on the root cannot beat. */
		.money-field[data-invalid-figure='ink']
			:global(.smart-shell:has(input[aria-invalid='true']:not(:disabled, [readonly]))) {
			--money-accent: var(--foreground);
		}
		.money-field[data-invalid-figure='figure']:has(:global(input[aria-invalid='true']:not(:disabled, [readonly])))
			:global(.smart-slot),
		.money-field[data-invalid-figure='figure']:has(:global(input[aria-invalid='true']:not(:disabled, [readonly])))
			.money-cur {
			color: var(--foreground);
		}
		/* Disabled dims the accent (sign, figure and €) to ink-500, as AmountField. */
		.money-field[data-size='hero']:has(:global(input:disabled)) {
			--money-accent: var(--ink-500);
		}
		@media (min-width: 40rem) {
			.money-field[data-size='hero'] :global(.smart-shell) {
				contain-intrinsic-inline-size: 11rem;
			}
		}
		/* A figure too wide at the fit floor takes the status mark's room (the
		   fit effect sets data-money-crowded). */
		.money-field[data-size='hero'] :global(.smart-shell[data-money-crowded] [data-slot='smart-status']) {
			display: none;
		}
		/* The figure's size, once for the figure and for the € beside it: a
		   narrow column takes it down a role. */
		.money-field[data-size='hero'] :global(:is(.smart-lead, .smart-slot, .smart-trail)) {
			--money-figure: clamp(1.125rem, 8cqi, 1.5rem);
		}
		.money-field[data-size='hero'] :global(.smart-slot) {
			font-size: var(--money-fit, var(--money-figure));
			font-weight: 700;
			line-height: 1;
			letter-spacing: -0.01em;
			color: var(--money-accent, var(--foreground));
		}
		@container (max-width: 10.5rem) {
			.money-field[data-size='hero'] :global(:is(.smart-lead, .smart-slot, .smart-trail)) {
				--money-figure: var(--text-lead);
			}
		}
		@container (max-width: 9rem) {
			.money-field[data-size='hero'] :global(:is(.smart-lead, .smart-slot, .smart-trail)) {
				--money-figure: var(--text-body);
			}
		}
		@media (min-width: 40rem) {
			@container (max-width: 12rem) {
				.money-field[data-size='hero'] :global(:is(.smart-lead, .smart-slot, .smart-trail)) {
					--money-figure: var(--text-lead);
				}
			}
		}
		/* On a touch screen a narrow column's role step keeps
		   16 px (iOS zooms into a focused input under it); the fit still takes a
		   figure that does not fit below it. */
		@container (max-width: 10.5rem) {
			.money-field[data-size='hero'][data-touch-size='role'] :global(:is(.smart-lead, .smart-slot, .smart-trail)) {
				--money-figure: max(1rem, var(--text-lead));
			}
		}
		@container (max-width: 9rem) {
			.money-field[data-size='hero'][data-touch-size='role'] :global(:is(.smart-lead, .smart-slot, .smart-trail)) {
				--money-figure: max(1rem, var(--text-body));
			}
		}
		@media (min-width: 40rem) {
			@container (max-width: 12rem) {
				.money-field[data-size='hero'][data-touch-size='role'] :global(:is(.smart-lead, .smart-slot, .smart-trail)) {
					--money-figure: max(1rem, var(--text-lead));
				}
			}
		}
		.money-field[data-size='hero'] :global(.smart-input) {
			text-align: right;
		}
		.money-field[data-size='hero'] :global(.smart-input::placeholder) {
			font-weight: 600;
			font-size: clamp(0.9375rem, 8cqi, 1.5rem);
		}
		/* No sign box: the figure keeps HERO_INPUT's 16px inset, and a sign beside
		   the figure (`hug`) has its room there. A margin, not a padding: the
		   overlay fills the slot's padding too, so it counted as wider than the
		   input and no figure ever fitted. A leading symbol stands before the
		   slot and takes the inset itself. */
		.money-field[data-size='hero']:not([data-signed]) {
			--money-inset: 1rem;
		}
		.money-field[data-size='hero'][data-sign-place='hug'] {
			--money-inset: 1rem;
			--money-sign-room: 0.95em;
		}
		.money-field[data-size='hero']:not([data-currency='lead']) :global(.smart-slot) {
			margin-inline-start: calc(var(--money-inset, 0rem) * var(--field-box, 1) + var(--money-sign-room, 0em));
		}
		.money-field[data-size='hero'][data-currency='lead'] .money-lead {
			padding-inline-start: calc(var(--money-inset, 0rem) * var(--field-box, 1) + var(--money-sign-room, 0em));
		}
		/* The € at HERO_SUFFIX's insets. The alert after it ends where every field's does, 12 px
		   inside the frame, so the marks of a form stand on one line; in half a phone's column
		   it stays at the figure's inset, for its digits. */
		.money-field[data-size='hero'] :global(.smart-trail) {
			padding-right: 0.625rem;
		}
		.money-field[data-size='hero'] :global(.smart-status[data-s='alert']) {
			margin-inline: 0 0.625rem;
		}
		.money-field[data-size='hero'] :global(.smart-shell:has(.smart-status[data-s='alert']) .smart-trail) {
			padding-right: 0.375rem;
		}
		@container (min-width: 12.01rem) {
			.money-field[data-size='hero'] :global(.smart-status[data-s='alert']) {
				margin-inline-end: 0.75rem;
			}
		}
		@media (min-width: 40rem) {
			.money-field[data-size='hero'] :global(.smart-trail) {
				padding-right: 1rem;
			}
			.money-field[data-size='hero'] :global(.smart-shell:has(.smart-status[data-s='alert']) .smart-trail) {
				padding-right: 0.5rem;
			}
		}
		/* Read-only without a box the € at the edge follows the amount. */
		.money-field[data-currency='edge']:not([data-size='hero'])
			:global(.smart-shell:not([data-tone]):has(input[readonly]:enabled) .smart-slot) {
			flex: var(--au-readonly-box, 1) 1 auto;
		}
		.money-field[data-currency='edge']:not([data-size='hero'])
			:global(.smart-shell:not([data-tone]) .smart-input:read-only:enabled) {
			width: auto;
			field-sizing: content;
		}
		/* Room for one refused glyph at the trailing edge: the value stops
		   a glyph short of the slot's edge, input and overlay alike, and the € sits
		   in that room (negative margin), so the look is the same at rest. The
		   popped glyph rises where the € was, inside the overlay's box, never
		   clipped by it; the € dips away meanwhile (money-dip), it never steps out
		   through the border. */
		.money-field[data-size='hero'] {
			--money-room: 0.8rem;
		}
		/* Two authored gestures with lengths of their own: the symbol's step aside
		   under a refused glyph (the pop's 420ms plus its settle) and the result's
		   ink landing. Everything else runs on the motion ladder. */
		.money-field {
			--money-step-dur: 440ms;
			--money-land-dur: 420ms;
		}
		/* No € behind the figure: the room is the trail's inset, or the slot ends
		   past the frame and a scroller around the form moves sideways. */
		.money-field[data-size='hero'][data-currency='lead'] {
			--money-room: 0.625rem;
		}
		@media (min-width: 40rem) {
			.money-field[data-size='hero'] {
				--money-room: 1.1rem;
			}
			.money-field[data-size='hero'][data-currency='lead'] {
				--money-room: 1rem;
			}
		}
		.money-field[data-size='hero'] :global(.smart-input),
		.money-field[data-size='hero'] :global(.smart-overlay) {
			padding-right: var(--money-room);
		}
		.money-field[data-size='hero'] :global(.smart-trail) {
			margin-left: calc(-1 * var(--money-room));
		}
		.money-field[data-size='hero'] :global(.money-shell[data-popping] .money-cur) {
			animation-name: money-dip;
		}
		/* Right-aligned through an auto margin, not `justify-content: flex-end`:
		   an end-aligned flex box overflows to the LEFT, which scrollWidth does
		   not count, so the shell would believe a long value fits and never
		   scroll the caret into view (Chromium). */
		.money-field[data-size='hero'] :global(.smart-overlay > :first-child) {
			margin-left: auto;
		}
		/* The € stands on the figure's baseline, as AmountField's does: both are
		   centred boxes, so the smaller € sat ~3 px high. Inter's baseline lies
		   0.36 em below a centred box's middle, so the € drops by that share of
		   the size difference. It is never larger than its figure. */
		.money-field[data-size='hero'] .money-cur {
			position: relative;
			top: calc((var(--money-fit, var(--money-figure)) - 1em) * 0.36);
			padding-left: 0.25rem;
			font-size: min(var(--text-title-s), var(--money-fit, var(--money-figure)));
			font-weight: 700;
			color: var(--money-accent, var(--ink-700));
		}
		@media (min-width: 40rem) {
			.money-field[data-size='hero'] .money-cur {
				padding-left: 0.375rem;
			}
		}
		.money-field[data-size='hero'] .money-plus {
			margin-left: 0.25rem;
		}
		/* No € behind the figure to dip out of its way: the refused glyph's room stays free. */
		.money-field[data-size='hero'][data-currency='lead'] .money-plus {
			margin-inline-start: var(--money-room);
		}
		/* A symbol before the figure (£1,250.00): the two are right-aligned as one
		   unit, on one line and in one size. The flow keeps its room (.money-lead),
		   the overlay draws it where the text begins, over an example too. That
		   place is left of the overlay's box once a long amount fills it, so the
		   overlay does not clip while the text fits. While the overlay cannot be
		   trusted (the text scrolls, a composition runs) the symbol in the flow
		   shows instead, as at the default size. */
		.money-field[data-size='hero'] .money-lead {
			font-size: var(--money-fit, var(--money-figure));
			font-weight: 700;
			letter-spacing: -0.01em;
			color: var(--money-accent, var(--ink-700));
		}
		.money-field[data-size='hero'][data-currency='lead']
			:global(.smart-shell[data-fits]:not([data-composing]):has(.smart-overlay) .money-lead) {
			visibility: hidden;
		}
		.money-field[data-size='hero'][data-currency='lead'] :global(.smart-shell[data-fits] .smart-overlay),
		.money-field[data-size='hero'][data-sign-place='hug'] :global(.smart-shell[data-fits] .smart-overlay) {
			overflow: visible;
		}
		.money-field[data-size='hero'][data-currency='lead']
			:global(.smart-overlay:not(.smart-popline) > .smart-sizer) {
			position: relative;
			min-height: 1lh;
		}
		.money-field[data-size='hero'][data-currency='lead']
			:global(.smart-shell[data-fits]:not([data-composing]) .smart-overlay:not(.smart-popline) > .smart-sizer::before) {
			content: var(--money-symbol);
			position: absolute;
			/* A number runs left to right in every script, its symbol and sign first. */
			direction: ltr;
			inset-inline-end: 100%;
			padding-inline-end: var(--money-gap-w);
			visibility: visible;
			color: var(--money-accent, var(--ink-700));
		}
		.money-field[data-size='hero'][data-currency='lead']:has(:global(input:disabled))
			:global(.smart-shell .smart-overlay:not(.smart-popline) > .smart-sizer::before) {
			color: var(--ink-500);
		}
		.money-field[data-size='hero'][data-currency='lead']
			:global(.money-shell[data-popping] .smart-overlay:not(.smart-popline) > .smart-sizer::before) {
			animation: money-tint var(--money-step-dur) var(--ease-out);
		}
		/* Before the page wakes up there is no overlay: symbol and figure stand at
		   the end as one unit, where they stay. The room before them is the
		   lead's, so a boxed sign keeps its place at the start. */
		.money-field[data-size='hero'][data-currency='lead'] :global(.smart-shell:not(:has(.smart-overlay)) .smart-lead) {
			flex: 1 0 auto;
		}
		.money-field[data-size='hero'][data-currency='lead'] :global(.smart-shell:not(:has(.smart-overlay)) .money-lead) {
			margin-inline-start: auto;
		}
		.money-field[data-size='hero'][data-currency='lead'] :global(.smart-shell:not(:has(.smart-overlay)) .smart-slot) {
			flex: 0 1 auto;
		}
		.money-field[data-size='hero'][data-currency='lead'] :global(.smart-shell:not(:has(.smart-overlay)) .smart-input) {
			width: auto;
			field-sizing: content;
		}
		.money-field[data-size='hero'] :global(.smart-ghost[data-kind='struct']) {
			font-weight: 600;
		}
		.money-sign {
			margin-right: 0.375rem;
			font-size: var(--text-title);
			font-weight: 600;
			line-height: 1;
			color: var(--money-accent, var(--ink-700));
		}
		/* HERO_PREFIX: a 24px box around the glyph, 6px from the edge on a phone
		   and 14px from sm, then 2px and 8px to the figure. */
		.money-field[data-size='hero'] .money-sign {
			display: grid;
			place-items: center;
			min-width: calc(1.5rem * var(--field-box, 1));
			height: 1.5rem;
			margin-left: calc(0.375rem * var(--field-box, 1));
			margin-right: 0.125rem;
		}
		@media (min-width: 40rem) {
			.money-field[data-size='hero'] .money-sign {
				margin-left: calc(0.875rem * var(--field-box, 1));
				margin-right: 0.5rem;
			}
		}

		/* ── the line: the working, the question ─────────────────────────────── */
		/* One flow that wraps between its units, never inside one: „Meintest du"
		   stays together, each chip keeps its comma or „?", the working keeps
		   „· Rechenweg zeigen" together. In a narrow column (a 256 px FieldGroup,
		   320 px) the line takes a second row instead of clipping the question
		   or the action; the line grows for it (SmartField marks a
		   question and a paste note as `grow`). */
		/* money-sum-place (money-looks.ts): under the hero's figure. */
		:global([data-smart-line][data-money-sum-place^='end'] .smart-line-text),
		:global([data-smart-line][data-money-sum-place^='end'] .money-working) {
			justify-content: flex-end;
			text-align: end;
			margin-inline-start: auto;
			/* The figure's own trailing inset (HERO_INPUT pr-2.5 / sm:pr-4), so
			   the sum's € ends under the figure's €. */
			padding-inline-end: 0.625rem;
		}
		@media (min-width: 40rem) {
			:global([data-smart-line][data-money-sum-place^='end'] .smart-line-text),
			:global([data-smart-line][data-money-sum-place^='end'] .money-working) {
				padding-inline-end: 1rem;
			}
		}
		:global([data-smart-line][data-money-sum-place^='end'] .money-sentence),
		:global([data-smart-line][data-money-sum-place^='end'] .money-keep[data-wrapped]) {
			/* A row of its own still ends under the figure: „Rechenweg zeigen" on a
			   second row stood at the left edge under a right-aligned sentence at
			   390. */
			justify-content: flex-end;
		}
		/* A working that nearly fills the line starts flush with the label, not a
		   few px right of it (data-flush comes from the dotKeep action). A wrapped
		   „Rechenweg zeigen" still ends under the figure (rule above). */
		:global([data-smart-line][data-money-sum-place^='end'] .money-working[data-flush]) {
			justify-content: flex-start;
		}
		:global([data-smart-line][data-money-sum-place='end-body'] .smart-line-text),
		:global([data-smart-line][data-money-sum-place='end-body'] .money-working) {
			font-size: var(--text-body);
			line-height: var(--text-body--line-height);
			font-variant-numeric: tabular-nums;
		}
		.money-working,
		.money-ask {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			column-gap: 0.375rem;
			row-gap: 0.25rem;
			font-variant-numeric: tabular-nums;
		}
		/* The lead stays whole on its row; only a lead longer than a whole row
		   (enlarged text in a narrow column) wraps inside itself (WCAG 1.4.10).
		   Its box is a chip row's (SmartSuggestion: 2 px and a chip of 24), so a
		   lead alone on its row keeps the pitch of the pills under it. */
		.money-ask-lead {
			min-width: 0;
			padding-top: 0.125rem;
			line-height: 1.5rem;
		}
		/* The working wraps before it gives way: the sentence takes a row of its
		   own and only a formula longer than a whole row ends in the ellipsis. */
		.money-working {
			min-width: 0;
		}
		.money-sentence {
			display: flex;
			min-width: 0;
			max-width: 100%;
			white-space: nowrap;
		}
		.money-sentence-edge {
			flex: none;
			/* A flex item drops its edge spaces; pre keeps them. */
			white-space: pre;
		}
		.money-formula {
			min-width: 0;
			overflow: hidden;
			text-overflow: ellipsis;
		}
		/* „Meintest du [12,50 €] oder [1.250 €]?" is one sentence at the chips'
		   size: words, „oder", the comma and the „?" sit on the chips' baseline
		   (SmartSuggestion). */
		.money-ask {
			font-size: var(--text-body);
			align-items: baseline;
			/* A word's space on both sides of a pill, as in SmartSuggestion's
			   question. Rows stand 28 px apart: 8 px between two pills, as many as
			   from the frame to the first one. */
			column-gap: 0.25rem;
			row-gap: 0.125rem;
		}
		/* Under a finger the rows part until each pill has its 44 px (hit-area)
		   for itself: a row is 2 px and a chip of 24. One row stays where it is. */
		@media (any-pointer: coarse) {
			.money-ask {
				row-gap: max(0.125rem, var(--hit-min, 44px) - 0.125rem - var(--smart-chip-h, 1.5rem));
			}
		}
		.money-chip-unit {
			display: inline-flex;
			align-items: baseline;
			white-space: nowrap;
		}
		.money-ask-mark {
			margin-inline-start: 0.25rem;
		}
		.money-ask-or {
			margin-inline-end: 0.25rem;
		}
		/* On its own edge, clear of the words, as SmartSuggestion's question has it. */
		.money-chip-unit :global(.smart-chip:focus-visible) {
			outline-offset: -2px;
		}
		.money-keep {
			flex: none;
			display: inline-flex;
			align-items: center;
			column-gap: 0.375rem;
			white-space: nowrap;
		}
		/* SmartField fades a scrolled input itself; the money field fades the
		   whole slot (the € rides along), so the input keeps no second fade. */
		.money-field :global(.smart-shell[data-scrolled] .smart-input) {
			mask-image: none;
		}
		/* A scrolled value fades in from the left, so its cut start reads as
		   scrolled, never as a sign („− 3,20“ when the start was 12,50 + …). */
		.money-field[data-scrolled] :global(.smart-slot) {
			mask-image: linear-gradient(to right, transparent, #000 1.25rem);
		}
		.money-dot {
			color: var(--ink-500);
		}
		/* A scrolled hero sum is cut at its start: the sign beside the cut would
		   read as part of the figure („− ,50 + 3,20"), so it steps out until the
		   start shows again. */
		.money-field[data-size='hero'][data-scrolled] .money-sign {
			visibility: hidden;
		}
		/* data-wrapped is set by the dotKeep action, which Svelte cannot see. */
		.money-keep:global([data-wrapped]) .money-dot {
			display: none;
		}
		/* Wrapped, the action keeps its own row: without its dot it would fit
		   back beside the sentence and read as part of it. */
		.money-keep:global([data-wrapped]) {
			flex-basis: 100%;
		}
		.money-show {
			color: var(--ink-900);
			font-weight: 600;
			text-decoration: underline;
			text-underline-offset: 2px;
			text-decoration-color: color-mix(in oklch, var(--ink-900) 35%, transparent);
			cursor: pointer;
		}
		.money-plus-action {
			display: inline-flex;
			align-items: center;
			gap: 0.25rem;
		}
		.money-plus-action :global(svg) {
			width: 0.875rem;
			height: 0.875rem;
			stroke-width: 2.25;
		}
		.money-plus-sum {
			font-weight: 500;
			color: var(--ink-700);
		}
		/* A fine pointer gets WCAG 2.5.8's 24 px floor as an invisible extension,
		   so the 17 px text row stays the line's height (`hit-area` gives a
		   coarse pointer its 44 px the same way). */
		@media not (any-pointer: coarse) {
			.money-show::after {
				content: '';
				position: absolute;
				inset-inline: 0;
				top: 50%;
				height: max(100%, 1.5rem);
				translate: 0 -50%;
			}
		}
		.money-show:hover {
			text-decoration-color: currentColor;
		}
		.money-show:focus-visible {
			outline: 2px solid var(--ring);
			outline-offset: 2px;
			border-radius: var(--radius-inner);
		}
		.money-rounded {
			color: var(--ink-500);
		}

		/* The working, small, beside the result it made. */
		.money-was {
			max-width: 12rem;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
			margin-right: 0.5rem;
			font-size: var(--text-meta);
			font-weight: 500;
			color: var(--au-field-placeholder);
			font-variant-numeric: tabular-nums;
		}
		.money-field[data-size='hero'] .money-was {
			margin-left: 0.5rem;
			font-size: var(--text-body);
		}

		/* money-composing (money-looks.ts). b `edge`: while an expression is in
		   the field, the € and the sign belong to the result the line says, so
		   the € leaves the last term for the edge and the sign steps back. */
		.money-field[data-expr][data-composing-look^='edge'][data-currency='hairline'] .money-cur {
			display: inline-block;
		}
		.money-field[data-expr][data-composing-look^='edge'][data-currency='hairline']
			:global(.smart-ghost[data-kind='struct']) {
			visibility: hidden;
		}
		/* The sign steps back only WHILE a sum is typed: a left field (a problem
		   that keeps its expression, ÷ 0) shows its direction at full ink, the
		   non-colour cue for money (WCAG 1.4.1). How far it steps
		   back is --money-sign-dim (MONEY_SIGN_DIM, money-composing b). */
		.money-field[data-composing-now][data-composing-look^='edge'] .money-sign {
			opacity: var(--money-sign-dim, 0.75);
		}
		/* b1 `edge-dim`: as b, and the hero's € steps back with the sign, so
		   „… + 8,90 €" no longer reads as euros for the last term only. The €
		   keys on the expression, not on focus: a ÷ 0 left standing has no
		   result to carry it, so it stays back until the sum settles (b1, c). */
		.money-field[data-size='hero'][data-expr][data-composing-look='edge-dim'] .money-cur {
			opacity: var(--money-sign-dim, 0.75);
		}
		/* c `line`: no € and no sign in the field; the live sum carries both. */
		/* The € collapses (no €-wide hole at the hero figure's end). */
		.money-field[data-expr][data-composing-look='line'] .money-cur {
			display: none;
		}
		.money-field[data-composing-now][data-composing-look='line'] .money-sign,
		.money-field[data-composing-now][data-composing-look='line'] :global(.smart-ghost[data-kind='struct']) {
			visibility: hidden;
		}
		/* money-sign `hug`: the sign stands beside the figure, the two
		   right-aligned as one unit; its leading box goes. */
		.money-field[data-sign-place='hug'] .money-sign {
			display: none;
		}
		.money-field[data-sign-place='hug'] :global(.smart-overlay > .smart-sizer) {
			position: relative;
		}
		.money-field[data-sign-place='hug']:not([data-empty]) :global(.smart-overlay > .smart-sizer::before) {
			content: var(--money-sign-glyph);
			position: absolute;
			direction: ltr;
			inset-inline-end: 100%;
			padding-inline-end: 0.3em;
			visibility: visible;
			font-weight: 600;
			color: var(--money-accent, var(--ink-700));
		}
		/* As specific as the rule that draws a leading symbol (above), which says no sign. */
		.money-field[data-sign-place='hug'][data-size='hero'][data-currency='lead']:not([data-empty])
			:global(.smart-shell[data-fits]:not([data-composing]) .smart-overlay:not(.smart-popline) > .smart-sizer::before) {
			content: var(--money-sign-glyph) var(--money-symbol);
		}
		.money-field[data-sign-place='hug'][data-composing-now][data-composing-look^='edge']
			:global(.smart-overlay > .smart-sizer::before) {
			opacity: var(--money-sign-dim, 0.75);
		}
		.money-field[data-sign-place='hug'][data-composing-now][data-composing-look='line']
			:global(.smart-overlay > .smart-sizer::before),
		.money-field[data-size='hero'][data-currency='lead'][data-composing-now][data-composing-look='line']
			:global(.smart-shell[data-fits]:not([data-composing]) .smart-overlay:not(.smart-popline) > .smart-sizer::before) {
			content: none;
		}
	}
</style>
