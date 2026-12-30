<script lang="ts" module>
	import { DEV } from 'esm-env';
	/**
	 * „Neue PLZ – München übernehmen?“ asks the
	 * same question as the mismatch („Meintest du München? ×“). `false` (as
	 * built, recommended): leaving the Ort answers it, the line stays short.
	 * `true`: it carries the same „Nein, passt so“ ×.
	 */
	export const POSTCODE_OFFER_DISMISS = false;
	/**
	 * the „?" of the mismatch question. `one`
	 * (as built, recommended): the one-town sentence ends in „?" („Meintest du
	 * München?"), the several-towns chip row has none („Meintest du [A] [B]
	 * [C]"). `both`: the chip row ends in „?" too. `none`: neither does; the
	 * chips are the answer.
	 */
	export type PostcodeAskMark = 'one' | 'both' | 'none';
	export const POSTCODE_ASK_MARK: PostcodeAskMark = 'one';
</script>

<script lang="ts">
	/**
	 * The Ort half of PostcodeCity (internal; use PostcodeCity).
	 *
	 * A PLAIN, always-editable input (browser address autofill needs a real
	 * input to fill). It speaks through the line host it is given (the Ort's
	 * cell of the pair's line, see LineScope): the quiet source („aus der
	 * PLZ"), the town chips, an offer, a gentle mismatch question, or the
	 * required problem on submit.
	 *
	 * When the data knows several towns, the input becomes an ARIA 1.2
	 * combobox with its own small list („weitere …", ArrowDown). The kit
	 * Combobox is a button-triggered picker and would take the free typing away.
	 *
	 * Who owns the value is PostcodeCity's business (city-derivation.ts): this
	 * component reports the person's edits (`oncity`) and choices (`onpick`),
	 * and plays the arrival when `arrive` goes up.
	 */
	import { onMount } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import type { FullAutoFill } from 'svelte/elements';
	import { flash } from '../../../motion/flash.js';
	import { FIELD_CLASS } from '../field-class/index.js';
	import { getFieldLineHost, type FieldLineContent } from '../field-group/field-line.js';
	import SmartSuggestion from '../smart-field/SmartSuggestion.svelte';
	import { keepFocus } from '../smart-field/keep-focus.js';
	import { readonlyPointer } from '../smart-field/readonly-focus.js';
	import { smartSubmitGuard } from '../smart-field/submit-guard.js';
	import { PAUSE_MS } from '../smart-field/timing.js';
	import {
		PROBLEM_LOOK,
		problemTone,
		type ProblemLook
	} from '../smart-field/problem-look.js';
	import type { SmartFieldMessages } from '../smart-field/messages.js';
	import { cn } from '../../../utils.js';
	import type { CityLine } from './city-derivation.js';
	import type { PostcodeMessages } from './messages.js';
	import { fitChips, type ChipFit } from './chip-fit.js';
	import { townStartsWith, sameTown } from './postcode.js';
	import { sentenceParts } from './sentence-parts.js';

	let {
		id,
		name,
		value,
		code,
		line,
		options,
		required = false,
		disabled = false,
		readonly = false,
		autocomplete,
		placeholder,
		describedBy,
		invalid = false,
		error,
		label,
		enterkeyhint = 'next',
		arrive = 0,
		m,
		sm,
		oncity,
		onpick,
		oncityfocus,
		pairFocused = false,
		onundo,
		onredo,
		ondismiss,
		say,
		problemLook = PROBLEM_LOOK,
		offerDismiss = POSTCODE_OFFER_DISMISS,
		askMark = POSTCODE_ASK_MARK,
		input = $bindable(),
		testId
	}: {
		/** The Ort input's `data-testid`. */
		testId?: string;
		id: string;
		name?: string;
		value: string;
		/** The PLZ as typed (names the list). */
		code: string;
		line: CityLine;
		/** Towns for the list (several known); empty = a plain textbox. */
		options: string[];
		required?: boolean;
		disabled?: boolean;
		readonly?: boolean;
		autocomplete: FullAutoFill;
		/** An example town while the Ort is empty. */
		placeholder?: string;
		describedBy?: string;
		invalid?: boolean;
		/** Server / form error: shown at once, gone on the next edit. */
		error?: string;
		label: string;
		enterkeyhint?: 'next' | 'done' | 'go' | 'send' | 'enter' | 'previous' | 'search';
		/** A counter: every increase plays the arrival (flash + the town sliding in from the PLZ). */
		arrive?: number;
		m: PostcodeMessages;
		sm: SmartFieldMessages;
		/** The PERSON changed the Ort (typing, autofill). */
		oncity: (value: string) => void;
		onpick: (town: string) => void;
		/** The Ort gained or lost focus (nothing is written into a focused Ort). */
		oncityfocus?: (focused: boolean) => void;
		/** The PLZ beside it has focus: the pair is in use, so what the Ort offers is brought into view. */
		pairFocused?: boolean;
		/** Cmd/Ctrl+Z: take back the last town WE wrote; true when there was one. */
		onundo?: () => boolean;
		/** Cmd/Ctrl+Shift+Z or Ctrl+Y: put back a town that was just undone. */
		onredo?: () => boolean;
		/** „Nein, passt so“: the person dismissed the offer under this Ort. */
		ondismiss?: () => void;
		/** Polite, throttled channel (the PLZ field's). */
		say: (text: string) => void;
		/** How a shown problem looks; the PLZ field's. */
		problemLook?: ProblemLook;
		/** The offer carries a „Nein, passt so“ × too. */
		offerDismiss?: boolean;
		/** The mismatch question's „?". */
		askMark?: PostcodeAskMark;
		input?: HTMLInputElement;
	} = $props();

	const MORE = '\u0000more';
	const listId = $derived(`${id}-towns`);
	const optionId = (i: number) => `${id}-town-${i}`;

	let focused = $state(false);
	let listOpen = $state(false);
	let listDismissed = $state(false);
	let active = $state(-1);
	let problemShown = $state(false);
	let restReady = $state(true);
	let restTimer: ReturnType<typeof setTimeout> | undefined;
	let errorCleared = $state<string | undefined>(undefined);
	const errorShown = $derived(!!error && error !== errorCleared);
	// A missing Ort is shown on leave or submit, so it is invalid for assistive
	// tech, and red in every look but `amber`.
	const missingShown = $derived(problemShown && !value.trim());
	const townTone = $derived<'critical' | 'warn' | undefined>(
		errorShown ? 'critical' : missingShown ? problemTone(problemLook, true) : undefined
	);

	const combobox = $derived(options.length > 0 && !disabled && !readonly);
	const autoList = $derived(line?.kind === 'list' && !listDismissed);
	const open = $derived(combobox && (listOpen || autoList));
	const listed = $derived.by(() => {
		const typed = value.trim();
		if (!typed || options.some((t) => sameTown(typed, t))) return options;
		const narrowed = options.filter((t) => townStartsWith(t, typed));
		return narrowed.length ? narrowed : options;
	});

	// A mismatch is an `unusual` verdict: it waits for a pause or for leave,
	// never scolds mid-word.
	// „Nein, passt so" ends the offer for this Ort under this code; any edit of
	// the Ort or the PLZ brings it back (the key changes).
	let dismissedKey = $state('');
	const mismatchKey = $derived(
		line?.kind === 'mismatch'
			? `${line.code}:${value}`
			: line?.kind === 'offer' && offerDismiss
				? `offer:${code}:${line.town}:${value}`
				: ''
	);
	// Read-only: the Ort says nothing about the PLZ (no source, offer, chips or
	// question), as a read-only smart field runs no engine (readonly-edge note).
	const lineShown = $derived<CityLine>(
		readonly ||
			(line?.kind === 'mismatch' && ((focused && !restReady) || dismissedKey === mismatchKey)) ||
			(line?.kind === 'offer' && offerDismiss && dismissedKey === mismatchKey)
			? null
			: line
	);

	function handleInput(e: Event) {
		const next = (e.currentTarget as HTMLInputElement).value;
		problemShown = false;
		errorCleared = error;
		listDismissed = false;
		active = -1;
		restReady = false;
		clearTimeout(restTimer);
		restTimer = setTimeout(() => (restReady = true), PAUSE_MS);
		oncity(next);
	}

	function choose(town: string) {
		listOpen = false;
		listDismissed = true;
		active = -1;
		problemShown = false;
		onpick(town);
	}

	// „weitere …" on a phone: the list should not open under a keyboard that
	// covers it. The keyboard stays down (inputmode none) until the person
	// taps into the Ort to type.
	let keyboardOff = $state(false);
	function openList() {
		if (!combobox) return;
		listOpen = true;
		listDismissed = false;
		keyboardOff =
			typeof matchMedia !== 'undefined' && matchMedia('(any-pointer: coarse)').matches;
		input?.focus();
	}
	function handlePointerDown() {
		if (!keyboardOff || !input) return;
		keyboardOff = false;
		// The tap refocuses it with the keyboard the field really wants.
		input.blur();
	}

	function handleKeydown(e: KeyboardEvent) {
		const mod = (e.metaKey || e.ctrlKey) && !e.altKey;
		if (mod && !e.shiftKey && e.key.toLowerCase() === 'z') {
			if (onundo?.()) e.preventDefault();
			return;
		}
		if (mod && ((e.shiftKey && e.key.toLowerCase() === 'z') || (e.ctrlKey && e.key.toLowerCase() === 'y'))) {
			if (onredo?.()) e.preventDefault();
			return;
		}
		if (!combobox) return;
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			if (!open) {
				listOpen = true;
				listDismissed = false;
				active = e.key === 'ArrowDown' ? 0 : listed.length - 1;
				return;
			}
			const n = listed.length;
			if (!n) return;
			active = e.key === 'ArrowDown' ? (active + 1) % n : (active - 1 + n) % n;
		} else if (e.key === 'Enter' && open && active >= 0) {
			const town = listed[active];
			if (town) {
				e.preventDefault();
				choose(town);
			}
		} else if (e.key === 'Escape' && open) {
			e.preventDefault();
			e.stopPropagation();
			listOpen = false;
			listDismissed = true;
			active = -1;
		}
	}

	function handleFocus() {
		// Read-only: the native field's focus (read, copy), nothing of ours.
		if (readonly) return;
		focused = true;
		host?.hold(true);
		oncityfocus?.(true);
		// On a phone: when the one chip row cannot show every town, the
		// natural next move (into the empty Ort) shows them all.
		if (
			combobox &&
			!value.trim() &&
			chipSpec?.kind === 'pick' &&
			fit.count < chipSpec.towns.length + chipSpec.hidden
		) {
			listOpen = true;
			listDismissed = false;
		}
	}

	function handleBlur() {
		if (readonly && !focused) return;
		focused = false;
		restReady = true;
		clearTimeout(restTimer);
		listOpen = false;
		active = -1;
		keyboardOff = false;
		host?.hold(false);
		oncityfocus?.(false);
	}

	$effect(() => {
		if (active < 0 || !open) return;
		document.getElementById(optionId(active))?.scrollIntoView?.({ block: 'nearest' });
	});

	// What the Ort offers arrives BELOW it: on a phone the chip row and the
	// list landed under a dialog's sticky footer, and the person saw an empty
	// focused Ort and nothing to pick (390x844). While either half of the
	// pair is focused (a PLZ with several towns answers while the person is
	// still in the PLZ, r2), the offers are brought into view as they appear
	// (the least scroll that shows them; the scroll region's own bounds, so
	// never under its footer). The list itself opens only in a focused Ort.
	let listEl = $state<HTMLUListElement>();
	$effect(() => {
		if (!focused && !pairFocused) return;
		const listShown = open;
		const offered = !!chipSpec;
		if (!listShown && !offered) return;
		const frame = requestAnimationFrame(() => {
			const target = listShown
				? listEl
				: document.querySelector<HTMLElement>(
						`[data-smart-line][data-smart-for="${CSS.escape(id)}"]`
					);
			target?.scrollIntoView?.({ block: 'nearest' });
		});
		return () => cancelAnimationFrame(frame);
	});

	// ── the line (the Ort FieldGroup's, claimed like a smart field does) ────
	const host = getFieldLineHost();
	const release = host?.claim();
	$effect(() => () => release?.());
	// At init too: the server draws the line at the height it will have.
	const reserveLine = () => host?.reserve(!disabled && !readonly);
	reserveLine();
	$effect(reserveLine);

	const lineContent = $derived.by<FieldLineContent | null>(() => {
		if (errorShown && error)
			return { key: `error:${error}`, tone: 'critical', fieldMark: true, text: error, grow: true };
		if (missingShown)
			return {
				key: 'problem:required',
				tone: townTone ?? 'warn',
				// FIELD_CLASS draws the alert inside a red (aria-invalid) Ort.
				fieldMark: townTone === 'critical',
				text: sm.required,
				grow: true
			};
		const l = lineShown;
		if (!l) return null;
		// A chip line's description is the plain sentence (the line reads it
		// instead of the buttons' names where it supports `describe`).
		const describe = (text: string) => ({ describe: text });
		switch (l.kind) {
			case 'source':
				return { key: 'source', tone: 'idle', text: m.citySource };
			case 'pick':
				return {
					key: `pick:${l.towns.join('|')}:${l.more.length}`,
					tone: 'idle',
					snippet: chipLine,
					...describe(m.cityPickSay([...l.towns, ...l.more]))
				};
			case 'mismatch':
				return {
					key: `mismatch:${l.code}:${l.towns.join('|')}`,
					tone: 'idle',
					snippet: l.towns.length === 1 ? sentenceLine : chipLine,
					...describe(m.cityMismatch(l.code, l.towns))
				};
			case 'list':
				return { key: 'list', tone: 'idle', text: m.cityPick };
			default:
				return {
					key: `${l.kind}:${sentenceOf(l)}`,
					tone: 'idle',
					snippet: sentenceLine,
					...describe(sentenceOf(l))
				};
		}
	});
	$effect(() => {
		host?.set(lineContent);
	});

	function sentenceOf(l: CityLine, compact = false): string {
		if (l?.kind === 'suggest') return compact ? m.citySuggestShort(l.town) : m.citySuggest(l.town);
		if (l?.kind === 'offer') return compact ? m.cityOfferShort(l.town) : m.cityOffer(l.town);
		if (l?.kind === 'mismatch' && l.towns.length === 1 && l.towns[0] !== undefined)
			return compact ? m.cityMismatchAskShort(l.towns[0]) : m.cityMismatchAsk(l.towns[0]);
		return '';
	}
	function namesOf(l: CityLine): string[] {
		if (l?.kind === 'mismatch' && l.towns.length === 1 && l.towns[0] !== undefined) return [l.towns[0]];
		return l?.kind === 'suggest' || l?.kind === 'offer' ? [l.town] : [];
	}

	// What appears in the line is said once, politely. Chips that only narrow
	// while the person types in the Ort are not news; what arrives while the
	// Ort is still empty is.
	let lastSaid = '';
	$effect(() => {
		const c = lineContent;
		const l = lineShown;
		if (!c || !l || c.key === lastSaid) return;
		lastSaid = c.key;
		if (focused && value.trim() && l.kind !== 'mismatch') return;
		if (l.kind === 'pick') say(m.cityPickSay([...l.towns, ...l.more]));
		else if (l.kind === 'list') say(m.cityPick);
		else if (l.kind === 'mismatch') say(m.cityMismatch(l.code, l.towns));
		else if (l.kind !== 'source') say(sentenceOf(l));
	});

	// ── the chip line: whole chips, a lead-in that never goes ─────────────
	// Towns flow after the lead-in like words, in ONE row: the chips arrive
	// while the person is still typing, and typing never moves the page (the
	// zero-shift ruling). What does not fit whole goes behind „weitere …", or
	// „4 Orte zeigen" when no town fits beside the lead-in (chip-fit.ts
	// decides, as a pure table); the Ort's list then holds every town.
	type ChipSpec = {
		kind: 'pick' | 'mismatch';
		towns: string[];
		hidden: number;
		prompts: [string, string];
		group: string;
		maxRows: number;
	};
	const chipSpec = $derived.by<ChipSpec | null>(() => {
		const l = lineShown;
		if (l?.kind === 'pick')
			return {
				kind: 'pick',
				towns: l.towns,
				hidden: l.more.length,
				prompts: [m.cityPick, m.cityPickShort],
				group: m.cityPick,
				maxRows: 1
			};
		if (l?.kind === 'mismatch' && l.towns.length > 1)
			return {
				kind: 'mismatch',
				towns: l.towns,
				hidden: 0,
				prompts: [m.cityMismatchLead(l.code, l.towns.length), m.cityMismatchShort],
				group: m.cityMismatch(l.code, l.towns),
				maxRows: 1
			};
		return null;
	});

	let rowEl = $state<HTMLElement>();
	let promptEl = $state<HTMLElement>();
	// Keyed by content: the line object is new on every derivation step.
	const specKey = $derived(
		chipSpec
			? [chipSpec.kind, chipSpec.hidden, ...chipSpec.prompts, ...chipSpec.towns].join('|')
			: ''
	);
	let measured = $state<{ key: string; fit: ChipFit } | null>(null);
	const fit = $derived<ChipFit>(
		measured && measured.key === specKey
			? measured.fit
			: {
					count: chipSpec?.towns.length ?? 0,
					prompt: 0,
					rows: 1,
					more: (chipSpec?.hidden ?? 0) > 0
				}
	);
	const chipItems = $derived.by(() => {
		if (!chipSpec) return [];
		const items: { value: string; label?: string; name?: string; popup?: 'listbox'; expanded?: boolean }[] =
			chipSpec.towns
			.slice(0, fit.count)
			.map((t) => ({ value: t }));
		// A more chip only with a list behind it (several towns): never a dead button.
		if (fit.more && options.length > 1)
			items.push({
				value: MORE,
				label: fit.count ? m.cityMore : m.cityShowAll(chipSpec.towns.length + chipSpec.hidden),
				// What it opens, and that it opens a list (not just a bare "weitere").
				// The name starts with the visible word (WCAG 2.5.3 Label in Name),
				// so „klick weitere" works for voice control.
				name: fit.count
					? m.cityMoreName(chipSpec.towns.length + chipSpec.hidden - fit.count)
					: m.cityShowAll(chipSpec.towns.length + chipSpec.hidden),
				popup: 'listbox',
				expanded: listOpen
			});
		else if (fit.more && DEV)
			console.error(
				`[PostcodeCity ${id}] a "more…" chip without a list behind it was suppressed (${chipSpec.towns.join(', ')}).`
			);
		return items;
	});

	// ── a suggestion or offer sentence stays one row, in the shortest honest
	// form that fits: „Neue PLZ – Frankfurt am Main übernehmen?", else
	// „Neue PLZ – Frankfurt am Main?", else that with the town chip truncated
	// to the room left („Neue PLZ – [Neukirchen beim Heil…]?"; its full name
	// stays the chip's name and the line's description).
	let sentenceEl = $state<HTMLElement>();
	let sentenceFit = $state<{ key: string; compact: boolean; chipMax: number | null }>({
		key: '',
		compact: false,
		chipMax: null
	});
	const sentenceKey = $derived(sentenceOf(lineShown));
	// Until a new sentence is measured it shows its short form, which keeps to
	// one row: the long form arrives only once it is known to fit, so the line
	// never paints two rows for a frame and moves the page (zero shift).
	const compact = $derived(
		!!sentenceKey && (sentenceFit.key !== sentenceKey || sentenceFit.compact)
	);
	const sentenceChipMax = $derived(sentenceFit.key === sentenceKey ? sentenceFit.chipMax : null);
	function measureSentence() {
		const el = sentenceEl;
		const key = sentenceKey;
		const chip = el?.querySelector('.smart-chip');
		if (!el || !chip || !key) return;
		// Without layout (no width to measure) there is no row to overflow:
		// the full sentence stands.
		if (!el.clientWidth) {
			sentenceFit = { key, compact: false, chipMax: null };
			return;
		}
		const cs = getComputedStyle(chip);
		const chrome = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
		// The „nein" × beside a mismatch offer (a 26 px circle and its gap).
		const dismissW = el.querySelector('.pc-dismiss') ? 26 + 6 + 12 : 0;
		const avail = el.clientWidth - 1 - dismissW;
		const widthOf = (sentence: string) => {
			let text = 0;
			let chips = 0;
			for (const part of sentenceParts(sentence, namesOf(lineShown)))
				// The chip's own gaps (6 px before, 2 or 6 px after, .pc-chip-in).
				if ('name' in part) chips += textWidth(chip, part.name) + chrome + 12;
				else text += textWidth(el, part.text);
			return { text, chips };
		};
		const full = widthOf(key);
		// Enlarged text in a narrow column stacks the line under both halves
		// with room for two rows: the question keeps its lead („Meintest du"),
		// it may wrap instead.
		const stacked = !!el.closest('[data-narrow]');
		if (stacked || full.text + full.chips <= avail) {
			sentenceFit = { key, compact: false, chipMax: null };
			return;
		}
		const short = widthOf(sentenceOf(lineShown, true));
		sentenceFit = {
			key,
			compact: true,
			chipMax: short.text + short.chips <= avail ? null : Math.max(48, Math.floor(avail - short.text))
		};
	}
	$effect(() => {
		void sentenceKey;
		const el = sentenceEl;
		if (!el || typeof ResizeObserver === 'undefined') return;
		measureSentence();
		const ro = new ResizeObserver(() => measureSentence());
		ro.observe(el);
		document.fonts?.ready.then(() => measureSentence());
		return () => ro.disconnect();
	});

	let measureCtx: CanvasRenderingContext2D | null | undefined;
	function textWidth(el: Element, text: string): number {
		measureCtx ??=
			typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
		if (!measureCtx) return 0;
		const cs = getComputedStyle(el);
		measureCtx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
		return measureCtx.measureText(text).width;
	}

	function measureChips() {
		const spec = chipSpec;
		const row = rowEl;
		const chip = row?.querySelector('.smart-chip');
		// No layout yet (or none at all, as in a DOM without one): keep every chip.
		if (!spec || !row || !chip || !promptEl || !row.clientWidth) return;
		const cs = getComputedStyle(chip);
		const gap = parseFloat(cs.marginInlineEnd) || 0;
		const chrome = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
		// Exact widths, summed and compared once (rounding each chip up tipped
		// four towns that fit by 4 px into „weitere …").
		const chipW = (t: string) => textWidth(chip, t) + chrome;
		// „weitere …" beside towns, „4 Orte zeigen" alone: each measured as itself.
		const moreW = chipW(m.cityMore);
		const moreAlone = chipW(m.cityShowAll(spec.towns.length + spec.hidden));
		measured = {
			key: specKey,
			fit: fitChips({
				// Every chip carries its gap as a trailing margin (inline flow
				// counts the last one too), so a row holds one gap less.
				// A mismatch row ends in its „Nein, passt so" × (26 px and a gap).
				avail: row.clientWidth - gap - 1 - (spec.kind === 'mismatch' ? 26 + gap : 0),
				gap,
				prompts: spec.prompts.map((p) => textWidth(promptEl!, p)),
				chips: spec.towns.map(chipW),
				more: moreW,
				moreAlone,
				hidden: spec.hidden,
				maxRows: spec.maxRows
			})
		};
	}

	$effect(() => {
		void specKey;
		const row = rowEl;
		if (!row || typeof ResizeObserver === 'undefined') return;
		measureChips();
		const ro = new ResizeObserver(() => measureChips());
		ro.observe(row);
		document.fonts?.ready.then(() => measureChips());
		return () => ro.disconnect();
	});

	// ── the arrival: flash the shell, settle the town in from inside the box
	// (a slide in from the PLZ side cut the first glyph at the content edge) ──
	let lastArrive = 0;
	$effect(() => {
		const n = arrive;
		if (n <= lastArrive || !input) return;
		lastArrive = n;
		if (typeof input.animate !== 'function') return;
		const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		// On the motion ladder: the town settles in --dur-slow, a colour step
		// in --dur-fast under reduced motion, both on --ease-out.
		const css = getComputedStyle(input);
		const ms = (token: string, fallback: number) =>
			parseFloat(css.getPropertyValue(token)) || fallback;
		input.animate(
			reduced
				? [{ color: 'transparent' }, { color: 'var(--ink-900)' }]
				: [
						{ color: 'transparent', textIndent: '0.375em' },
						{ color: 'var(--ink-900)', textIndent: '0' }
					],
			{
				duration: reduced ? ms('--dur-fast', 150) : ms('--dur-slow', 320),
				easing: css.getPropertyValue('--ease-out').trim() || 'ease-out'
			}
		);
	});

	// ── forms: a required Ort blocks like any smart field ─────────────────
	onMount(() => {
		const el = input;
		const form = el?.form;
		if (!el || !form) return;
		const off = smartSubmitGuard(form).register({
			input: el,
			label: () => label,
			settle: () => {},
			blocking: () => !readonly && required && !el.value.trim(),
			complete: () => !!el.value.trim(),
			showProblem: () => (problemShown = true),
			problemText: () => sm.required,
			focus: () => el.focus(),
			speak: (t) => say(t)
		});
		return () => {
			off();
			clearTimeout(restTimer);
		};
	});

	$effect(() => {
		input?.setCustomValidity(required && !value.trim() ? sm.required : '');
	});

	const sentenceList = $derived(sentenceParts(sentenceOf(lineShown, compact), namesOf(lineShown)));
	/** The text that follows part `i` of a sentence (its first character decides the chip's gap). */
	function sentenceNext(all: ReturnType<typeof sentenceParts>, i: number): string {
		const n = all[i + 1];
		return n && !('name' in n) ? n.text.trimStart() : '';
	}
	/**
	 * Where the sentence's nowrap tail starts: the last chip, with the words
	 * after it („?") and the ×, never part across rows under enlarged text
	 * (150-200 %).
	 */
	const tailAt = $derived.by(() => {
		const n = sentenceList.length;
		const last = sentenceList[n - 1];
		if (!last) return 0;
		if ('name' in last) return n - 1;
		const words = last.text.trim();
		// „?" after the chip: the chip, the „?" and the × are one tail.
		if (/^[?!.,:;]*$/.test(words) && n > 1) return n - 2;
		// One word after the chip („übernehmen?"): that word and the ×.
		return /\s/.test(words) ? n : n - 1;
	});

	$effect(() => {
		const on = open && combobox;
		const line =
			typeof document === 'undefined'
				? null
				: document.querySelector<HTMLElement>(`[data-smart-line][data-smart-for="${CSS.escape(id)}"]`);
		line?.toggleAttribute('data-pc-list-open', on);
		return () => line?.removeAttribute('data-pc-list-open');
	});

	/** A real space in a zero-size span (Svelte drops whitespace-only text between tags). */
	const SPACE = ' ';

	/**
	 * „Nein, passt so": the town stays. The × that was pressed goes with its
	 * line, so focus returns to the Ort (as a chip pick does), never to the
	 * page (WCAG 2.4.3); a screen reader hears what stays.
	 */
	function keepTown() {
		dismissedKey = mismatchKey;
		ondismiss?.();
		input?.focus({ preventScroll: true });
		if (value.trim()) say(m.cityKept(value.trim()));
	}
