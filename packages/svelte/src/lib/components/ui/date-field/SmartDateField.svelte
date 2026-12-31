<!--
	SmartDateField — the date field that understands words.

	The DateField contract, rebuilt on the smart-field foundation:
	`TT.MM.JJJJ` with the auto-dot and the comma keyboard, ISO in and ISO out,
	the ratified sentences, the quick chips and the calendar. On top of it:

	- words become a day: `gestern`, `letzten Fr`, `vor 3 Tagen`, `15. März`,
	  echoed in the one line as a full sentence with the weekday;
	- the phrase finishes itself (a ghost; → or End takes it, Tab never does);
	- the year arrives on its own (`15.3.` shows `2026` after the dots, by the
	  field's direction: a Beleg looks back, a Frist forward);
	- ↑/↓ step a day (Shift: a week), PageUp/PageDown a month, stopping at
	  min/max with a small refusal instead of a silent wall;
	- a date more than a year away asks „stimmt das Jahr?" and never blocks.

	The form gets the ISO date through `formdata` (display ≠ payload); the
	visible input carries `name`, so no-JS posts the typed text and the server
	reads it with `parseDateText` (same parser; the app's server and its
	SmartDateField must count from the same `today`).
-->
<script lang="ts" module>
	import type { ProblemLook } from '../smart-field/problem-look.js';
	import type { FieldWidth } from '../_shared/control-size.js';
	import type { DateDirection } from '../../../engines/date/calendar.js';
	import type { BoundMessage } from '../../../engines/date/input.js';
	import type {
		FieldCharge,
		RefusalMode,
		SmartFieldState,
		TimingOptions
	} from '../smart-field/index.js';
	import type { DateQuick, DateQuickAt } from './quick-picks.js';
	import type { DateMessages, DateReading, PlausibleOption } from './smart-date.js';
	import type { DateStatusAt, HeroCalendarAt } from './date-trail.js';

	export interface SmartDateFieldProps {
		/** Form name; the form receives the ISO date under it. */
		name?: string;
		/** `$bindable` ISO `YYYY-MM-DD`; empty string means no (valid) value. */
		value?: string;
		/**
		 * The day “today” is, ISO. Default: the app's today from AuroraContext
		 * (counted in the app's time zone), the same day the
		 * mask, the calendar and the server count from; never the device's.
		 * Year inference, words, arrows, bounds and the quick chips all count
		 * from it.
		 */
		today?: string;
		required?: boolean;
		/** What an empty press says under this field, in the form's own words ("How much was it?"). Default: the shared sentence, `smartFieldMessages.required`. */
		requiredMessage?: string;
		disabled?: boolean;
		/**
		 * Shows the date as a value to read and copy: the calendar, the quick
		 * chips and the arrow steps are off; the field wears `FIELD_SURFACE`'s
		 * read-only look of every field (`data-aurora-readonly`): the box with
		 * a lock, or the value alone.
		 */
		readonly?: boolean;
		id?: string;
		/** Inclusive bounds, ISO. Rejected with a sentence, not silence. */
		min?: string;
		max?: string;
		minError?: BoundMessage;
		maxError?: BoundMessage;
		/** The quick picks (the phone path to words): named days and picks of the app's own. */
		quick?: DateQuick[];
		/** Where they stand. Default: the app's `dateQuickAt`, else `auto`. */
		quickAt?: DateQuickAt;
		/**
		 * Inclusive year range: the calendar's year select, and the years the
		 * field accepts at all (a year outside is the field's own problem,
		 * never confirmed). Default 1900–2100 for typing.
		 */
		years?: [from: number, to: number];
		/**
		 * The month an empty calendar opens on (ISO, default today). A birth
		 * date opens decades back instead of on this month.
		 */
		openAt?: string;

		/** The field's name for the calendar and the submit guard. */
		label?: string;
		/**
		 * `field` = the 44 px form canon, `row` = the toolbar canon, `pair` = the
		 * field grammar at the hero shell's 56 px, for a date that shares a row
		 * with an amount (compact only; DateField's `size="hero"` default),
		 * `strong` = `field` with a firmer and slightly larger date.
		 */
		size?: 'field' | 'strong' | 'row' | 'pair';
		/** Caps the field's width by its content type; default `full` (the column's width). */
		width?: FieldWidth;
		/**
		 * `hero`: the amount's figure twin (hero-field-class.ts): the calendar
		 * glyph leading, the date a bold right-aligned figure (DateField's
		 * `heroAnatomy="figure"`).
		 */
		variant?: 'compact' | 'hero';
		/**
		 * `variant="hero"` only: the calendar stands at the `start` (default), as the
		 * amount's sign does, or at the `end`, as in every other date field.
		 */
		calendarAt?: HeroCalendarAt;
		/** Which side of today a year-less date falls on. Default: derived from min/max. */
		direction?: DateDirection;
		/** Words and the phrase ghost. Default true. */
		phrases?: boolean;
		/** Never infer the year: `15.3.` asks for it (a birth date). Default false. */
		yearRequired?: boolean;
		/** Range outside which a valid date gets the soft hint: `"recent"` (default, ±1 year), `"past"`, `"future"`, `false` or `{ from, to }`. */
		plausible?: PlausibleOption;
		/** Arrow-key stepping. Default true. */
		stepKeys?: boolean;
		/**
		 * Where the understood day is echoed. `line` (default): a sentence with
		 * the weekday in the one line. `field`: `→ 28.09.2026` drawn after the
		 * text, the line keeps its hint. `leave`: nothing live; leaving writes
		 * `TT.MM.JJJJ`.
		 */
		echo?: 'line' | 'field' | 'leave';
		/**
		 * The phone keyboard. `numeric` (default): the keypad; words come from the
		 * quick chips. `text`: the text keyboard, so words can be typed. `switch`:
		 * the keypad plus an in-field “Abc” key.
		 */
		keyboard?: 'numeric' | 'text' | 'switch';
		/** Where “loads up” shows in the field (they combine): ring (default), edge, both, none. */
		fieldCharge?: FieldCharge;
		/** How the field says no (C escalate default, B pop, A tint). */
		refusal?: RefusalMode;
		/**
		 * How a shown problem looks. Default `PROBLEM_LOOK`.
		 * @studio
		 */
		problemLook?: ProblemLook;
		/**
		 * Where the status sits beside the calendar (default `DATE_STATUS_AT`). A paired date whose value
		 * would not fit beside the status (measured) always uses `badge`.
		 * @studio
		 */
		statusAt?: DateStatusAt;
		/**
		 * A stored value wears the quiet check at rest, and one outside
		 * `plausible` is asked about (default `DATE_SEEDED_CHECK`). Off: the field
		 * says neither until the person edits the date.
		 * @studio
		 */
		seededCheck?: boolean;
		/** The foundation's timing switches (`problemAtRest`, `acceptIsRest`). */
		timing?: Partial<TimingOptions>;
		/** Static hint when the field stands alone (inside a FieldGroup, the group's). */
		hint?: string;
		/** The hint stays while the field shows an error, which then stands below it: for a hint that says how to fill the field in. Inside a FieldGroup, the group's. Default: what `AuroraRoot keepHint` says, else the error takes its place. */
		keepHint?: boolean;
		placeholder?: string;
		/** Server / form error: shown at once, gone on the next edit. */
		error?: string;
		/** The field's words (problems, hints, phrase ghost), merged over the German pack. */
		messages?: Partial<DateMessages>;
		/** From FieldGroup's snippet. */
		describedBy?: string;
		invalid?: boolean;
		'aria-invalid'?: boolean;
		'aria-describedby'?: string;
		/** For callers with no visible label (bulk bars, sheets). */
		'aria-label'?: string;
		class?: string;
		/**
		 * Fires with the ISO date (or '') when the person's edit (typing, a
		 * chip, the calendar, the settle on leave) changed `value`, after it is
		 * written and read back. Never for a caller's `value` or a re-validation
		 * (a new `min`, `max` or today).
		 */
		onchange?: (iso: string) => void;
		/** Every change of the field's state, `parsed` = the understood ISO date. */
		onstate?: (s: SmartFieldState<string>) => void;
		/** `data-testid` on the input. None by default: two fields never share one. */
		inputTestId?: string;
		wrapperTestId?: string;
		/** Stamps `data-testid="<prefix>-<key>"` on the quick picks when set. */
		quickTestIdPrefix?: string;
		/**
		 * The pick's testid suffix per key (default: the key). DateField passes
		 * `heute` / `gestern`, the testid pins its callers and e2e use.
		 */
		quickTestIdKeys?: Partial<Record<string, string>>;
	}

	/** What the shell hands back as `parsed`: the whole reading plus the raw text it was made from. */
	type Parsed = DateReading & { raw: string };
</script>

<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { cn } from '../../../utils.js';
	import {
		SmartField,
		SmartSuggestion,
		keepFocus,
		type SmartFieldApi,
		type Validation
	} from '../smart-field/index.js';
	import {
		getFieldLineHost,
		onTextMetricsChange
	} from '../field-group/field-line.js';
	import {
		isoToDisplay,
		convertDateText,
		NOT_UNDERSTOOD_QUOTE_MAX,
		NOT_UNDERSTOOD_QUOTE_NARROW
	} from '../../../engines/date/input.js';
	import { capitalizeMonths } from '../../../engines/date/phrases.js';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import DatePicker from './DatePicker.svelte';
	import { DATE_SEEDED_CHECK, DATE_STATUS_AT, HERO_CALENDAR_AT, PAIR_BADGE_BELOW_PX } from './date-trail.js';
	import { createDateMask } from './date-mask.js';
	import { datePlaceholder } from './date-chrome.js';
	import { dateOrderOf } from '../../../engines/date/order.js';
	import { dateMessages } from './date-messages.js';
	import { getDateRangeMarks } from './date-range-marks.js';
	import { readDate, stepDate, type SmartDateOptions } from './smart-date.js';
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	import { onFormReset } from '../_shared/form-reset.js';
	import DateQuickPicks from './DateQuickPicks.svelte';
	import { DATE_QUICK_AT, resolveQuicks } from './quick-picks.js';
	/** A line at least this wide quotes 12 characters, a narrower one 8. */
	const LINE_WIDE_PX = 300;

	let {
		name,
		value = $bindable(''),
		today: todayProp,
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
		quickAt: quickAtProp,
		years,
		openAt,
		label,
		size = 'field',
		width,
		variant = 'compact',
		calendarAt = HERO_CALENDAR_AT,
		direction,
		phrases = true,
		yearRequired = false,
		plausible,
		stepKeys = true,
		echo = 'line',
		keyboard = 'numeric',
		fieldCharge,
		refusal,
		problemLook,
		statusAt: statusAtProp,
		seededCheck = DATE_SEEDED_CHECK,
		timing,
		hint,
		keepHint,
		placeholder,
		error,
		messages,
		describedBy,
		invalid = false,
		'aria-invalid': ariaInvalid,
		'aria-describedby': ariaDescribedBy,
		'aria-label': ariaLabel,
		class: className,
		onchange,
		onstate,
		inputTestId,
		wrapperTestId,
		quickTestIdPrefix,
		quickTestIdKeys
	}: SmartDateFieldProps = $props();

	const uid = $props.id();
	/** The calendar leads: only a figure's, and only at its `start`. */
	const leads = $derived(variant === 'hero' && calendarAt === 'start');
	const fieldId = $derived(id ?? `${uid}-date`);
	const formatHintId = `${uid}-date-format`;
	const host = getFieldLineHost();

	const m = useMessages(dateMessages, () => messages);

	const aurora = useAurora();
	const today = $derived(todayProp ?? aurora.today());
	/** The order digits are typed and shown in: the context locale's (en-US `03/15/2026`). */
	const order = $derived(dateOrderOf(aurora.locale));
	/**
	 * The locale switched under the field: the text is rewritten group for
	 * group in the new order (`03.04.2026` → `04/03/2026`), quietly, so the
	 * next leave reads the same day, never its mirror. A half-typed date goes
	 * back to the committed value; words stay as typed.
	 */
	// svelte-ignore state_referenced_locally
	let shownOrder = order;
	// Before the field re-reads its text with the new mask: the rewrite has to
	// land first, or the old order's text is read once in the new order.
	$effect.pre(() => {
		const next = order;
		untrack(() => {
			if (next === shownOrder) return;
			const prev = shownOrder;
			shownOrder = next;
			const raw = field?.getRaw() ?? '';
			// A date still being typed is dropped for the committed value: its
			// groups mean something else in the new order.
			const same = convertDateText(raw, prev, next);
			const rewritten = same ?? isoToDisplay(lastIso, next);
			// Never an edit: no undo step back to the old order's text. The same
			// day in the new order stays whose it was, a typed one with its check.
			if (rewritten === raw) return;
			if (ownText !== null) ownText = rewritten;
			field?.reseed(rewritten, { keep: same !== null });
		});
	});
	/** A quick pick that says what the line's word chip already offers („Gestern" / „gestern"). */
	const duplicatesWordChip = (word: string) =>
		!!leftWord && (!focused || asked) && word.toLowerCase() === leftWord.trim().toLowerCase();
	/** One end of a period (DateRangeField), or nothing. */
	const marks = getDateRangeMarks();
	const maskOpts = $derived<SmartDateOptions>({
		today,
		start: marks?.half === 'to' ? marks.other || undefined : undefined,
		direction,
		min,
		max,
		minError,
		maxError,
		phrases,
		yearRequired,
		plausible,
		years,
		messages: m,
		order
	});
	/**
	 * The line's own width. The not-understood sentence must hold one row
	 * without a second reserved one (the date sits in dense forms): from
	 * 300 px it quotes up to 12 characters, below (a 360 px phone gives the
	 * line 288) up to 8, cut with „…“. Narrower still (a paired
	 * date, the Playground's 256 px), the quote gets only the room the rest
	 * of the sentence leaves, measured in the line's own font, and none at
	 * all when that is too little: „Das verstehen wir nicht – probier 15.3.“
	 *. Unknown means 12.
	 */
	let lineWidth = $state<number | null>(null);
	let lineEl: HTMLElement | null = null;
	/** Px per quote unit: one ordinary lowercase letter of the 12 px line (date-input's glyph weights). */
	const QUOTE_UNIT_PX = 7;
	function lineTextWidth(text: string): number | null {
		if (!lineEl || typeof document === 'undefined') return null;
		measureCtx ??= document.createElement('canvas').getContext('2d');
		if (!measureCtx) return null;
		const cs = getComputedStyle(lineEl);
		measureCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
		return measureCtx.measureText(text).width;
	}
	const quoteMax = $derived.by(() => {
		if (lineWidth === null) return NOT_UNDERSTOOD_QUOTE_MAX;
		const step = lineWidth < LINE_WIDE_PX ? NOT_UNDERSTOOD_QUOTE_NARROW : NOT_UNDERSTOOD_QUOTE_MAX;
		// The sentence around an empty quote: what the quote must leave room for.
		const frame = lineTextWidth(m.notUnderstood({ text: '', quoteMax: NOT_UNDERSTOOD_QUOTE_MAX }));
		if (frame === null) return step;
		const room = Math.floor((lineWidth - frame - 4) / QUOTE_UNIT_PX);
		return Math.max(0, Math.min(step, room));
	});
	/** One row of the line: the echo steps to its short form past it. */
	const fitsLine = $derived.by(() => {
		const w = lineWidth;
		if (w === null) return undefined;
		return (text: string) => {
			const tw = lineTextWidth(text);
			return tw === null || tw <= w;
		};
	});
	const opts = $derived<SmartDateOptions>({ ...maskOpts, quoteMax, fitsLine });
	onMount(() => {
		let ro: ResizeObserver | null = null;
		let frame = 0;
		let tries = 0;
		// The line is the FieldGroup's (or the shell's own): it may mount a
		// frame after the field, so look for it until it is there.
		const find = () => {
			const el = document.querySelector<HTMLElement>(
				`[data-smart-line][data-smart-for="${CSS.escape(fieldId)}"]`
			);
			if (!el) {
				if (++tries < 10) frame = requestAnimationFrame(find);
				return;
			}
			lineEl = el;
			// 0 = not laid out (hidden, or no layout at all): unknown, not narrow.
			lineWidth = el.getBoundingClientRect().width || null;
			if (typeof ResizeObserver === 'undefined') return;
			ro = new ResizeObserver((entries) => {
				const w = entries[0]?.contentRect.width;
				if (w) lineWidth = w;
			});
			ro.observe(el);
		};
		find();
		return () => {
			cancelAnimationFrame(frame);
			ro?.disconnect();
		};
	});
	/**
	 * A paired date in half a phone column (137 px at 360, 152 at 390) has no
	 * room for a status beside the calendar: the status takes the glyph's
	 * place while it shows, so the date keeps its 92 px of text.
	 */
	/** A late web font or a text-spacing change measures the badge rule again. */
	let metricsTick = $state(0);
	onMount(() => {
		const off = onTextMetricsChange(() => metricsTick++);
		document.fonts?.ready.then(() => metricsTick++);
		return off;
	});
	/**
	 * So does a new figure size. In a HeroPair the date takes the Betrag's size
	 * a frame after a resize (`--hero-figure-size`), so the rule measured the
	 * old size: going from a 140 to a 150 px row it read 13 px, kept the status
	 * inside and the 15 px date clipped by 8 px. The text's own box
	 * changes width with the size, so watching it catches every step. The frame's
	 * own width counts too: `width` narrows it while the line keeps the column.
	 */
	$effect(() => {
		const el = input;
		if (!el || typeof ResizeObserver === 'undefined') return;
		if (!((size === 'pair' && variant === 'compact') || variant === 'hero')) return;
		const shell = el.closest('[data-slot="smart-shell"]');
		const sizer = shell?.querySelector('.smart-sizer');
		if (!shell || !sizer) return;
		const read = () => `${getComputedStyle(el).fontSize} ${shell.clientWidth}`;
		let last = read();
		const ro = new ResizeObserver(() => {
			const now = read();
			if (now === last) return;
			last = now;
			metricsTick++;
		});
		ro.observe(sizer);
		ro.observe(shell);
		return () => ro.disconnect();
	});
	const statusAt = $derived<DateStatusAt>(
		((size === 'pair' && variant === 'compact') || variant === 'hero') &&
			lineWidth !== null &&
			metricsTick >= 0 &&
			pairNeedsBadge(lineWidth)
			? 'badge'
			: (statusAtProp ?? DATE_STATUS_AT)
	);
	/**
	 * The badge only when the value would not fit beside a status of its own:
	 * the shell's text room (less its insets, the calendar, a status and its
	 * gaps) against a whole date at the field's own size, measured, not a
	 * fixed width. Unmeasured: the old 11rem rule.
	 *
	 * The figure (`variant="hero"`) has its own geometry: the calendar
	 * LEADS, with its margins, the status trails, and the trailing inset is the
	 * last part's margin rather than the shell's padding. Counted as the
	 * compact pair's trail, a 200 px figure was told it fitted and clipped
	 * „30.11.2026" by 15 px.
	 */
	function pairNeedsBadge(lineRoom: number): boolean {
		const shell = input?.closest<HTMLElement>('[data-slot="smart-shell"]');
		// The frame is as wide as the line, or narrower (`width`).
		const width = Math.min(lineRoom, shell?.getBoundingClientRect().width || lineRoom);
		if (!input || !shell || typeof document === 'undefined') return width < PAIR_BADGE_BELOW_PX;
		measureCtx ??= document.createElement('canvas').getContext('2d');
		if (!measureCtx) return width < PAIR_BADGE_BELOW_PX;
		const cs = getComputedStyle(input);
		measureCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
		const value = measureCtx.measureText('00.00.0000').width * 1.06;
		const sh = getComputedStyle(shell);
		const pad = parseFloat(sh.paddingLeft) + parseFloat(sh.paddingRight);
		// The figure sets its gap to 0; only a missing value falls back.
		const gapPx = parseFloat(sh.columnGap);
		const gap = Number.isNaN(gapPx) ? 8 : gapPx;
		// The calendar alone: a status in its place must not change the room the
		// rule measures, or the rule depends on its own last answer. So the
		// trigger is measured with its margins, never the slot it sits in.
		const leadGlyph = leads ? shell.querySelector<HTMLElement>('.smart-lead > *') : null;
		if (leadGlyph) {
			const g = getComputedStyle(leadGlyph);
			const lead =
				leadGlyph.getBoundingClientRect().width + parseFloat(g.marginLeft) + parseFloat(g.marginRight);
			const last = shell.lastElementChild;
			const end = last ? parseFloat(getComputedStyle(last).marginInlineEnd) || 0 : 0;
			const room = width - pad - lead - STATUS_PX - end - 2 * gap;
			return value + FIT_SLACK > room;
		}
		const trail =
			shell
				.querySelector<HTMLElement>('.smart-trail > :not(.smart-status, .date-quick)')
				?.getBoundingClientRect().width ?? 36;
		// A figure whose calendar trails has its start inset on the text, not on the shell.
		const slot = shell.querySelector<HTMLElement>('.smart-slot');
		const start = slot ? parseFloat(getComputedStyle(slot).marginInlineStart) || 0 : 0;
		const room = width - pad - start - trail - STATUS_PX - 2 * gap;
		return value + FIT_SLACK > room;
	}
	// The mask never needs the line's width: a resize must not rebuild it.
	const mask = $derived(createDateMask(maskOpts));

	let field = $state<SmartFieldApi>();
	marks?.hold({
		empty: () => {
			ownText = '';
			field?.reseed('');
		},
		dismissError: () => field?.dismissError(),
		wake: () => field?.wake()
	});
	let input = $state<HTMLInputElement>();
	let triggerEl = $state<HTMLButtonElement | null>(null);

	// ── what the field currently reads (mirrored from the shell's `parsed`) ──
	let reading = $state<Parsed | null>(null);
	let focused = $state(false);
	/** The echo stays in the line while focused and for 2 s after leave. */
	let echoOn = $state(false);
	let echoTimer: ReturnType<typeof setTimeout> | undefined;
	/** Esc dismissed the ghost for exactly this text. */
	let dismissedFor = $state<string | null>(null);
	/** „Nein" on the day-only offer, for exactly this text: then the field asks for the month. */
	let offerDismissedFor = $state<string | null>(null);
	/** „Nein" on the word chip, for exactly this text: then the line says it did not understand. */
	let wordDismissedFor = $state<string | null>(null);
	const choicesSentence = (items: { label: string }[]) =>
		`${m.choosePrompt}: ${items.map((c) => c.label).join(' / ')}?`;
	/** The person asked (leave, submit): the line's chip is out, so a quick chip saying the same steps back. */
	let asked = $state(false);

	// ── ISO in: seed once, then only a real outside change re-seeds ──────────
	const normalisedProp = $derived(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '');
	// svelte-ignore state_referenced_locally
	let seedValue = $state(normalisedProp);
	// svelte-ignore state_referenced_locally
	let lastIso = normalisedProp;
	$effect(() => {
		const v = normalisedProp;
		untrack(() => {
			// A parent that mirrors our onchange ('' for a rejected date) must never
			// wipe the text the person has to fix: only a value we did not report
			// ourselves is news.
			if (v === lastIso) return;
			lastIso = v;
			seedValue = v;
			// A reset to the value seeded before leaves `seedValue` as it was, so
			// SmartField's own re-seed never hears it: write the text here too.
			ownText = isoToDisplay(v, order);
			field?.reseed(ownText);
		});
	});

	// ── The day drawn after the words, only where it fits whole ───────
	let measureCtx: CanvasRenderingContext2D | null = null;
	/**
	 * Slack after the text, px. The status sits at the trailing edge outside
	 * the input (owner decision, 08.10), so the text may use the input's whole width.
	 */
	const FIT_SLACK = 4;
	/** The status's box beside the value (the ring is 22 px), px. */
	const STATUS_PX = 22;
	/**
	 * The input's width, as state: the status slot takes its room when the
	 * check blooms, so a day that fitted while typing may no longer fit at
	 * rest. Reading it here re-runs the shell's validate, and the line says
	 * the day instead of an empty ghost (at 390 with 16px text).
	 */
	let inputRoom = $state(0);
	$effect(() => {
		const el = input;
		if (!el || echo !== 'field' || typeof ResizeObserver === 'undefined') return;
		const ro = new ResizeObserver(() => (inputRoom = el.clientWidth));
		ro.observe(el);
		return () => ro.disconnect();
	});
	function fitsInField(text: string): boolean {
		void inputRoom;
		if (!input || typeof document === 'undefined') return true;
		measureCtx ??= document.createElement('canvas').getContext('2d');
		if (!measureCtx) return true;
		const cs = getComputedStyle(input);
		// The computed `font` shorthand is empty on inputs in Chromium: build it.
		measureCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
		// Canvas knows no tabular figures; they run a little wider.
		const width = measureCtx.measureText(text).width * 1.06;
		const room = input.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
		return width + FIT_SLACK <= room;
	}
	/**
	 * What option B draws after the text: ` → 01.10.2026`, or ` → 01.10.` in
	 * the current year when the whole date would not fit. `null` when neither
	 * fits: the line says the day instead (never a clipped year). '' when there
	 * is nothing to echo.
	 */
	function fieldEchoFor(raw: string, r: DateReading): string | null {
		if (echo !== 'field' || !r.iso) return '';
		if (r.verdict !== 'valid' && r.verdict !== 'unusual') return '';
		const display = isoToDisplay(r.iso, order);
		if (raw.trim() === display) return '';
		const full = ` → ${display}`;
		if (fitsInField(`${raw}${full}`)) return full;
		const short = ` → ${display.slice(0, 6)}`;
		if (r.iso.slice(0, 4) === today.slice(0, 4) && fitsInField(`${raw}${short}`)) return short;
		return null;
	}

	/**
	 * The year the field guessed, with the words that said so: the leave
	 * writes `03.11.2025` in, and its echo keeps „– letztes Jahr" with it,
	 * so the person learns the year went backward after the commit too
	 *. Keyed by the settled text; any other text drops it.
	 */
	let guessedYear: { settled: string; note: string } | null = null;
	function withGuessedYear(raw: string, r: ReturnType<typeof readDate>, text: string | undefined) {
		if (r.yearNote && r.settled) guessedYear = { settled: r.settled, note: r.yearNote };
		else if (guessedYear && raw.trim() !== guessedYear.settled) guessedYear = null;
		if (!text || !guessedYear || raw.trim() !== guessedYear.settled || r.yearNote) return text;
		const long = `${text} – ${guessedYear.note}`;
		return !fitsLine || fitsLine(long) ? long : text;
	}

	function validate(raw: string): Validation<Parsed> {
		const r = readDate(raw, opts);
		// After Esc said „not that word", the field stops asserting its day.
		const lineEcho = echo === 'line' || (echo === 'field' && fieldEchoFor(raw, r) === null);
		const said = withGuessedYear(
			raw,
			r,
			lineEcho && !(r.verdict === 'partial' && dismissedFor === raw) ? r.echo?.text : undefined
		);
		// A bare day or a year on its way is explained by its offer chip, until
		// the person says no to it; then the line says what is missing. An
		// ambiguous word is explained by its choices.
		const offered = !!r.offer && offerDismissedFor !== raw;
		const chosen = (r.verdict === 'partial' || r.verdict === 'malformed') && !!r.choices;
		// A date nobody typed (stored, picked) stands whole beside its picks, and
		// has no echo there: in the line it would push the picks out just when the
		// person comes to change the day, under a frame that holds them it would
		// open a row, and every pick would move the form. Typed text is echoed;
		// beside a hint the picks have a row of their own.
		const quiet =
			quickOn &&
			(quickAt === 'line' || quickAt === 'inside') &&
			!(host ? host.hinted : hint) &&
			raw !== '' &&
			raw === ownText;
		// Echo B and C (and a quiet date) show no sentence: a screen reader hears
		// the day instead of the bare „Passt." when the value becomes right.
		const spoken =
			(!lineEcho || quiet) && r.iso && (r.verdict === 'valid' || r.verdict === 'unusual')
				? m.echo(r.iso)
				: undefined;
		// A chip that explains a value which cannot be sent (a bare day, a year
		// on its way, an unfinished word, US order) is the field's own problem
		// on leave: empty status slot, warn edge, aria-invalid. Never the quiet
		// „?", which in this kit means unusual-but-fine.
		const explainedByChip =
			(r.verdict === 'partial' && r.ghost?.kind === 'phrase' && wordDismissedFor !== raw) ||
			offered ||
			chosen;
		const blocks = r.verdict === 'partial' || r.verdict === 'invalid' || r.verdict === 'malformed';
		const chipFix =
			explainedByChip && blocks
				? (r.offer && offered ? isoToDisplay(r.offer, order) : (r.choices?.[0]?.value ?? `${raw}${r.ghost?.text ?? ''}`))
				: null;
		return {
			verdict: r.verdict,
			// Nothing typed is nothing to count: no ring over the placeholder.
			progress: r.verdict === 'empty' ? NaN : r.progress,
			canonical: r.iso ?? undefined,
			parsed: { ...r, raw },
			// A word resting on its ghost is explained by its chip after leave,
			// not by a sentence (the chip shows when the problem has no text).
			problem: explainedByChip ? undefined : r.problem?.text,
			problemShort: explainedByChip ? undefined : r.problem?.short,
			confirmation:
				r.verdict === 'unusual' ? r.problem?.text : echoOn && !quiet ? said : undefined,
			confirmationShort: r.verdict === 'unusual' ? r.problem?.short : undefined,
			// An unusual value asks a question: the quiet „?", never a full ring or check.
			confirmationTone: r.verdict === 'unusual' ? 'nudge' : undefined,
			announce: spoken,
			// A reading the next key may still change (`15.1`, `15.10.`, `mo`)
			// names no day while typing; it is said when it blooms (rest, leave).
			progressText: r.growing || quiet ? undefined : said,
			// A weekday that contradicts its date stops the first submit once (the
			// soft stop keeps focus here and says the choices); the next one
			// sends the date as written.
			suggestion:
				r.verdict === 'unusual' && r.choices
					? { kind: 'chip', value: r.choices[0]!.value, confident: true }
					: chipFix !== null
						? {
								kind: r.ghost && !offered && !chosen ? 'ghost' : 'chip',
								value: chipFix,
								confident: false,
								blocking: true
							}
						: r.ghost
							? { kind: 'ghost', value: `${raw}${r.ghost.text}`, confident: false }
							: null
		};
	}

	const ghost = $derived(
		focused && reading?.ghost && dismissedFor !== reading.raw ? reading.ghost : null
	);
	/** The understood day drawn after the text while focused (never taken by a key). */
	const fieldEcho = $derived(
		focused && !ghost && reading ? (fieldEchoFor(reading.raw, reading) ?? '') : ''
	);
	// The keypad, with an in-field key that switches to letters for words.
	let lettersOn = $state(false);
	const inputmode = $derived(
		keyboard === 'text' || (keyboard === 'switch' && lettersOn) ? 'text' : 'numeric'
	);
	function toggleLetters() {
		lettersOn = !lettersOn;
		// A phone only swaps its keyboard on a fresh focus. Blur and focus in
		// the SAME task: the shell decides a leave on the next task and finds
		// focus back in the field, so the swap is never a leave (a refocus a
		// frame later lost that race in WebKit: settle, problem, „Vorschlag …").
		if (!input) return;
		const end = input.value.length;
		const [from, to] = [input.selectionStart ?? end, input.selectionEnd ?? end];
		input.blur();
		input.focus();
		input.setSelectionRange(from, to);
	}
	// The line's chips. They exist whenever the reading has one to offer; the
	// shell decides WHEN one shows: after leave or a held submit, explaining a
	// problem that has no sentence (these readings are never at rest, so a
	// pause never shows them), or at rest for a question on a valid value.
	/**
	 * Marks a row that scrolls sideways: `data-more` while text lies beyond the
	 * right edge, `data-scrolled` once it has moved off the left, so the edge
	 * fades and the row is discoverable.
	 */
	function scrollEdges(node: HTMLElement) {
		const update = () => {
			node.toggleAttribute('data-more', node.scrollLeft + node.clientWidth < node.scrollWidth - 1);
			node.toggleAttribute('data-scrolled', node.scrollLeft > 1);
		};
		update();
		node.addEventListener('scroll', update, { passive: true });
		const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
		ro?.observe(node);
		return {
			destroy() {
				node.removeEventListener('scroll', update);
				ro?.disconnect();
			}
		};
	}
	/** A word left unfinished: its whole form as one chip. */
	const leftWord = $derived(
		reading?.verdict === 'partial' &&
			reading.ghost?.kind === 'phrase' &&
			wordDismissedFor !== reading.raw
			? capitalizeMonths(`${reading.raw}${reading.ghost.text}`, m.phrases)
			: null
	);
	/** The take is spoken as the day it became („Übernommen: Montag, 5. Oktober 2026."). */
	const takenMessages = $derived({
		taken: (v: string) => m.taken(readDate(v, opts).echo?.text ?? v),
		takenUndo: (v: string) => m.taken(readDate(v, opts).echo?.text ?? v)
	});
	/** A bare day, or a year on its way: the date the field would take, as a question. */
	const offerText = $derived(
		reading?.offer && offerDismissedFor !== reading.raw ? isoToDisplay(reading.offer, order) : null
	);
	/** What the person typed stays plain in the chip; what the field adds is marked. */
	const offerParts = $derived.by(() => {
		if (!offerText || !reading) return undefined;
		const typed = reading.raw.trim();
		let same = 0;
		while (same < typed.length && typed[same] === offerText[same]) same++;
		return [
			{ t: offerText.slice(0, same), changed: false },
			{ t: offerText.slice(same), changed: true }
		];
	});
	/** An ambiguous word's endings, or the two days a contradicting weekday may mean. */
	const choices = $derived(reading?.choices ?? null);

	/**
	 * A chip's take, with its text captured when the chip renders: from the
	 * keyboard the chip first hands focus back to the input, which hides the
	 * chip's source before the take runs.
	 */
	const take = (text: string) => () => takeText(text);
	/**
	 * Take a chip's text. After leave (the chip explained a problem), the take
	 * settles like a leave would: the field shows TT.MM.JJJJ and its echo for
	 * the settle's two seconds, so the person sees which day the words became.
	 */
	function takeText(text: string) {
		const settled = focused ? null : readDate(text, opts).settled;
		if (settled && coarse) {
			// Under a finger a take after leave settles like a calendar tap: the
			// value goes in and focus stays where the person tapped, so the
			// keypad does not come back up over the echo and the check.
			setFromPicker(readDate(settled, opts).iso ?? '');
			return;
		}
		field?.replace(settled ?? text);
		if (settled) {
			clearTimeout(echoTimer);
			echoOn = true;
			echoTimer = setTimeout(() => (echoOn = false), 2000);
		}
	}

	function takeGhost(): boolean {
		if (!ghost || !reading) return false;
		field?.replace(`${reading.raw}${ghost.text}`);
		return true;
	}

	// ── keyboard ────────────────────────────────────────────────────────────
	let stepPlay = $state(0);
	let stepSayTimer: ReturnType<typeof setTimeout> | undefined;
	let stepDir = $state<'up' | 'down'>('up');

	function onKeydown(e: KeyboardEvent) {
		if (!input || !reading || readonly || disabled) return;
		if (e.altKey && e.key === 'ArrowDown') {
			e.preventDefault();
			triggerEl?.click();
			return;
		}
		const atEnd = input.selectionStart === input.value.length && input.selectionEnd === input.value.length;
		// The structural year ghost is taken like the phrase ghost; the shell
		// takes only completions itself.
		if ((e.key === 'ArrowRight' || e.key === 'End') && atEnd && ghost?.kind === 'year') {
			e.preventDefault();
			takeGhost();
			return;
		}
		if (!stepKeys || e.altKey || e.metaKey || e.ctrlKey) return;
		const step = stepDate(reading.raw, input.selectionStart ?? reading.raw.length, e, opts);
		if (!step) return;
		e.preventDefault();
		if (step.display !== reading.raw) {
			// A step is a nudge, not a decision: it never counts as rest.
			field?.replace(step.display, undefined, undefined, { rest: false });
			input.setSelectionRange(step.caret, step.caret);
			stepDir = e.key === 'ArrowUp' || e.key === 'PageUp' ? 'up' : 'down';
			stepPlay++;
			// Said once the burst of steps is over, and for the day the field holds
			// THEN: the shell's gate would read out a day we had already left.
			clearTimeout(stepSayTimer);
			stepSayTimer = setTimeout(() => {
				const held = reading?.iso ?? step.iso;
				field?.say(m.echo(held));
			}, 250);
		}
		if (step.clamped) {
			// The wall is said, kindly, with the refusal tint. Not the bound's
			// error: the field holds the bound, a fine value, so „Das liegt in
			// der Zukunft" under it would contradict its check.
			const atMax = max !== undefined && step.iso === max;
			field?.refuseNow('', m.wall(atMax ? 'max' : 'min', step.iso, today));
		}
	}

	function onEscape(): boolean {
		if (!ghost || !reading) return false;
		dismissedFor = reading.raw;
		return true;
	}

	function onFocus() {
		focused = true;
		clearTimeout(echoTimer);
		echoOn = true;
	}

	/** The text as last typed while focused: what a settle on leave may have changed. */
	let typedRaw = '';
	/**
	 * The text a chip or the calendar put in. It is the field's own work, not
	 * typing: counting it as typed made the leave that follows the tap think the
	 * date was typed in full and drop its 2 s echo.
	 */
	let pickedRaw: string | null = null;
	function onLeave() {
		focused = false;
		leftText = field?.getRaw() ?? null;
		clearTimeout(echoTimer);
		// A date the field wrote (a word, an inferred year)
		// keeps its echo for 2 s after leave; one typed in full needs no repeat.
		if (field && field.getRaw() !== typedRaw) {
			echoTimer = setTimeout(() => (echoOn = false), 2000);
		} else {
			echoOn = false;
		}
	}

	// ── the quick picks ─────────────────────────────────────────────────────
	const picks = $derived(
		resolveQuicks(quick, { today, min, max, years, label: (k) => m.quickLabel(k) }).filter(
			(p) => !duplicatesWordChip(p.label)
		)
	);
	/** Nothing typed: the picks are an offer. */
	const blank = $derived((reading ? reading.raw : normalisedProp) === '');
	/**
	 * From 48rem on `auto` stands the picks in the frame. The server does not know the screen
	 * and draws them in the line; until the field is awake that row is marked (`quickPending`),
	 * and the stylesheet keeps no room for it where the frame is wide enough to take it.
	 */
	const WIDE = '(min-width: 48rem)';
	let wide = $state(typeof matchMedia === 'function' && matchMedia(WIDE).matches);
	$effect(() => {
		const mq = window.matchMedia?.(WIDE);
		if (!mq) return;
		const read = () => (wide = mq.matches);
		read();
		mq.addEventListener?.('change', read);
		return () => mq.removeEventListener?.('change', read);
	});
	const namedQuickAt = $derived(quickAtProp ?? aurora.dateQuickAt ?? DATE_QUICK_AT);
	const askedQuickAt = $derived(
		namedQuickAt !== 'auto' ? namedQuickAt : wide ? 'inside' : 'line'
	);
	let awake = $state(false);
	onMount(() => {
		awake = true;
	});
	const quickPending = $derived(namedQuickAt === 'auto' && !awake);
	/** `inside` and `label` need room (measured below); without it the picks stand in the line. */
	let quickFits = $state(true);
	const quickAt = $derived(
		(askedQuickAt === 'inside' || askedQuickAt === 'label') &&
			(!quickFits || (askedQuickAt === 'label' && !host?.aside))
			? 'line'
			: askedQuickAt
	);
	/** Read-only and nothing else to show: a refused or a disabled field keeps that look. */
	const locked = $derived(readonly && !disabled && !error && !invalid && ariaInvalid !== true);
	// The row changes its place while one of its picks has focus (a tablet
	// turned, a window made narrow): that pick is gone, and the calendar's
	// button beside the date takes the focus.
	$effect.pre(() => {
		void quickAt;
		const active = document.activeElement;
		const own = active?.closest('[data-quick-for]')?.getAttribute('data-quick-for');
		if (own === undefined || own !== untrack(() => fieldId)) return;
		void tick().then(() => !active?.isConnected && triggerEl?.focus());
	});
	const quickOn = $derived(picks.length > 0 && !readonly);
	/** The date the field wrote itself (stored, picked, set from outside); null once the person types. */
	// svelte-ignore state_referenced_locally
	let ownText = $state<string | null>(isoToDisplay(normalisedProp, order));
	/** The text the person left standing; null from its first change on. */
	let leftText = $state<string | null>(null);
	/** Nothing half typed in the frame: it is empty, or holds a stored or picked date, or a text that was left. */
	const nobodyTypes = $derived(
		blank || ownText !== null || (leftText !== null && reading?.raw === leftText)
	);
	/** Beside such a text the picks stay: another day is still one press away. */
	const quickInside = $derived(quickOn && quickAt === 'inside' && nobodyTypes);
	/** A day chosen from the calendar or a quick pick. */
	function takeDay(iso: string) {
		ownText = isoToDisplay(iso, order);
		setFromPicker(iso);
	}
	function takePick(iso: string) {
		const active = document.activeElement;
		takeDay(iso);
		// The date is whole: under a finger the keypad has nothing left to do.
		if (active === input) {
			if (coarse) input?.blur();
		}
		// Activated from the pick itself (a key, a screen reader on a phone), and the
		// row went elsewhere with it: the calendar's button beside the date takes the focus.
		else void tick().then(() => active && !active.isConnected && triggerEl?.focus());
	}
	$effect(() => {
		host?.aside?.(quickOn && quickAt === 'label' ? quickLabel : null);
		return () => host?.aside?.(null);
	});

	/** The picks' own width, kept while they stand elsewhere, so the two places never flicker. */
	let picksWidth = 0;
	function measureText(el: Element, text: string, pseudo?: string): number {
		measureCtx ??= document.createElement('canvas').getContext('2d');
		if (!measureCtx) return 0;
		const cs = getComputedStyle(el, pseudo);
		measureCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
		return measureCtx.measureText(text).width * 1.06;
	}
	/** Room between the picks and what stands beside them, px. */
	const QUICK_GAP = 12;
	/** The list `picksWidth` was measured for in the label's row. */
	let measuredPicks: typeof picks | null = null;
	$effect(() => {
		void metricsTick;
		// Cleared, or a day put in: the picks are drawn again, and the text beside them is another.
		void nobodyTypes;
		void ownText;
		const list = picks;
		const at = askedQuickAt;
		const shell = input?.closest<HTMLElement>('[data-slot="smart-shell"]');
		if (!input || !shell || !quickOn || (at !== 'inside' && at !== 'label')) return;
		const node = input;
		const labelEl = document.querySelector<HTMLElement>(`label[for="${CSS.escape(fieldId)}"]`);
		const box = at === 'inside' ? shell : labelEl?.parentElement;
		if (!box) return;
		const read = () => {
			// The chips are as wide under the frame as in it, so they are measured where
			// they stand; in the label's row they are words, and only that row will do.
			const own = `[data-slot="date-field-quick"][data-quick-for="${CSS.escape(fieldId)}"]`;
			const row =
				box.querySelector<HTMLElement>(own) ??
				(at === 'inside' ? document.querySelector<HTMLElement>(own) : null);
			const chips = row ? [...row.children].map((el) => el.getBoundingClientRect().width) : [];
			// One by one: under the frame a row may wrap. A row that is not laid out says nothing.
			if (row && chips.every(Boolean))
				picksWidth =
					chips.reduce((sum, w) => sum + w, 0) +
					(chips.length - 1) * (parseFloat(getComputedStyle(row).columnGap) || 0);
			// Not laid out yet (hidden, or no layout at all): unknown, not narrow.
			if (!picksWidth || !box.clientWidth) return;
			let taken: number;
			if (at === 'label') {
				taken = labelEl ? measureText(labelEl, (labelEl.textContent ?? '').trim()) : 0;
			} else {
				taken =
					parseFloat(getComputedStyle(shell).paddingInlineStart) +
					QUICK_GAP +
					// A half-typed text is not measured: the picks are away, and would only move the form.
					// The format counts beside a date too, though the input drops it then, and a
					// whole date before there is one: a pick must find the room it was offered in.
					Math.max(
						measureText(node, placeholder ?? datePlaceholder(m, order), '::placeholder'),
						measureText(node, '00.00.0000'),
						nobodyTypes ? measureText(node, node.value) : 0
					);
				// The keys that share the frame: the calendar's, and the letters' where it has one.
				const letters = shell.querySelector('[data-slot="date-field-letters"]');
				for (const key of [triggerEl, letters]) taken += key?.getBoundingClientRect().width ?? 0;
				// The mark of a check or an alert, shown or not: its room is there from the
				// start, so the check of a pick never sends the picks under the frame. A
				// badge stands on the calendar's glyph and needs none.
				if (shell.dataset.statusAt !== 'badge') {
					const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
					taken += (variant === 'hero' ? 1.375 : 1.125) * rem + 8;
				}
			}
			quickFits = box.clientWidth - taken - QUICK_GAP >= picksWidth;
		};
		let live = true;
		if (list !== measuredPicks && at === 'label') {
			// Another list (or language): its width is unknown until it stood in
			// the place that was asked for.
			measuredPicks = list;
			picksWidth = 0;
			quickFits = true;
			void tick().then(() => live && read());
		} else {
			if (at === 'inside') measuredPicks = null;
			read();
		}
		const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(read);
		ro?.observe(box);
		// The text's own box: it narrows when a status comes to stand beside it.
		if (at === 'inside' && node.parentElement) ro?.observe(node.parentElement);
		return () => {
			live = false;
			ro?.disconnect();
		};
	});

	// ── chips and calendar put a day into the FIELD, then focus it ──────────
	function setFromPicker(iso: string) {
		pickedRaw = isoToDisplay(iso, order);
		field?.replace(pickedRaw);
		if (coarse) {
			// Under a finger the keypad would come back up over the echo and the
			// check: the value goes in, focus stays where the person tapped.
			clearTimeout(echoTimer);
			echoOn = true;
			echoTimer = setTimeout(() => (echoOn = false), 2000);
		} else {
			field?.focus();
		}
	}

	/**
	 * The action's charge for `<Button chargeFor={id}>`: full for a date that
	 * can be sent (an unusual one too — it never blocks), three quarters while
	 * a contradicting weekday still holds its one soft stop, the honest count
	 * on the way, nothing for a wrong or empty one.
	 */
	function chargeOf(s: SmartFieldState<Parsed>): number {
		// Full only once the field itself has bloomed (its check, or the „?"
		// of an unusual value): the action completes once, with the field,
		// never at every intermediate reading (`15.03.`, `15.03.20`, `mo`).
		// A stored date the field says nothing about is done as it stands.
		const bloomed = s.status === 'check' || s.status === 'q' || !!s.stored;
		const counted = Number.isNaN(s.progress) ? 0 : Math.min(0.9, s.progress);
		if (s.verdict === 'valid') return bloomed ? 1 : counted;
		if (s.verdict === 'unusual') {
			const full = s.parsed?.choices ? 0.75 : 1;
			return bloomed ? full : Math.min(full, counted);
		}
		if (s.verdict === 'partial') return counted;
		return 0;
	}

	function handleState(s: SmartFieldState<Parsed>) {
		const parsed = s.parsed;
		reading = parsed;
		if (ownText !== null && parsed && parsed.raw !== ownText) ownText = null;
		if (parsed && parsed.raw !== leftText) leftText = s.focused ? null : parsed.raw;
		if (parsed && parsed.raw !== pickedRaw) {
			pickedRaw = null;
			if (s.focused) typedRaw = parsed.raw;
		}
		asked = s.asked !== null;
		marks?.typing(s.focused && !!parsed?.growing);
		onstate?.({ ...s, parsed: parsed?.iso ?? null });
	}

	/**
	 * The person's edit, from SmartField's input handlers: the only place
	 * `value` is written and `onchange` fires. A seed or a re-validation
	 * (`handleState`, run from an effect) never writes back.
	 */
	function handleEdit(_raw: string, v: Validation<Parsed>) {
		const iso =
			(v.verdict === 'valid' || v.verdict === 'unusual') && v.parsed?.iso ? v.parsed.iso : '';
		// Before the day is written: the other end is not measured against it yet.
		if (v.parsed?.growing) marks?.typing(true);
		if (iso === lastIso) return;
		const before = value;
		value = iso;
		// A controlled caller may refuse or change the write: what we read back
		// is the value, and only a change of it is reported.
		const after = value ?? '';
		lastIso = /^\d{4}-\d{2}-\d{2}$/.test(after) ? after : '';
		if (after !== before) onchange?.(after);
		// A refused or changed date goes back to the caller's day; a text that
		// names no date yet (typing, a rejected day) stays for the person to fix.
		if (after !== iso && iso !== '') {
			const shown = isoToDisplay(lastIso, order);
			queueMicrotask(() => {
				ownText = shown;
				field?.reseed(shown);
			});
		}
	}

	const initial = value;
	onMount(() => {
		const form = input?.form;
		// SmartField has put its text back by then; the day follows (a seed never reports one).
		const offReset = form
			? onFormReset(
					form,
					() => value,
					(before) => {
						if (value === before) value = initial;
					}
				)
			: () => {};
		return () => {
			offReset();
			clearTimeout(echoTimer);
			clearTimeout(stepSayTimer);
		};
	});

	// SmartField has no rest props: the few attributes a date caller may need
	// on the input itself are set here.
	$effect(() => {
		if (!input) return;
		if (ariaLabel) input.setAttribute('aria-label', ariaLabel);
		else input.removeAttribute('aria-label');
		input.setAttribute('data-component', 'date-field');
	});

	// The words hint is only true where words can be typed: not with phrases
	// off, and not on a phone keypad without letters.
	let coarse = $state(false);
	onMount(() => {
		coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
	});
	const wordsHint = $derived(phrases && !(keyboard === 'numeric' && coarse));
	// FieldGroup's describedBy already names its line: each id once, or a
	// screen reader reads the line twice.
	const described = $derived(
		[
			...new Set(
				[
					...(describedBy ?? ariaDescribedBy ?? '').split(/\s+/),
					host ? host.hintId : `${fieldId}-line`,
					wordsHint ? formatHintId : ''
				].filter(Boolean)
			)
		].join(' ')
	);
	const pickerLabel = $derived(marks?.calendarName ?? label ?? ariaLabel ?? m.pickerLabel);
	/**
	 * The trigger says which field it opens: three „Kalender öffnen" in one
	 * dialog (Geburtsdatum, Mitglied seit, Ausgetreten am) sounded alike.
	 * As its DESCRIPTION, not its name: the name stays the action, so the
	 * field's label never becomes a second match for that label (getByLabel,
	 * a voice command „Klick Bezahlt am").
	 */
	const triggerFor = $derived(marks?.calendarName ?? label ?? ariaLabel);
	const triggerForId = `${uid}-calendar-for`;
</script>

{#snippet calendarTrigger()}
	{#if keyboard === 'switch'}
		<button
			type="button"
			use:keepFocus
			{disabled}
			onclick={toggleLetters}
			aria-pressed={lettersOn}
			aria-label={m.lettersKey}
			data-slot="date-field-letters"
			class="hit-area ms-1 grid h-7 min-w-9 place-items-center rounded-inner px-1.5 text-meta font-semibold text-placeholder transition-colors hover:bg-(--_field-plate) hover:text-ink-900 focus-visible:focus-ring aria-pressed:bg-(--_field-plate) aria-pressed:text-ink-900 disabled:text-ink-300"
			>Abc</button
		>
	{/if}
	<DatePicker
		bind:triggerEl
		value={reading?.iso ?? normalisedProp}
		{min}
		{max}
		{minError}
		{maxError}
		{years}
		{openAt}
		{quick}
		quickPlace={askedQuickAt === 'calendar' ? 'head' : 'foot'}
		{disabled}
		label={pickerLabel}
		pickerId={uid}
		variant="bare"
		triggerLabel={m.openCalendar}
		triggerDescribedBy={triggerFor ? triggerForId : undefined}
		glyph={variant === 'hero' ? 'figure' : 'field'}
		at={leads ? 'start' : 'end'}
		messages={m}
		{today}
		class={cn(
			// hit-area: 44 px under a finger (C13), the glyph's box unchanged.
			'hit-area grid place-items-center rounded-inner',
			leads
				? // A 44 px box at HERO_PREFIX's margins, as the mask's trigger (the 44 px target is the box's own, so it takes no taps from the
					// value beside it). The glyph stands at its LEADING edge, 2 px in,
					// so its centre is the Betrag sign's, 12 px past the margin.
					// A half column takes the 24 px box back (the CSS below).
					'date-figure-trigger size-6 min-w-[min(2.75rem,44px)] items-center justify-items-start ps-0.5 ml-1.5 mr-0.5 sm:ml-3.5 sm:mr-2'
				: // 44 px at any text size: one that grows with the text takes the year from the date.
					// The focus ring stands 5 px in, clear of the field's edge and of a status beside it.
					'date-trigger h-full w-(--smart-glyph-zone) focus-visible:outline-offset-[-5px]!'
		)}
		onselect={takeDay}
	/>
	{#if triggerFor}<span id={triggerForId} hidden>{triggerFor}</span>{/if}
{/snippet}

{#snippet staticGlyph()}
	<!-- Refused or disabled, a read-only figure keeps the calendar glyph as a
	     static mark; otherwise the lock stands in its place (the status slot). -->
	<span
		class={cn(
			'grid place-items-center text-ink-500',
			leads ? 'ml-1.5 mr-0.5 size-6 sm:ml-3.5 sm:mr-2' : 'h-full w-(--smart-glyph-zone)'
		)}
		aria-hidden="true"
		data-slot="date-field-glyph"><CalendarIcon class="size-5" /></span
	>
{/snippet}

{#snippet quickRow(look: 'line' | 'inside' | 'label')}
	<DateQuickPicks
		{picks}
		value={normalisedProp}
		{look}
		{disabled}
		pending={look === 'line' && quickPending && (variant === 'hero' ? 'hero' : 'field')}
		forId={fieldId}
		label={m.quickGroup}
		testIdPrefix={quickTestIdPrefix}
		testIdKey={(key) => quickTestIdKeys?.[key] ?? key}
		onpick={takePick}
	/>
{/snippet}
<!-- In the DOM where they are on screen: Tab meets the picks in the order read. -->
{#snippet quickLine()}{@render quickRow('line')}{/snippet}
{#snippet quickLabel()}{@render quickRow('label')}{/snippet}
<!-- One snippet for the frame whether the picks are in it or not: another
     snippet there would build the calendar anew, and an open one would close. -->
{#snippet frameTrail()}{#if quickInside}{@render quickRow('inside')}{/if}{@render calendarTrigger()}{/snippet}
{#snippet frameLead()}{@render calendarTrigger()}{#if quickInside}{@render quickRow('inside')}{/if}{/snippet}

{#snippet lineChip()}
	{#if choices}
		<!-- One row that never wraps (the line keeps its 28 px): „Meintest du:
		     [a] [b]", scrolling sideways on the narrowest phone instead. -->
		<!-- Under a finger the row's box is at least 44 px tall, also with the lower chips of a close form (padding against a negative margin: the line keeps its 28 px), so the chips' hit area is not clipped by the scroller. -->
		<div use:scrollEdges class="date-choices flex items-baseline gap-1 overflow-x-auto text-body whitespace-nowrap text-ink-700 any-pointer-coarse:-mt-[3px] any-pointer-coarse:pt-[3px] any-pointer-coarse:-mb-[17px] any-pointer-coarse:pb-[17px]" data-slot="date-field-choices">
			<span class="flex-none">{m.choosePrompt}:</span>
			<SmartSuggestion
				kind="starters"
				for={fieldId}
				items={choices}
				onpick={(value) => takeText(value)}
			/>
		</div>
	{:else if leftWord}
		<SmartSuggestion
			kind="correction"
			for={fieldId}
			value={leftWord}
			onaccept={take(leftWord)}
			ondismiss={() => (wordDismissedFor = reading?.raw ?? null)}
		/>
	{:else if offerText}
		<SmartSuggestion
			kind="correction"
			for={fieldId}
			value={offerText}
			parts={offerParts}
			onaccept={take(offerText)}
			ondismiss={() => (offerDismissedFor = reading?.raw ?? null)}
		/>
	{/if}
{/snippet}

<div
	class="flex flex-col gap-[var(--space-label,0.375rem)]"
	data-slot="date-field"
	data-variant={variant}
	data-calendar-at={variant === 'hero' && !leads ? 'end' : undefined}
	data-pair={size === 'pair' && variant === 'compact' ? '' : undefined}
	data-testid={wrapperTestId}
	data-date-step={stepPlay ? stepDir : undefined}
	data-date-step-play={stepPlay % 2}
>
	<SmartField
		bind:this={field}
		bind:input
		id={fieldId}
		{name}
		{mask}
		{validate}
		value={seedValue}
		{required}
		{requiredMessage}
		{disabled}
		{readonly}
		{error}
		placeholder={placeholder ?? datePlaceholder(m, order)}
		{hint}
		{keepHint}
		label={label ?? ariaLabel}
		size={variant === 'hero' ? 'hero' : size === 'pair' ? 'pair' : 'default'}
		{width}
		fit={false}
		{inputmode}
		enterkeyhint="done"
		numeric
		describedBy={described}
		invalid={invalid || ariaInvalid === true}
		ghost={ghost ? ghost.text : fieldEcho}
		ghostKind={ghost?.kind === 'phrase' ? 'completion' : 'struct'}
		onghostaccept={takeGhost}
		onescape={onEscape}
		suggestion={choices || leftWord || offerText ? lineChip : undefined}
		suggestionAnnounce={choices
			? choicesSentence(choices)
			: leftWord || offerText
				? `${m.choosePrompt} ${leftWord ?? offerText}?`
				: undefined}
		messages={takenMessages}
		softStop={reading?.verdict === 'unusual' && !!choices}
		lead={!leads || locked ? undefined : readonly ? staticGlyph : frameLead}
		leadInteractive={leads && !readonly}
		trail={leads || locked ? undefined : !readonly ? frameTrail : variant === 'hero' ? staticGlyph : undefined}
		atRest={quickOn && quickAt === 'line' ? quickLine : undefined}
		onkeydown={onKeydown}
		onfocus={onFocus}
		onleave={onLeave}
		onstate={handleState}
		onValueChange={handleEdit}
		{chargeOf}
		{fieldCharge}
		{refusal}
		{problemLook}
		{statusAt}
		{seededCheck}
		{timing}
		data-testid={inputTestId}
		class={cn(size === 'row' && variant === 'compact' && '[--au-control-h-md:var(--au-control-h-row)]', size === 'strong' && variant === 'compact' && 'smart-strong', 'date-shell', className)}
	/>

	{#if wordsHint}<span id={formatHintId} class="sr-only">{m.formatHint}</span>{/if}

</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* The figure twin of a Betrag (DateField heroAnatomy="figure", as
		   DateFieldCore's hero): HERO_INPUT's bold, right-aligned, tabular figure
		   in ink-900 on the hero ground, the calendar glyph leading in ink-500. */
		[data-variant='hero'] :global(.date-shell) {
			container-type: inline-size;
			contain-intrinsic-inline-size: 9.5rem;
			--smart-gap: 0;
		}
		[data-variant='hero'] :global(.date-shell > :last-child) {
			margin-inline-end: 0.625rem;
		}
		@media (min-width: 40rem) {
			[data-variant='hero'] :global(.date-shell > :last-child) {
				margin-inline-end: 1rem;
			}
		}
		/* The alert ends where every field's does, 12 px inside the frame, so the marks of a form stand
		   on one line. Half a phone's column keeps 10 px, for the year. */
		[data-variant='hero'] :global(.date-shell > .smart-status[data-s='alert']:last-child) {
			margin-inline-end: 0.625rem;
		}
		@container (min-width: 12.01rem) {
			[data-variant='hero'] :global(.date-shell > .smart-status[data-s='alert']:last-child) {
				margin-inline-end: 0.75rem;
			}
		}
		/* Read-only the last part is the lock, which stands first: the figure
		   keeps the inset at its own end, and gives it up with the box. */
		[data-variant='hero'] :global(.date-shell:has(> .smart-status[data-s='lock']) .smart-slot) {
			margin-inline-end: calc(0.625rem * var(--field-box, 1));
		}
		@media (min-width: 40rem) {
			[data-variant='hero'] :global(.date-shell:has(> .smart-status[data-s='lock']) .smart-slot) {
				margin-inline-end: calc(1rem * var(--field-box, 1));
			}
		}
		/* `calendarAt="end"`: the figure with the trail of every other date field:
		   the value, 8 px, the status, the calendar's 44 px box flush with the
		   edge. The shell has no padding (see `utilities`), so the inset at the
		   start is the text's own; the lock stands where the calendar did. */
		[data-calendar-at='end'] :global(.date-shell) {
			--smart-gap: min(0.5rem, 8px);
			--smart-pad-x: 0px;
		}
		[data-variant='hero'][data-calendar-at='end'] :global(.date-shell > .smart-trail:last-child) {
			margin-inline-end: -1px;
		}
		[data-calendar-at='end'] :global(.smart-shell.date-shell[data-size='hero'] .smart-slot) {
			margin-inline: calc(min(0.625rem, 10px) * var(--field-box, 1)) 0;
		}
		[data-calendar-at='end'] :global(.smart-shell.date-shell[data-size='hero'] .smart-input) {
			text-align: end;
		}
		[data-calendar-at='end'] :global(.smart-shell.date-shell[data-size='hero'] .smart-overlay > :first-child) {
			margin-inline: auto 0;
		}
		/* An alert at the edge moves out to it; before the button it stays in its slot. */
		[data-calendar-at='end'] :global(.smart-shell.date-shell[data-size='hero'] > .smart-status[data-s='alert']) {
			translate: none;
		}
		[data-calendar-at='end'] :global(.smart-shell.date-shell[data-size='hero'] > .smart-status[data-s='lock']) {
			order: 0;
			margin-inline: calc(max(-0.5rem, -8px) * (1 - var(--au-readonly-lock, 1)))
				calc(min(0.75rem, 12px) * var(--field-box, 1));
		}
		/* The lock is narrower than the button it stands for: the figure stays where the calendar left it. */
		@container (min-width: 11.01rem) {
			[data-calendar-at='end'] :global(.smart-shell.date-shell[data-size='hero'] > .smart-status[data-s='lock']) {
				margin-inline-start: calc(
					6px * var(--au-readonly-lock, 1) * var(--field-box, 1) + max(-0.5rem, -8px) * (1 - var(--au-readonly-lock, 1))
				);
			}
		}
		/* In half a column the zone narrows as the paired date's does, so a whole
		   date keeps its year. On the trail: the shell is the container, and
		   cannot answer its own question. */
		@container (max-width: 11rem) {
			[data-calendar-at='end'] :global(.date-shell .smart-trail) {
				--smart-glyph-zone: min(2.25rem, 36px);
			}
		}
		@container (max-width: 9rem) {
			[data-calendar-at='end'] :global(.date-shell .smart-trail) {
				--smart-glyph-zone: min(2rem, 32px);
			}
		}
		/* The calendar zone is the mask's (DatePicker compact): a 44 px box, as
		   tall as the shell, flush with its trailing edge, the glyph centred 22 px
		   in; the text box ends a pixel past it, as the mask's pr-11 does. Only
		   where the trail keeps the edge (a status that sits at the edge). */
		:global(.date-shell) {
			--smart-glyph-zone: min(2.75rem, 44px);
		}
		/* `badge`: the calendar's glyph gives its place to the status while one
		   shows, and takes it back under a pointer, with the keyboard's focus and
		   while the calendar is open. A check confirms while the person is in the
		   field; at rest the calendar is worth more. */
		:global(.date-shell :is(.smart-trail, .smart-lead)) {
			--_glyph: 1;
		}
		:global(.date-shell :is(.smart-trail, .smart-lead):has(> .smart-status:not([data-s='none'], [data-s='check']))),
		:global(.date-shell:where(:has(input:focus)) :is(.smart-trail, .smart-lead):has(> .smart-status[data-s='check'])) {
			--_glyph: 0;
		}
		:global(
			.date-shell
				:is(.smart-trail, .smart-lead):has(
					> :is(.date-trigger, .date-figure-trigger):is(:focus-visible, [aria-expanded='true'])
				)
		) {
			--_glyph: 1;
		}
		/* A finger leaves `:hover` behind after a tap. */
		@media (hover: hover) {
			:global(
				.date-shell
					:is(.smart-trail, .smart-lead):has(> :is(.date-trigger, .date-figure-trigger):is(:hover, :focus-visible))
			) {
				--_glyph: 1;
			}
		}
		:global(.date-shell :is(.date-trigger, .date-figure-trigger, [data-slot='date-field-glyph']) svg),
		:global(.date-shell :is(.smart-trail, .smart-lead) > .smart-status) {
			opacity: var(--_glyph);
			transition: opacity var(--dur-fast) var(--ease-out);
		}
		:global(.date-shell :is(.smart-trail, .smart-lead) > .smart-status) {
			opacity: calc(1 - var(--_glyph));
		}
		/* A figure's calendar leads: 2 px into its box (the glyph is 20 px, a status 18). */
		[data-variant='hero'] :global(.date-shell .smart-lead) {
			--smart-glyph-start: 0.5625rem;
		}
		@media (min-width: 40rem) {
			[data-variant='hero'] :global(.date-shell .smart-lead) {
				--smart-glyph-start: 1.0625rem;
			}
			@container (max-width: 12rem) {
				[data-variant='hero'] :global(.date-shell .smart-lead) {
					--smart-glyph-start: 0.5625rem;
				}
			}
		}
		:global(.date-shell[data-status-at] .smart-trail) {
			align-self: stretch;
			margin-block: -1px;
			margin-inline-start: calc(1px - var(--smart-gap, 0.5rem));
			margin-inline-end: calc(-1px - var(--smart-pad-x, 0.75rem));
		}
		/* A long phrase left standing („am Montag nach Pfingsten") ends in an
		   ellipsis at rest instead of a cut glyph; focused, it scrolls. */
		:global(.date-shell .smart-input:not(:focus)) {
			text-overflow: ellipsis;
		}
		[data-variant='hero'] :global(.date-shell .smart-slot) {
			font-size: clamp(1.125rem, 8cqi, 1.5rem);
			font-weight: 700;
			line-height: 1;
			letter-spacing: -0.01em;
			color: var(--foreground);
		}
		/* Off, it is as quiet as the amount beside it (HERO_INPUT), not the brightest thing of a dark form. */
		[data-variant='hero'] :global(.date-shell[data-disabled] .smart-slot) {
			color: var(--ink-500);
		}
		/* The figure steps like the mask's (HERO_INPUT): 24 → 18 → 15 px, and
		   where a status would cost the date its room it takes the calendar
		   glyph's place, so „12.10.2026" never clips beside a Betrag in half a
		   390 phone. The shell is its own container, so
		   these steps reach its parts, never the shell itself. */
		@container (max-width: 10.5rem) {
			[data-variant='hero'] :global(.date-shell .smart-slot) {
				font-size: var(--text-lead);
			}
		}
		@container (max-width: 9.75rem) {
			[data-variant='hero'] :global(.date-shell .smart-slot) {
				font-size: var(--text-body);
			}
		}
		[data-variant='hero'] :global(.date-shell .smart-input) {
			text-align: right;
		}
		[data-variant='hero'] :global(.date-shell .smart-overlay > :first-child) {
			margin-left: auto;
		}
		/* „TT.MM.JJJJ" by the same clamp as the Betrag's figure twin, at every
		   width: a pair has one size, empty too. In the plain weight (HERO_MASK):
		   it names a format and is no value, and ten bold letters were the
		   loudest thing of an empty form. */
		[data-variant='hero'] :global(.date-shell .smart-input::placeholder) {
			font-weight: var(--au-date-mask-weight, 400);
			font-size: max(0.9375rem, clamp(0.9375rem, 8cqi, 1.5rem) * var(--au-date-mask-scale, 1));
			translate: 0 calc((1em - clamp(1.125rem, 8cqi, 1.5rem)) * 0.364);
		}
		@media (min-width: 40rem) {
			[data-variant='hero'] :global(.date-shell) {
				contain-intrinsic-inline-size: 11rem;
			}
			/* HERO_INPUT's sm step: the wider insets need one role less from 12rem;
			   in a half column the glyph and the edge take the phone's insets back
			   (the glyph's in `utilities` below) and the body step still follows
			   (at 1440 the sm insets clipped „12.10.2026" in a 152 px half). */
			@container (max-width: 12rem) {
				[data-variant='hero'] :global(.date-shell .smart-slot) {
					font-size: var(--text-lead);
				}
				[data-variant='hero'] :global(.date-shell > :last-child) {
					margin-inline-end: 0.625rem;
				}
			}
			@container (max-width: 9.75rem) {
				[data-variant='hero'] :global(.date-shell .smart-slot) {
					font-size: var(--text-body);
				}
			}
		}
		/* The paired date in half a phone column (DateFieldCore's PAIR_INPUT): the
		   insets and the calendar's zone narrow first, then the value steps
		   16 → 15 → 13 px, so „27.10.2026" never clips from a 137 px half. */
		[data-pair] {
			container-type: inline-size;
			contain-intrinsic-inline-size: 8.625rem;
		}
		@container (max-width: 11rem) {
			[data-pair] :global(.date-shell) {
				--smart-pad-x: 0.625rem;
				--smart-gap: 0.375rem;
				--smart-glyph-zone: min(2.25rem, 36px);
				/* Read-only the lock takes no more room than the calendar did. */
				--_lock-gap: 0px;
			}
		}
		@container (max-width: 9rem) {
			[data-pair] :global(.date-shell) {
				--smart-pad-x: 0.5rem;
				--smart-glyph-zone: min(2rem, 32px);
			}
		}
		@container (max-width: 8.75rem) {
			[data-pair] :global(.date-shell .smart-slot) {
				font-size: var(--text-lead);
			}
		}
		@container (max-width: 8.25rem) {
			[data-pair] :global(.date-shell .smart-slot) {
				font-size: var(--text-body);
			}
		}
		/* Under a finger the chips answer 44 px, over the label below too
		   (form-rhythm.css). The fade makes a layer of the row, so it is the row
		   that has to win there. It is 44 px tall, and its empty parts let a tap
		   through. */
		@media (any-pointer: coarse) {
			.date-choices {
				position: relative;
				z-index: 1;
				pointer-events: none;
			}
			.date-choices :global(button) {
				pointer-events: auto;
			}
		}
		/* A row that scrolls fades at the edge that has more. */
		.date-choices:global([data-more]) {
			mask-image: linear-gradient(to right, #000 calc(100% - 1.5rem), transparent);
		}
		.date-choices:global([data-scrolled]) {
			mask-image: linear-gradient(to right, transparent, #000 1.5rem);
		}
		.date-choices:global([data-more][data-scrolled]) {
			mask-image: linear-gradient(to right, transparent, #000 1.5rem, #000 calc(100% - 1.5rem), transparent);
		}
		/* The choices row stays one row: the chips' own group never wraps here. */
		.date-choices :global(.smart-sugg),
		.date-choices :global(.smart-sugg-row) {
			flex-wrap: nowrap;
		}
		/* A stepped day ticks in from the side it came from: 3 px, --dur-fast. Two
		   keyframe names per direction, alternated, so every press replays. */
		@media (prefers-reduced-motion: no-preference) {
			[data-date-step='up'][data-date-step-play='0'] :global(.smart-input) {
				animation: date-tick-up-a var(--dur-fast) var(--ease-out);
			}
			[data-date-step='up'][data-date-step-play='1'] :global(.smart-input) {
				animation: date-tick-up-b var(--dur-fast) var(--ease-out);
			}
			[data-date-step='down'][data-date-step-play='0'] :global(.smart-input) {
				animation: date-tick-down-a var(--dur-fast) var(--ease-out);
			}
			[data-date-step='down'][data-date-step-play='1'] :global(.smart-input) {
				animation: date-tick-down-b var(--dur-fast) var(--ease-out);
			}
		}
	}

	/* Compositions over the utilities of the parts this field hosts: the
	   shell's own px-(--smart-pad-x) and ground (FIELD_SHELL_CLASS) and the
	   calendar trigger's widths and margins. Each needs a selector
	   heavier than one class (packages/svelte/src/lib/styles/layers.ts). */
	@layer utilities {
		/* No padding: 8cqi counts the shell's content box, so an inset here
		   set the figure 1.3 px smaller than the mask's. The
		   trailing inset is the last part's margin, as HERO_INPUT's pr-2.5 /
		   sm:pr-4. */
		[data-variant='hero'] :global(.date-shell) {
			padding-inline: 0;
		}
		[data-variant='hero'] :global(.date-shell:not(:has(input:disabled))) {
			--field-bg: var(--au-field-hero-surface, var(--au-field-hero-ground, var(--au-field-ground)));
			background: var(--field-bg);
			background-clip: var(--au-field-ground-clip);
		}
		[data-variant='hero'] :global(.date-shell:not([data-tone]):has(input[readonly]:enabled)) {
			background: color-mix(
				in srgb,
				var(--au-field-hero-surface, var(--au-field-hero-ground, var(--au-field-ground))) calc(var(--au-readonly-box, 1) * 100%),
				transparent
			);
			background-clip: var(--au-field-ground-clip);
		}
		/* In a half column the calendar zone gives its 20 px back to the date
		   (the 24 px glyph box of HERO_PREFIX; the hit area stays 44 px), so
		   „12.10.2026" fits where the mask's figure clips. The glyph stays where
		   it was: it stands at the box's leading edge either way. */
		@container (max-width: 12rem) {
			[data-variant='hero'] :global(.date-shell .date-figure-trigger) {
				min-width: 0;
			}
		}
		/* HERO_INPUT's sm step in a half column: the glyph takes the phone's
		   insets back. */
		@media (min-width: 40rem) {
			@container (max-width: 12rem) {
				[data-variant='hero'] :global(.date-shell .smart-lead > button) {
					margin-inline: 0.375rem 0.125rem;
				}
			}
		}
	}

	@keyframes date-tick-up-a {
		from {
			transform: translateY(3px);
			opacity: 0.5;
		}
	}
	@keyframes date-tick-up-b {
		from {
			transform: translateY(3px);
			opacity: 0.5;
		}
	}
	@keyframes date-tick-down-a {
		from {
			transform: translateY(-3px);
			opacity: 0.5;
		}
	}
	@keyframes date-tick-down-b {
		from {
			transform: translateY(-3px);
			opacity: 0.5;
		}
	}
</style>