</script>

{#snippet chipLine()}
	{#if chipSpec}
		<!-- Rendered as data-slot="postcode-city-pick" (a choice) or data-slot="postcode-city-mismatch" (a conflict). -->
		<div
			class="pc-line pc-chips"
			data-kind={chipSpec.kind}
			data-slot={chipSpec.kind === 'pick' ? 'postcode-city-pick' : 'postcode-city-mismatch'}
			data-rows={fit.rows}
			style:--pc-chip-max={fit.truncate !== undefined ? `${Math.floor(fit.truncate)}px` : undefined}
			bind:this={rowEl}
		>
			<!-- The lead stays even when no town chip fits beside it (200 % text
			     at 320): „Meintest du [4 Orte zeigen]“ still says what it asks. --><span class="pc-prompt" aria-hidden="true" bind:this={promptEl}>{chipSpec.prompts[fit.prompt]}</span
			><!-- A break opportunity: under enlarged text a chip that cannot stand
			     beside the lead-in moves to the next row instead of overflowing. --><wbr
			/><!-- The last chip and the × never part: the tail is nowrap, the
			     chips inside it still wrap between themselves. data-lone: one chip
			     only (set here, not found with :has(): a :has() ancestor of a
			     universal child selector made every DOM insert restyle the whole
			     page). --><span class="pc-tail" data-lone={chipItems.length === 1 ? '' : undefined}><SmartSuggestion
				kind="starters"
				for={id}
				items={chipItems}
				messages={{ starters: chipSpec.group }}
				onpick={(v) => (v === MORE ? openList() : choose(v))}
			/>{#if chipSpec.kind === 'mismatch' && askMark === 'both'}<span class="pc-q" aria-hidden="true">?</span>{/if}{#if chipSpec.kind === 'mismatch'}<button
					type="button"
					class="pc-dismiss hit-area"
					data-label={m.cityMismatchDismiss}
				aria-label={m.cityMismatchDismiss}
					title={m.cityMismatchDismiss}
					use:keepFocus
					onclick={keepTown}><X aria-hidden="true" /></button
				>{/if}</span>
		</div>
	{/if}
{/snippet}

{#snippet sentencePart(part: ReturnType<typeof sentenceParts>[number], i: number)}
	{@const l = lineShown}
	{#if 'name' in part}<span
			class="pc-chip-in"
			data-punct={/^[?!.,:;]/.test(sentenceNext(sentenceList, i)) || undefined}><SmartSuggestion
			kind="completion"
			for={id}
			value={part.name}
			messages={{ acceptCompletion: (v) => v }}
			onaccept={() => choose(part.name)}
		/></span>{:else}<span
			class="pc-words"
			data-before-chip={(sentenceList[i + 1] && 'name' in sentenceList[i + 1]!) || undefined}
			>{#if /^\s/.test(part.text)}<span class="pc-sp">{SPACE}</span>{/if}{askMark === 'none' && l?.kind === 'mismatch' ? part.text.trim().replace(/\?$/, '') : part.text.trim()}{#if /\s$/.test(part.text)}<span
					class="pc-sp">{SPACE}</span
				>{/if}</span
		>{/if}
{/snippet}

{#snippet sentenceLine()}
	{@const l = lineShown}
	<!-- The chip is named by its town only: the sentence around it carries
	     the verb, so the description never reads „übernehmen übernehmen?". -->
	<p
		class="pc-line pc-sentence"
		data-kind={l?.kind}
		data-compact={compact || undefined}
		data-slot="postcode-city-sentence"
		style:--pc-chip-max={sentenceChipMax !== null ? `${sentenceChipMax}px` : undefined}
		bind:this={sentenceEl}
	>
		{#each sentenceList.slice(0, tailAt) as part, i (i)}{@render sentencePart(part, i)}{/each}<span
			class="pc-tail"
			>{#each sentenceList.slice(tailAt) as part, j (j)}{@render sentencePart(part, tailAt + j)}{/each}{#if l?.kind === 'mismatch' || (l?.kind === 'offer' && offerDismiss)}<button
					type="button"
					class="pc-dismiss hit-area"
					data-label={m.cityMismatchDismiss}
					aria-label={m.cityMismatchDismiss}
					title={m.cityMismatchDismiss}
					use:keepFocus
					onclick={keepTown}><X aria-hidden="true" /></button
				>{/if}</span
		>
	</p>
{/snippet}

<div class="pc-town" data-slot="postcode-city-town">
	<div class="pc-town-shell" use:flash={{ play: arrive }}>
		<input
			bind:this={input}
			{id}
			{name}
			type="text"
			class={cn(FIELD_CLASS, 'pc-town-input')}
			{value}
			{autocomplete}
			{placeholder}
			autocapitalize="words"
			spellcheck={false}
			{enterkeyhint}
			inputmode={keyboardOff ? 'none' : 'text'}
			{required}
			{disabled}
			{readonly}
			aria-describedby={describedBy ?? host?.hintId}
			aria-invalid={invalid || errorShown || missingShown ? 'true' : 'false'}
			role={combobox ? 'combobox' : undefined}
			aria-autocomplete={combobox ? 'list' : undefined}
			aria-expanded={combobox ? open : undefined}
			aria-controls={combobox ? listId : undefined}
			aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
			data-slot="postcode-city-town-input"
			use:readonlyPointer={readonly && !disabled}
			data-testid={testId}
			data-tone={townTone}
			data-origin-derived={line?.kind === 'source' || undefined}
			oninput={handleInput}
			onkeydown={handleKeydown}
			onfocus={handleFocus}
			onblur={handleBlur}
			onpointerdown={handlePointerDown}
		/>
	</div>
	{#if combobox}
		<ul
			id={listId}
			role="listbox"
			aria-label={m.cityList(code)}
			class="pc-list"
			bind:this={listEl}
			tabindex="-1"
			data-slot="postcode-city-list"
			data-aurora-plane="overlay"
			hidden={!open}
		>
			{#each listed as town, i (town)}
				<!-- The options are reached from the input (aria-activedescendant:
				     arrows + Enter there); a pointer press keeps focus in it. -->
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<li
					id={optionId(i)}
					role="option"
					aria-selected={i === active}
					class="pc-option"
					data-active={i === active || undefined}
					use:keepFocus
					onclick={() => choose(town)}
				>
					{town}
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.pc-town {
			position: relative;
			min-width: 0;
		}
		.pc-town-shell {
			border-radius: var(--radius-control);
		}
		.pc-town-input {
			display: block;
		}
		/* The Ort is a FIELD_CLASS control: red edge and in-field icon come with
		   aria-invalid. Only the `amber` problem look repaints a missing
		   Ort: the amber edge of the PLZ beside it, and no icon in the field (its
		   icon is in the line). */
		.pc-town-input[data-tone='warn'] {
			border-color: var(--sev-warn-accent);
			background-image: none;
			padding-right: 0.75rem;
			caret-color: var(--sev-warn-text);
		}
		.pc-list {
			position: absolute;
			z-index: 30;
			inset-inline: 0;
			top: calc(100% + 0.25rem);
			/* Seven and a half rows: the half row and the shadow under it say the
			   list goes on, never a list that ends on a row. */
			--pc-option-h: 2.25rem;
			max-height: min(calc(7.5 * var(--pc-option-h) + 0.25rem), 50vh);
			overflow-y: auto;
			overscroll-behavior: contain;
			padding: 0.25rem;
			/* The Combobox listbox: the surface radius on the popover ground at elev-3. */
			border-radius: var(--radius-surface);
			/* A bottom shadow while more rows sit below: the cover scrolls with the
			   content (local) and hides the shadow (scroll) at the end. */
			background:
				linear-gradient(transparent, var(--popover) 70%) 0 100% / 100% 1.5rem no-repeat local,
				radial-gradient(farthest-side at 50% 100%, color-mix(in oklch, var(--ink-900) 16%, transparent), transparent) 0 100% / 100% 0.625rem no-repeat scroll,
				var(--popover);
			color: var(--popover-foreground);
			box-shadow: var(--elev-3);
		}
		.pc-option {
			display: flex;
			align-items: center;
			min-height: 2.25rem;
			padding: 0.375rem 0.5rem;
			border-radius: var(--radius-inner);
			font-size: var(--text-body);
			line-height: var(--text-body--line-height);
			color: var(--ink-700);
			cursor: default;
			user-select: none;
		}
		@media (any-pointer: coarse) {
			.pc-option {
				min-height: 2.75rem;
			}
			.pc-list {
				--pc-option-h: 2.75rem;
			}
		}
		/* While the list is open it covers the line under the Ort: the chip row
		   that opened it, or the plain „Welcher Ort gehört dazu?" of an always-
		   open list, which the popover cut mid-word. The whole cell
		   goes: a chip row is a snippet with no .smart-line-text around it.
		   The line steps out of sight but keeps its words for the description.
		   On the line, not its cell: the cell's own fade-in (a voice swapped as
		   the list opened) animates its opacity and beat this rule for 140 ms,
		   so the hidden sentence faded in to 0.7 under the list, then vanished. */
		:global([data-smart-line][data-pc-list-open]) {
			opacity: 0;
			pointer-events: none;
		}
		.pc-option[data-active] {
			background: var(--muted);
			color: var(--ink-900);
		}
		@media (hover: hover) {
			.pc-option:hover {
				background: var(--muted);
				color: var(--ink-900);
			}
		}
	}

	@layer aurora-states {
		@media (forced-colors: active) {
			.pc-list {
				border: 1px solid CanvasText;
			}
			.pc-option[data-active] {
				forced-color-adjust: none;
				background: Highlight;
				color: HighlightText;
			}
		}
	}

	@layer aurora.components {
		/* The line's voices. Chips flow like words after their lead-in, so a
		   wrapped row starts at the line's start, and every chip stays whole. */
		.pc-line {
			min-width: 0;
			font-size: var(--text-meta);
			line-height: var(--text-meta--line-height);
			color: var(--ink-700);
		}
		.pc-chips,
		.pc-sentence {
			/* 6 px: a chip's 2 px focus ring with its 2 px offset never touches the
			   next chip or the lead-in. chip-fit.ts reads it. */
			--pc-chip-gap: 0.375rem;
			/* Before the ×: its ring reaches 4 px past its box. */
			--pc-dismiss-gap: 0.5rem;
			/* The row pitch: the chips' vertical margin, cancelled on the outside
			   so one row is exactly one chip tall (the line's reserved height). */
			--pc-row-gap: 0.1875rem;
			line-height: 1.625rem;
			margin-block: calc(-1 * var(--pc-row-gap));
			padding-top: 0.125rem;
			/* A question around a town chip is one sentence at the chip's size:
			   the words, the „?" and the chip share one baseline (SmartSuggestion,
			   question-dismiss). The fit below measures in this size. */
			font-size: var(--text-body);
		}
		/* Touch (hit-area, 44 px): the rows part until each chip has its tap area
		   for itself. The margin is cancelled outside, so one row stays where it is. */
		@media (any-pointer: coarse) {
			.pc-chips {
				--pc-row-gap: max(0.1875rem, (var(--hit-min, 44px) - var(--smart-chip-h, 1.5rem)) / 2);
			}
		}
		.pc-chips :global(.smart-sugg),
		.pc-chips :global(.smart-sugg-row),
		.pc-sentence :global(.smart-sugg) {
			display: inline;
			padding: 0;
		}
		.pc-tail {
			white-space: nowrap;
		}
		/* The sentence's tail (the last chip, its „?" or word, the ×) is one
		   unit no wider than the line: under 200 % text the chip elides inside
		   it instead of pushing the × past the edge (WCAG 1.4.10). */
		.pc-sentence .pc-tail {
			display: inline-flex;
			align-items: baseline;
			max-width: 100%;
			vertical-align: baseline;
		}
		.pc-sentence .pc-tail > :global(*) {
			flex: none;
		}
		.pc-sentence .pc-tail > .pc-chip-in {
			flex: 0 1 auto;
			min-width: 0;
			display: inline-flex;
		}
		.pc-sentence .pc-tail > .pc-chip-in :global(.smart-sugg) {
			display: inline-flex;
			min-width: 0;
			max-width: 100%;
		}
		.pc-sentence .pc-tail > .pc-dismiss {
			align-self: center;
		}
		/* A chip row whose tail holds ONE chip (a lone „4 Orte zeigen" under
		   200 % text): the chip and its × are one unit the same way, so the ×
		   never stands alone on a row of its own. [data-lone] is set by the
		   template; never :has() here (see the tail's markup). */
		.pc-chips .pc-tail[data-lone] {
			display: inline-flex;
			align-items: baseline;
			max-width: 100%;
			vertical-align: baseline;
		}
		.pc-chips .pc-tail[data-lone] > :global(*) {
			flex: none;
		}
		.pc-chips .pc-tail[data-lone] > :global(.smart-sugg) {
			flex: 0 1 auto;
			min-width: 0;
			display: inline-flex;
		}
		.pc-chips .pc-tail[data-lone] :global(.smart-sugg-row) {
			display: inline-flex;
			min-width: 0;
			max-width: 100%;
		}
		.pc-chips .pc-tail[data-lone] > .pc-dismiss {
			align-self: center;
		}
		.pc-tail :global(.smart-sugg-row) {
			white-space: normal;
		}
		.pc-chips :global(.smart-chip),
		.pc-sentence :global(.smart-chip) {
			/* On the words' baseline, not their middle: words beside a chip's
			   label sat 1 px apart under `middle`. The chip's margin
			   box dominates the row either way, so the row pitch is unchanged. */
			vertical-align: baseline;
			margin-block: var(--pc-row-gap);
			/* Truncated (an ellipsis) only when one town is wider than the row has
			   room for. The ellipsis lives on the chip's inner part (kit:
			   .smart-chip-part[data-cut]); the button itself never clips, or its
			   44 px touch hit-area (::after) would be cut back to the drawn box. */
			max-width: var(--pc-chip-max, 100%);
		}
		.pc-chips :global(.smart-chip) {
			margin-inline-end: var(--pc-chip-gap);
		}
		/* pc-grammar `both`: the chip row's „?" hugs the last chip like punctuation. */
		.pc-q {
			color: var(--ink-700);
		}
		.pc-dismiss {
			display: inline-grid;
			place-items: center;
			vertical-align: middle;
			inline-size: 1.625rem;
			block-size: 1.625rem;
			margin-inline-start: var(--pc-dismiss-gap);
			border-radius: 999px;
			/* The kit's × (SmartSuggestion): one ink for every „no" in a line. */
			color: var(--ink-500);
			cursor: pointer;
		}
		.pc-dismiss :global(svg) {
			width: 0.875rem;
			height: 0.875rem;
		}
		@media (hover: hover) {
			.pc-dismiss:hover {
				background: color-mix(in oklch, var(--ink-900) 8%, transparent);
			}
		}
		.pc-prompt {
			margin-inline-end: var(--pc-chip-gap);
			white-space: nowrap;
		}
		.pc-sentence {
			text-wrap: pretty;
		}
		/* An edge space of the sentence: still in the text (the description reads
		   „Meintest du München?") and still a break, but no width: the chip's own
		   margins set the gap. */
		.pc-sp {
			font-size: 0;
			/* Its inherited 1.625rem line-height at font-size 0 sat on a baseline of
			   its own and lifted the words 2-3 px above the chip. */
			line-height: 0;
		}
		/* The sentence's chip spaced like the chip rows: 6 px from
		   the words around it, so its focus ring (2 px, 2 px off) never prints
		   over „du"; a „?" or a comma right after it touches it (below).
		   The text parts carry no edge spaces of their own. */
		/* The gap before a chip belongs to the words before it, so a chip that
		   wraps to a row's start stands flush, never 6 px in. */
		.pc-words[data-before-chip] {
			margin-inline-end: var(--pc-chip-gap);
		}
		.pc-chip-in {
			margin-inline-end: var(--pc-chip-gap);
		}
		/* A „?" or a comma right after the chip touches its pill, as after
		   SmartSuggestion's correction chip: the kern takes
		   back the glyph's bearing, and the chip's focus ring moves onto its own
		   edge so it never prints over the „?". */
		.pc-chip-in[data-punct] {
			margin-inline-end: calc(-1 * var(--smart-q-kern, 0.0625rem));
		}
		.pc-chip-in[data-punct] :global(.smart-chip:focus-visible),
		.pc-chips:has(.pc-q) :global(.smart-chip:last-child:focus-visible) {
			outline-offset: -2px;
		}
		/* One gap before the × whatever stands before it (a „?", a chip): its
		   focus ring (2 px, 2 px off) clears the glyph before it by 4 px, and both
		   forms space it alike. */
		.pc-chip-in + .pc-dismiss,
		.pc-chips .pc-dismiss {
			margin-inline-start: calc(var(--pc-dismiss-gap) - var(--pc-chip-gap));
		}
		.pc-chips .pc-q + .pc-dismiss {
			margin-inline-start: var(--pc-dismiss-gap);
		}
		/* The chip row's „?" touches the chip before it like punctuation: it
		   always follows the last chip, whose own gap it takes back. */
		.pc-chips .pc-q {
			margin-inline-start: calc(-1 * var(--pc-chip-gap) - var(--smart-q-kern, 0.0625rem));
		}
	}
</style>
