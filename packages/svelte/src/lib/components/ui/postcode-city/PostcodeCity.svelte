<script lang="ts" module>
	import type { ProblemLook } from '../smart-field/problem-look.js';
	import type { FieldWidth } from '../_shared/control-size.js';
	import type {
		FieldCharge,
		RefusalMode,
		SmartFieldMessages,
		SmartFieldState,
		TimingOptions
	} from '../smart-field/index.js';
	import type { DerivationOptions } from './city-derivation.js';
	import type { PostcodeMessages } from './messages.js';
	import type { PostcodeCountry } from './postcode.js';
	import type { PostcodeAskMark } from './PostcodeCityTown.svelte';
	import type { ResolvePostcode } from './resolver.js';

	type EnterKeyHint = 'next' | 'done' | 'go' | 'send' | 'enter' | 'previous' | 'search';

	export interface PostcodeCityState {
		postcode: SmartFieldState<string>;
		/** `derived`: the Ort holds a town we filled from the PLZ (not typed, not pasted). */
		city: { value: string; derived: boolean };
	}

	export interface PostcodeCityProps {
		/** Ids: `${idPrefix}-postcode`, `${idPrefix}-city`, the shared line `${idPrefix}-line`. */
		idPrefix: string;
		/** The postcode's country (`DE` by default); it sets the postcode's length and mask. */
		country?: PostcodeCountry;
		/** `$bindable`: the postcode digits. */
		postcode?: string;
		/** `$bindable`: the town. */
		city?: string;
		/** The `name` of the postcode input in a form post. */
		postcodeName?: string;
		/** The `name` of the city input in a form post. */
		cityName?: string;
		/** Both halves. */
		required?: boolean;
		disabled?: boolean;
		readonly?: boolean;
		/** e.g. 'billing' → `billing postal-code` / `billing address-level2`. */
		autocompleteSection?: string;
		/**
		 * Towns for a complete postcode. Product data; core ships none (see
		 * resolver.ts). May arrive later (a lazy chunk): the field looks up
		 * the code that stands there as soon as it does.
		 */
		resolvePostcode?: ResolvePostcode;
		/** Called once on the first focus of the postcode: start loading the data here (a lazy chunk). */
		prepare?: () => void;
		/** Overrides the two field labels, `postcode` and `city`. */
		labels?: { postcode?: string; city?: string };
		/** An example per half while it is empty (“e.g. 80331”, “e.g. München”), as every other field of a form shows one. */
		placeholders?: { postcode?: string; city?: string };
		/** Shown in the shared line while neither half has something to say. */
		hints?: { postcode?: string; city?: string };
		/** The hints stay while either half shows an error, which then stands below them: for hints that say how to fill the pair in. Default: what `AuroraRoot keepHint` says, else the error takes their place. */
		keepHint?: boolean;
		/** Server / form errors per half: shown at once, gone on the next edit of that half. */
		errors?: { postcode?: string; city?: string };
		/** What a postcode's towns do to the town field: `single` (`fill` writes a sole town into an empty town field, `offer` shows it as a chip), `several` (`chips`, `list` or `fill-first`) and `chipLimit` (default 4). */
		derivation?: DerivationOptions;
		/** Per half; default `next` for both (pass `{ city: 'done' }` when the pair ends the form). */
		enterkeyhint?: { postcode?: EnterKeyHint; city?: EnterKeyHint };
		/** Where the postcode field shows the charge (the pair registers its readiness on the postcode; the ring stays the postcode's own progress at rest). */
		fieldCharge?: FieldCharge;
		/** How an impossible character is refused: `escalate` (default), `pop` or `tint`. */
		refusal?: RefusalMode;
		/**
		 * How a shown problem looks. Default `PROBLEM_LOOK`.
		 * @studio
		 */
		problemLook?: ProblemLook;
		/** Whether “New postcode: use X?” gets the mismatch's “No, keep it” × (default off). */
		offerDismiss?: boolean;
		/**
		 * The mismatch question's “?”: on the one-town sentence only, on both forms, or on neither (default `POSTCODE_ASK_MARK`).
		 * @studio
		 */
		askMark?: PostcodeAskMark;
		/** When problems show: after a short pause (default) or on leave only (`problemAtRest: false`). */
		timing?: Partial<TimingOptions>;
		/** The pair's own strings, per key; the rest come from the language of AuroraContext. */
		messages?: Partial<PostcodeMessages>;
		/** The foundation's shared strings (ok, required, …). */
		fieldMessages?: Partial<SmartFieldMessages>;
		/**
		 * A stored postcode wears the quiet check at rest (default). Off: the pair says
		 * nothing about what it was handed, neither the check nor “This postcode
		 * isn't in the list yet” nor whether the two halves fit, until the person edits
		 * the postcode or the town. For an edit dialog, as its other stored values.
		 */
		seededCheck?: boolean;
		/**
		 * Caps the width of the pair by its content type; default `full` (the
		 * column's width). The postcode stays as wide as its digits, the town takes
		 * what is left and at least 9rem; the lines under them keep the column.
		 */
		width?: FieldWidth;
		/** Called whenever the field's state changes: its value, what the engine made of it and any problem. */
		onstate?: (s: PostcodeCityState) => void;
		class?: string;
		'data-testid'?: string;
		/** `data-testid` of each half's input (a form's e2e contracts). */
		testIds?: { postcode?: string; city?: string };
	}
</script>

<script lang="ts">
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	/**
	 * PostcodeCity — PLZ and Ort on one row, and the town arrives by itself.
	 * The PLZ is a SmartField on the PLZ mask (digits only,
	 * the country's length, a pasted „D-80331 München" splits into both
	 * halves); the Ort is a plain, always-editable input (browser address
	 * autofill needs one) that becomes a combobox when the data knows several
	 * towns.
	 *
	 * Who owns the Ort is city-derivation.ts: we only ever write an Ort that is
	 * empty or that we wrote ourselves; a typed, autofilled, pasted or
	 * prefilled Ort is the person's and is never overwritten. A later PLZ
	 * offers its town as a chip instead.
	 *
	 * ONE LINE FOR THE ROW. Each half is a regular FieldGroup (label, required
	 * mark), but both speak in the line under the whole row: the PLZ column is
	 * five digits wide, and its sentences would wrap into four lines there.
	 * The line has a cell per half (each input is described by its own); while
	 * one half speaks it takes the row, both problems (submit) stack, anything
	 * else from the Ort waits behind the PLZ's voice. Every voice that can
	 * arrive while typing fits ONE row at 320 px, so nothing moves the page
	 * (the zero-shift ruling); only problems on submit may add a row. The
	 * Ort's quiet source („aus der PLZ") sits under the Ort column.
	 */
	import { onMount, tick, untrack } from 'svelte';
	import type { FullAutoFill } from 'svelte/elements';
	import { cn } from '../../../utils.js';
	import { fieldWidthKnob } from '../_shared/control-size.js';
	import { FieldGroup } from '../field-group/index.js';
	import FieldLine from '../field-group/FieldLine.svelte';
	import { onFormReset } from '../_shared/form-reset.js';
	import { registerChargeSource } from '../button/index.js';
	import type { FieldLineContent, FieldLineHost } from '../field-group/field-line.js';
	import {
		SmartField,
		REFUSAL_LINE_MS,
		smartFieldMessages,
		type Note,
		type SmartFieldApi,
		type Validation
	} from '../smart-field/index.js';
	import {
		derivationView,
		initialDerivation,
		reduceDerivation,
		type CityDerivation,
		type DerivationEvent
	} from './city-derivation.js';
	import LineScope from './LineScope.svelte';
	import { postcodeMessages } from './messages.js';
	import {
		isAdvanceKey,
		isCityFromPaste,
		isFullPostcode,
		postcodeLength,
		postcodeMask,
		postcodeProblem,
		postcodeProgress,
		postcodeVerdict
	} from './postcode.js';
	import {
		createPostcodeLookup,
		type PostcodeLookup,
		type PostcodeResolution
	} from './resolver.js';
	import Town, { POSTCODE_ASK_MARK, POSTCODE_OFFER_DISMISS } from './PostcodeCityTown.svelte';

	let {
		idPrefix,
		country = 'DE',
		postcode = $bindable(''),
		city = $bindable(''),
		postcodeName = 'postcode',
		cityName = 'city',
		required = false,
		disabled = false,
		readonly = false,
		autocompleteSection,
		resolvePostcode,
		prepare,
		labels,
		placeholders,
		hints,
		keepHint,
		errors,
		derivation,
		enterkeyhint,
		fieldCharge,
		refusal,
		problemLook,
		offerDismiss = POSTCODE_OFFER_DISMISS,
		askMark = POSTCODE_ASK_MARK,
		timing,
		messages,
		fieldMessages,
		seededCheck = true,
		width,
		onstate,
		class: className,
		'data-testid': testId,
		testIds
	}: PostcodeCityProps = $props();

	const plzId = $derived(`${idPrefix}-postcode`);
	const cityId = $derived(`${idPrefix}-city`);
	// Each half has its own cell in the row's line, so neither input is
	// described by the other's words.
	const plzLineId = $derived(`${idPrefix}-line-postcode`);
	const cityLineId = $derived(`${idPrefix}-line-city`);
	const keptId = $derived(`${idPrefix}-kept-hint`);

	const m = useMessages(postcodeMessages, () => messages);
	const aurora = useAurora();
	/** The packs in effect without this instance's own keys. */
	const kitM = useMessages(postcodeMessages);
	const sm = useMessages(smartFieldMessages, () => fieldMessages);
	// With data, the PLZ's own „Passt." would talk over the town that is
	// about to arrive: the fill (or the chips) is the confirmation, and a
	// lookup that brings nothing says „Passt." itself (sayOk below).
	const plzFieldMessages = $derived(
		resolvePostcode ? { ...(fieldMessages ?? {}), ok: '' } : fieldMessages
	);

	const mask = $derived(postcodeMask(country, m, sm));
	const section = $derived(autocompleteSection ? `${autocompleteSection} ` : '');
	const plzAutocomplete = $derived(`${section}postal-code` as FullAutoFill);
	const cityAutocomplete = $derived(`${section}address-level2` as FullAutoFill);

	// ── the derivation (who owns the Ort) ─────────────────────────────────
	const initialCity = city;
	// svelte-ignore state_referenced_locally
	let deriv = $state(initialDerivation(country, postcode ?? '', city ?? ''));
	let plzState = $state<SmartFieldState<string> | null>(null);
	/** The person wrote the Ort since it was last handed in. */
	let cityEdited = $state(false);
	/** `seededCheck` off and nobody has edited the PLZ: nothing is asked about it. */
	const plzStored = $derived(!seededCheck && (plzState?.stored ?? true));
	/** The PLZ standing there is the person's: only then is an answer about it news. */
	const plzTyped = $derived(!!plzState?.dirty && !plzState.quiet);
	const view = $derived.by(() => {
		const v = derivationView(deriv, derivation);
		if (!plzStored) return v;
		// Nor about an Ort that was handed in with it. An empty Ort still gets
		// its town (or the towns to pick from): that is help, not a question.
		const ask = cityEdited || v.city.derived || !deriv.city.trim();
		return {
			postcode: { ...v.postcode, line: null },
			city: { ...v.city, line: ask ? v.city.line : null }
		};
	});

	let field = $state<SmartFieldApi>();
	let cityInput = $state<HTMLInputElement>();
	let arrive = $state(0);
	/** What the Ort held before WE last wrote it (Cmd/Ctrl+Z in the Ort takes it back). */
	let undoTo: string | null = null;
	/**
	 * The PLZ a town was picked under (chip or list) while that pick is the
	 * last thing that happened. Focus stays in the PLZ after a click, so its
	 * first undo takes the pick back (SmartField `onhistory`); the second one
	 * reaches the typed PLZ. Any Ort edit or PLZ change ends it.
	 */
	let pickCode: string | null = null;
	/**
	 * An undo of the typed PLZ is about to run while a town written from it
	 * stands: if it takes that code away, the town goes with it (like the
	 * paste undo). Short-lived, so a no-op undo cannot clear a later edit.
	 */
	let plzUndoOf: { code: string; at: number } | null = null;
	function historyInPlz(dir: 'undo' | 'redo'): boolean {
		if (dir !== 'undo') return false;
		if (pickCode !== null && pickCode === deriv.code) {
			pickCode = null;
			return undoFill();
		}
		if (deriv.origin === 'derived' && deriv.derivedFrom === deriv.code && deriv.city.trim())
			plzUndoOf = { code: deriv.code, at: Date.now() };
		return false;
	}
	/**
	 * A pasted line filled the Ort: the pair as it was before, so the PLZ's
	 * own undo of that paste takes both halves back (while the town stands).
	 */
	let pasteUndo: { before: CityDerivation; code: string } | null = null;
	/** A pasted town is announced once the data has spelled it (see answered). */
	let pasteSay = false;

	/**
	 * One derivation step. A fill flashes the Ort and is announced; a
	 * prefilled PLZ fills its Ort quietly (a page load never flashes), and a
	 * town the person picked flashes without being read back to them.
	 */
	/** The Ort this field wrote last, so a reset can tell it from one the page wrote. */
	let ownCity: string | undefined;
	function step(ev: DerivationEvent, opts: { loud?: boolean; announce?: boolean } = {}) {
		const before = deriv.city;
		const r = reduceDerivation(deriv, ev, derivation);
		deriv = r.state;
		if (city !== r.state.city) city = ownCity = r.state.city;
		if (ev.type === 'city') {
			undoTo = null;
			pasteUndo = null;
			redoTo = null;
			pickCode = null;
		}
		else if (r.state.city !== before) undoTo = before;
		if (r.effect?.kind === 'filled' && (opts.loud ?? plzTyped)) {
			arrive++;
			if (opts.announce ?? true) {
				// Dropped when the Ort changed before it was spoken (a queued fill).
				const filled = r.effect.town;
				field?.say(m.cityFilled(filled), () => deriv.city === filled);
			}
		}
		return r;
	}

	// ── the lookup ─────────────────────────────────────────────────────────
	// Follows the prop: a resolver that arrives late (its chunk loaded) looks
	// up the code already standing there; a new one starts with an empty cache.
	let lookup: PostcodeLookup | null = null;
	let lookingFor = '';
	let resolving = $state(false);
	$effect(() => {
		const resolve = resolvePostcode;
		const next = resolve ? createPostcodeLookup(resolve) : null;
		untrack(() => {
			lookup = next;
			lookingFor = '';
			resolving = false;
			const raw = field?.getRaw() ?? deriv.code;
			if (next && isFullPostcode(raw, country)) startLookup(raw);
		});
		return () => next?.cancel();
	});

	function sayOk() {
		if (plzTyped) field?.say(sm.ok);
	}

	// ── the line's width, for sentences that must stay one row ─────────────
	let lineRow = $state<HTMLElement>();
	let lineWidth = $state(0);
	let measureCtx: CanvasRenderingContext2D | null | undefined;
	/** Does `text` fit one row of the line (its 12 px text)? Unmeasured: yes. */
	function fitsLine(text: string, column: 'row' | 'city' = 'row'): boolean {
		const row = lineRow;
		if (!row || !lineWidth) return true;
		measureCtx ??= document.createElement('canvas').getContext('2d');
		if (!measureCtx) return true;
		const cs = getComputedStyle(row);
		const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
		measureCtx.font = `400 ${0.75 * rem}px ${cs.fontFamily}`;
		// The Ort's column: the row less the PLZ's digits-wide column and the gap.
		const room = column === 'city' ? lineWidth - rem * (5 * 0.8 + 3.375 + 0.75) : lineWidth;
		return measureCtx.measureText(text).width <= room + 0.5;
	}

	/**
	 * The unknown-PLZ sentence for the Ort as it stands (nothing to do there
	 * when it is filled), in its short form where the long one would take a
	 * second row (it arrives while the person is in the PLZ).
	 */
	const unknownText = (s: CityDerivation) => {
		const long = s.city.trim() ? m.plzUnknownFilled : m.plzUnknown;
		return fitsLine(long) ? long : m.plzUnknownShort;
	};

	/** A pasted town, said as it was written (after the data's spelling). */
	/**
	 * A pasted town, said as it was written (after the data's spelling). When
	 * the data does not confirm it, nothing is „ergänzt": the Ort's line says
	 * which town the PLZ belongs to instead.
	 */
	function sayPasted(confirmed = true) {
		if (!pasteSay) return false;
		pasteSay = false;
		if (confirmed && deriv.city.trim()) field?.say(m.cityFilled(deriv.city));
		return true;
	}

	function answered(code: string, result: PostcodeResolution) {
		// A browser that restored the form (Back) put the person's Ort back
		// without an event: it is theirs, so take it before anything is filled.
		adoptRestoredCity();
		const r = step({ type: 'resolved', code, result });
		const v = derivationView(r.state, derivation);
		const pasted = sayPasted(v.city.line?.kind !== 'mismatch' && v.city.line?.kind !== 'offer');
		// „Die PLZ kennen wir (noch) nicht" shows the moment the data says so (the
		// person just completed the code), and is heard at the same moment.
		if (v.postcode.line && plzTyped) field?.say(unknownText(r.state));
		// Somebody else speaks: the fill, the pasted town, the Ort's line, the
		// unknown PLZ. Otherwise the PLZ confirms itself.
		const speaks =
			pasted ||
			r.effect !== null ||
			(v.city.line !== null && v.city.line.kind !== 'source') ||
			!!v.postcode.line;
		if (!speaks) sayOk();
	}

	function startLookup(code: string) {
		if (!lookup) return;
		const key = `${country}:${code}`;
		lookingFor = key;
		const hit = lookup.peek(country, code);
		if (hit !== undefined) {
			resolving = false;
			answered(code, hit);
			return;
		}
		resolving = true;
		lookup.lookup(country, code).then((o) => {
			if (lookingFor !== key) return;
			resolving = false;
			if (o.status === 'resolved') answered(code, o.result);
			else if (o.status === 'failed') {
				step({ type: 'failed', code });
				if (!sayPasted()) sayOk();
			}
		});
	}

	function stopLookup() {
		lookingFor = '';
		resolving = false;
		lookup?.cancel();
	}

	// ── the PLZ ────────────────────────────────────────────────────────────
	function validate(raw: string): Validation<string> {
		const full = isFullPostcode(raw, country);
		const known = full && deriv.known?.code === raw ? deriv.known : null;
		const verdict = postcodeVerdict(
			raw,
			country,
			known ? ('unknown' in known ? 'unknown' : 'known') : 'unchecked'
		);
		return {
			verdict,
			progress: postcodeProgress(raw, country),
			canonical: verdict === 'valid' || verdict === 'unusual' ? raw : undefined,
			parsed: verdict === 'valid' || verdict === 'unusual' ? raw : null,
			// „Die PLZ kennen wir (noch) nicht" is not a confirmation that waits for
			// rest: it is the pair's own voice, shown when the data answers
			// (see plzUnknownLine), so it never moves the page a second later.
			problem: postcodeProblem(raw, country, m)?.text
		};
	}

	function handleState(s: SmartFieldState<string>) {
		// Runs inside SmartField's state effect: read nothing here that could
		// become its dependency.
		untrack(() => {
			plzState = s;
			const raw = field?.getRaw() ?? '';
			// The PLZ's undo took back a pasted line: the Ort goes back with it,
			// as long as it still holds the pasted town.
			if (pasteUndo && raw !== pasteUndo.code) {
				const { before } = pasteUndo;
				pasteUndo = null;
				if (raw === before.code && deriv.pastedTown !== null && deriv.city === deriv.pastedTown) {
					deriv = { ...before, cityFocused: deriv.cityFocused };
					if (city !== before.city) city = before.city;
					undoTo = null;
				}
			}
			const undone = plzUndoOf;
			plzUndoOf = null;
			if (
				undone &&
				Date.now() - undone.at < 300 &&
				raw !== undone.code &&
				deriv.origin === 'derived' &&
				deriv.derivedFrom === undone.code
			)
				step({ type: 'city', value: '' });
			if (raw !== deriv.code) step({ type: 'postcode', code: raw });
			if (!isFullPostcode(raw, country)) {
				if (lookingFor) stopLookup();
			} else if (lookingFor !== `${country}:${raw}`) startLookup(raw);
		});
	}

	// A whole line pasted into the PLZ („80331 München"): the town goes into
	// the Ort (its flash and announcement say so), not onto the PLZ's line.
	function handleNotes(notes: Note[]): Note[] {
		const pasted = notes.find(isCityFromPaste);
		const raw = field?.getRaw() ?? '';
		// Only when its code went in: a refused paste brings no town either.
		if (pasted && isCityFromPaste(pasted) && pasted.code && raw.endsWith(pasted.code)) {
			const before = $state.snapshot(deriv) as CityDerivation;
			// With data for a complete code, the town is announced once the
			// data has answered, as it was finally written („MÜNCHEN" → „München").
			const later = !!lookup && isFullPostcode(raw, country);
			const r = step(
				{ type: 'pastedLine', code: raw, town: pasted.town },
				{ loud: true, announce: !later }
			);
			if (r.effect) pasteUndo = { before, code: raw };
			pasteSay = later && r.effect !== null;
		}
		return notes.filter((n) => !isCityFromPaste(n));
	}

	// A space or comma after a complete PLZ means "on to the town" (an
	// explicit key, so moving focus is no surprise).
	function handlePlzKeydown(e: KeyboardEvent) {
		if (e.ctrlKey || e.metaKey || e.altKey || !cityInput) return;
		if (!isAdvanceKey(field?.getRaw() ?? '', e.key, country)) return;
		e.preventDefault();
		cityInput.focus();
		// A town we wrote is selected, so typing replaces it instead of
		// running on after it; the person's own Ort gets the caret at its end.
		const end = cityInput.value.length;
		if (deriv.origin === 'derived') cityInput.setSelectionRange(0, end);
		else cityInput.setSelectionRange(end, end);
	}

	/** What the Ort held before an undo of our fill (Cmd/Ctrl+Shift+Z puts it back). */
	let redoTo: string | null = null;
	function undoFill(): boolean {
		if (undoTo === null) return false;
		const to = undoTo;
		const filled = deriv.city;
		step({ type: 'city', value: to });
		redoTo = filled;
		return true;
	}
	function redoFill(): boolean {
		if (redoTo === null || deriv.city.trim()) return false;
		const town = redoTo;
		redoTo = null;
		step({ type: 'pick', town }, { loud: true, announce: false });
		return true;
	}

	let prepared = false;
	function handlePlzFocus() {
		if (prepared) return;
		prepared = true;
		prepare?.();
	}

	// A code handed in that cannot stand in this country's mask (a parent that
	// remounts on a country switch) is dropped by the mask; the person hears why.
	/**
	 * The country-switch note on the line („PLZ für die Schweiz neu
	 * eintragen.") and when it was said. A second switch while the PLZ is
	 * still empty says the note again for the new country: the line read
	 * „Schweiz" after the Land had become Österreich.
	 */
	let switchNote: { country: string; at: number } | null = null;
	function sayCountrySwitch(c: typeof country) {
		switchNote = { country: c, at: Date.now() };
		field?.refuseNow('', m.plzCountrySwitch(c));
	}

	// svelte-ignore state_referenced_locally
	let seededTooLong = (postcode ?? '').length > postcodeLength(country);
	$effect(() => {
		if (!seededTooLong || !field) return;
		seededTooLong = false;
		untrack(() => {
			// The bound value goes too: a parent showing the code elsewhere (a
			// letter preview) kept „80331" the field no longer has (Chile,
			// then Schweiz). The Ort stays, it was typed, not derived here.
			postcode = '';
			sayCountrySwitch(country);
		});
	});

	// ── outside changes ────────────────────────────────────────────────────
	$effect(() => {
		const c = city ?? '';
		untrack(() => {
			if (c === deriv.city) return;
			cityEdited = false;
			step({ type: 'city', value: c });
		});
	});
	$effect(() => {
		const c = country;
		untrack(() => {
			if (c === deriv.country) return;
			stopLookup();
			step({ type: 'country', country: c });
			// A code of the old country that cannot stand in the new mask (five
			// digits into AT) goes WITH the Ort it filled, and the person is told
			// in one line; a typed Ort stays. Digits that still fit are kept.
			const raw = field?.getRaw() ?? '';
			if (raw.length > postcodeLength(c)) {
				const derivedHere = deriv.origin === 'derived' && deriv.derivedFrom === raw;
				field?.replace('', 0, raw.length, { rest: false });
				if (derivedHere) step({ type: 'city', value: '' });
				sayCountrySwitch(c);
			} else if (
				raw === '' &&
				switchNote &&
				switchNote.country !== c &&
				Date.now() - switchNote.at < REFUSAL_LINE_MS
			) {
				sayCountrySwitch(c);
			}
		});
	});

	$effect(() => {
		const s = plzState;
		const v = view;
		const value = deriv.city;
		if (s) untrack(() => onstate?.({ postcode: s, city: { value, derived: v.city.derived } }));
	});

	// ── the shared line ────────────────────────────────────────────────────
	let plzLine = $state.raw<FieldLineContent | null>(null);
	let cityLine = $state.raw<FieldLineContent | null>(null);
	let plzHold = $state(false);
	let cityHold = $state(false);
	let plzReserve = $state<boolean | number>(true);
	let cityReserve = $state<boolean | number>(true);

	function hostFor(half: 'plz' | 'city'): FieldLineHost {
		const set = (c: FieldLineContent | null) => {
			if (half === 'plz') plzLine = c;
			else cityLine = c;
		};
		const lineOf = () => (half === 'plz' ? plzLineId : cityLineId);
		return {
			get forId() {
				return half === 'plz' ? plzId : cityId;
			},
			get hintId() {
				return keptHint ? `${keptId} ${lineOf()}` : lineOf();
			},
			get errorId() {
				return lineOf();
			},
			claim: () => () => set(null),
			set,
			hold: (on) => {
				if (half === 'plz') plzHold = on;
				else cityHold = on;
			},
			dismissError: () => {},
			reserve: (on) => {
				if (half === 'plz') plzReserve = on;
				else cityReserve = on;
			}
		};
	}
	const plzHost = hostFor('plz');
	const cityHost = hostFor('city');

	// The unknown PLZ is said by the pair, the moment the data answers. One
	// row at 320 px: it arrives while the person is in the PLZ, and the line
	// never moves the page then (no `grow`).
	const plzUnknownLine = $derived<FieldLineContent | null>(
		view.postcode.line ? { key: 'unknown', tone: 'idle', text: unknownText(deriv) } : null
	);
	// A refusal is about the key just pressed: when the person has moved on to
	// an Ort that asks something (chips, a question, a problem), it yields;
	// otherwise it stays its moment, so a refused paste is readable after a Tab.
	// A refusal the person moved past (they edited the Ort since) stays gone.
	let dismissedNudge = $state<string | null>(null);
	const plzVoice = $derived(
		plzLine &&
			!(plzLine.tone === 'nudge' && plzLine.key === dismissedNudge) &&
			!(plzLine.tone === 'nudge' && !plzHold && cityLine && cityLine.key !== 'source')
			? plzLine
			: plzUnknownLine
	);
	// A static hint never outranks a live voice of either half: it shows only
	// while both are silent (the Ort's own hint still describes the Ort).
	const bothHints = $derived([hints?.postcode, hints?.city].filter(Boolean).join(' ') || undefined);
	const plzHint = $derived(!plzVoice && !cityLine ? bothHints : undefined);
	const cityHint = $derived(hints?.city);
	/** One line under both halves: a hint of either keeps its gap, also while the other half speaks. */
	const hinted = $derived(!!(hints?.postcode || hints?.city));
	const plzSpeaks = $derived(!!plzVoice || !!plzHint);
	// Both speak: the row is the PLZ's. Both halves' sentences stand only
	// when BOTH are problems (submit, leave, the server), each under its own
	// half, side by side, also when they are the same words: two red fields
	// with one sentence read as one problem. Anything else (a paste note
	// over „aus der PLZ") waits behind it, still there for the Ort's
	// describedby, so no timer ever moves the page.
	const problem = (c: FieldLineContent | null | undefined) =>
		c?.tone === 'warn' || c?.tone === 'critical';
	/** The hints stay beside a problem that may take a row: across the pair, above the sentences, so those keep their places. */
	const keepsHints = $derived(!!(keepHint ?? aurora.keepHint));
	const keptHint = $derived(
		keepsHints && [plzVoice, cityLine].some((c) => problem(c) && c?.grow)
			? bothHints
			: undefined
	);
	const both = $derived(!!plzVoice && !!cityLine);
	const stacked = $derived(both && problem(plzVoice) && problem(cityLine));
	/**
	 * Side by side, the PLZ's sentence has only its digits-wide column: a long
	 * one („Eine PLZ hat 5 Ziffern. Österreich oder Schweiz? …") stood as a red
	 * tower of four or five lines beside the Ort's one. There it gets its
	 * short form, the long one stays for the screen reader; alone, under the
	 * whole row, it keeps its words.
	 */
	const plzShown = $derived.by<FieldLineContent | null>(() => {
		const v = plzVoice;
		if (!stacked || !v?.text || v.short) return v;
		// A consumer that rewrote the PLZ's sentence („Österreich oder Schweiz?
		// Dann stell unten das Land um.") without a tight form of its own keeps
		// its words where they differ from the kit's: „Noch eine Ziffer." would
		// drop the hint it exists for. An empty PLZ still gets the
		// tight „Noch 5 Ziffern.".
		const digits = (postcode ?? '').replace(/\D/g, '').length;
		const len = postcodeLength(country);
		if (digits > 0 && digits < len && messages?.plzShort && !messages.plzShortTight) {
			const kit = kitM.plzShort(len - digits, len);
			if (messages.plzShort(len - digits, len) !== kit) return v;
		}
		const short = digits < len ? m.plzShortTight(len - digits) : undefined;
		return short ? { ...v, short } : v;
	});
	// Behind: under the PLZ's voice, or only the Ort's static hint (the joined
	// hint is in the PLZ's cell then).
	const cityBehind = $derived((both && !stacked) || !cityLine);
	// The Ort speaking alone stands under the Ort: „aus der PLZ", and its own
	// sentence („Das brauchen wir noch.") whenever that fits the Ort's column,
	// as it does on submit beside the PLZ's. A chip row, or a
	// sentence wider than the column, takes the whole row.
	const cityAlign = $derived(
		!plzSpeaks &&
			cityLine &&
			(cityLine.key === 'source' || (!cityLine.snippet && !!cityLine.text && fitsLine(cityLine.text, 'city')))
			? 'city'
			: 'row'
	);
	/**
	 * Enlarged text in a narrow column (320 px at 200 %, WCAG 1.4.4/1.4.10):
	 * when the Ort would get less than 9rem beside the PLZ, the Ort stands
	 * under it instead of shrinking to a sliver. Measured in rem, so the
	 * phone row at 100 % text never stacks (it keeps ~9.5rem at 320 px).
	 */
	const narrow = $derived.by(() => {
		if (!lineWidth || typeof document === 'undefined') return false;
		const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
		return lineWidth < rem * (5 * 0.8 + 3.375 + 0.75 + 9);
	});

	// The person (or autofill) wrote the Ort. Autofill writes both halves in
	// one go, before the PLZ's state has reached us: take the PLZ as it
	// stands first, so the Ort is the person's FOR that code (no „Neue PLZ").
	function handleCity(value: string) {
		const raw = field?.getRaw();
		if (raw !== undefined && raw !== deriv.code) step({ type: 'postcode', code: raw });
		cityEdited = true;
		step({ type: 'city', value });
		// The person is in the Ort now: a PLZ refusal is about a key long gone.
		if (plzLine?.tone === 'nudge') dismissedNudge = plzLine.key;
	}

	/**
	 * The Ort's input holds text we did not put there and no event told us
	 * about (Chromium's form restore on Back, an SSR value hydrated late): it
	 * is the person's, like a typed one.
	 */
	function adoptRestoredCity() {
		const el = cityInput;
		if (!el) return;
		const text = el.value;
		if (!text.trim() || text === deriv.city) return;
		// Put back by the browser, not edited: as the PLZ beside it (`seededCheck`).
		const edited = cityEdited;
		handleCity(text);
		cityEdited = edited;
	}

	// ── the action charge (owner decision, 08.10: a button binds to a field's honest rule) ──
	/**
	 * How ready the PAIR is to be sent, for `<Button chargeFor={idPrefix}>` (and
	 * the PLZ's own id): the PLZ fills the first half digit by digit; the Ort the
	 * second. 1 only when the PLZ is complete and the Ort stands with nothing
	 * open; .75 while a tap would finish it (town chips, a list, a suggestion)
	 * or a „Neue PLZ – X?" offer waits under the person's own Ort; .5 while the
	 * Ort is still to be typed (an unknown PLZ, a lookup on its way, no data).
	 */
	/** The offer „Meintest du X?“ the person waved away, for this PLZ and this Ort. */
	let dismissedOffer = $state('');
	function pairCharge(): number {
		const raw = deriv.code;
		const len = postcodeLength(country);
		if (!raw) return 0;
		if (!isFullPostcode(raw, country)) return Math.min(1, raw.length / len) * 0.5;
		const kind = view.city.line?.kind;
		// One rule for every open question under the person's Ort (a new PLZ's
		// offer, the towns to pick from, an unknown Ort offered a town): .75,
		// until they answer it or wave it away („Nein, passt so").
		if (deriv.city.trim()) {
			const open =
				(kind === 'offer' && dismissedOffer !== `offer:${deriv.code}:${deriv.city}`) ||
				kind === 'pick' ||
				(kind === 'mismatch' && dismissedOffer !== `${deriv.code}:${deriv.city}`);
			return open ? 0.75 : 1;
		}
		if (kind === 'pick' || kind === 'list' || kind === 'suggest') return 0.75;
		return 0.5;
	}
	$effect(() => {
		const pair = idPrefix;
		return registerChargeSource(pair, {
			get value() {
				return pairCharge();
			},
			get quiet() {
				return plzState?.quiet ?? false;
			},
			get from() {
				return (
					lineRow
						?.closest('[data-slot="postcode-city"]')
						?.querySelector<HTMLElement>(
							`[data-smart-for="${plzId}"] [data-slot="smart-status-end"], [data-smart-for="${plzId}"] [data-slot="smart-status"]`
						) ?? null
				);
			}
		});
	});

	function handleCityFocus(focused: boolean) {
		step({ type: 'cityFocus', focused });
	}

	onMount(() => {
		// The restore case: the browser may put the Ort back before or after
		// this; look now, a frame later and on pageshow (Back from bfcache).
		adoptRestoredCity();
		const frame = requestAnimationFrame(() => adoptRestoredCity());
		const onShow = () => adoptRestoredCity();
		window.addEventListener('pageshow', onShow);
		// The PLZ goes back by itself and may take or fill an Ort on the way; then the Ort follows.
		let gone = false;
		const form = cityInput?.form;
		const offReset = form
			? onFormReset(
					form,
					() => (ownCity = city),
					() => {
						const back = city === ownCity;
						if (back) {
							cityEdited = false;
							city = initialCity;
						}
						tick().then(() => {
							// The browser emptied the input, and an Ort that stays the same writes nothing.
							const show = () => {
								if (cityInput) cityInput.value = deriv.city;
							};
							show();
							// An Ort that started empty had its town from the data: ask again, as at load.
							const code = field?.getRaw() ?? '';
							if (gone || !back || initialCity?.trim() || !isFullPostcode(code, country)) return;
							// Unless the postcode going back has asked already.
							if (resolving && lookingFor === `${country}:${code}`) return;
							startLookup(code);
							show();
						});
					}
				)
			: () => {};
		const row = lineRow;
		const ro =
			row && typeof ResizeObserver !== 'undefined'
				? new ResizeObserver(() => (lineWidth = row.clientWidth))
				: null;
		if (row) {
			lineWidth = row.clientWidth;
			ro?.observe(row);
		}
		return () => {
			gone = true;
			cancelAnimationFrame(frame);
			window.removeEventListener('pageshow', onShow);
			offReset();
			ro?.disconnect();
			lookup?.cancel();
		};
	});
</script>

<div
	class={cn('pc', className)}
	style:--pc-digits={postcodeLength(country)}
	style:--au-field-width={fieldWidthKnob(width)}
	data-slot="postcode-city"
	data-narrow={narrow || undefined}
	data-country={country}
	data-testid={testId}
>
	<FieldGroup label={labels?.postcode ?? m.labelPostcode} for={plzId} {required} class="pc-half">
		<LineScope host={plzHost}>
			<SmartField
				bind:this={field}
				bind:value={postcode}
				id={plzId}
				name={postcodeName}
				{mask}
				{validate}
				{required}
				{disabled}
				{readonly}
				error={errors?.postcode}
				inputmode="numeric"
				placeholder={placeholders?.postcode}
				autocomplete={plzAutocomplete}
				autocapitalize="characters"
				enterkeyhint={enterkeyhint?.postcode ?? 'next'}
				label={labels?.postcode ?? m.labelPostcode}
				{resolving}
				check={!resolving}
				{fieldCharge}
				{refusal}
				{problemLook}
				{timing}
				messages={plzFieldMessages}
				numeric
				class="pc-plz"
				chargeOf={pairCharge}
				{seededCheck}
				onstate={handleState}
				onnotes={handleNotes}
				onkeydown={handlePlzKeydown}
				onhistory={historyInPlz}
				onfocus={handlePlzFocus}
				data-testid={testIds?.postcode}
			/>
		</LineScope>
	</FieldGroup>

	<FieldGroup label={labels?.city ?? m.labelCity} for={cityId} {required} class="pc-half">
		<LineScope host={cityHost}>
			<Town
				bind:input={cityInput}
				id={cityId}
				name={cityName}
				value={deriv.city}
				code={deriv.code}
				line={view.city.line}
				options={view.city.options}
				{required}
				{disabled}
				{readonly}
				error={errors?.city}
				autocomplete={cityAutocomplete}
				placeholder={placeholders?.city}
				label={labels?.city ?? m.labelCity}
				enterkeyhint={enterkeyhint?.city ?? 'next'}
				oncityfocus={handleCityFocus}
				pairFocused={plzState?.focused ?? false}
				onundo={undoFill}
				ondismiss={() =>
					(dismissedOffer = `${view.city.line?.kind === 'offer' ? 'offer:' : ''}${deriv.code}:${deriv.city}`)}
				{offerDismiss}
				{askMark}
				onredo={redoFill}
				{arrive}
				{m}
				{sm}
				oncity={handleCity}
				onpick={(town) => {
					step({ type: 'pick', town }, { loud: true, announce: false });
					pickCode = deriv.code;
				}}
				say={(t) => field?.say(t)}
				{problemLook}
				testId={testIds?.city}
			/>
		</LineScope>
	</FieldGroup>

	{#if keptHint}<p id={keptId} data-slot="field-hint" class="pc-kept text-meta text-pretty text-ink-500">{keptHint}</p>{/if}
	<!-- Stacked (both halves say a problem, submit or the server): the
	     second voice is a sentence, so it takes a text line, not a chip row's
	     reserve; the action moves by that one line only (the one documented zero-shift exception). -->
	<div class="pc-line-row" data-stacked={stacked || undefined} bind:this={lineRow}>
		<div class="pc-line-slot" data-half="postcode" data-empty={!plzSpeaks || undefined}>
			<FieldLine
				id={plzLineId}
				forId={plzId}
				content={plzShown}
				hint={plzHint}
				{hinted}
				restFloor={!keptHint}
				movesHint={keepsHints}
				hold={plzHold}
				reserve={!!(plzReserve || cityReserve)}
			/>
		</div>
		<div
			class="pc-line-slot"
			data-half="city"
			data-align={cityAlign}
			data-empty={!cityLine || undefined}
			data-behind={cityBehind || undefined}
		>
			<FieldLine
				id={cityLineId}
				forId={cityId}
				content={cityLine}
				hint={keptHint ? undefined : cityHint}
				{hinted}
				restFloor={!keptHint}
				movesHint={keepsHints}
				hold={cityHold}
				reserve={!!(plzReserve || cityReserve) && !stacked}
			/>
		</div>
	</div>
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* An empty PLZ the person must fill wears no example: a bare „80331"
		   beside „Das brauchen wir noch." read like a value in the red field. */
		.pc :global(.pc-plz .smart-input[aria-invalid='true']::placeholder) {
			color: transparent;
		}
		/* One row at every width: the PLZ is as wide as its
		   digits at the 16 px phone size (with room for the caret), plus the
		   shell's padding and the status, which sits at the trailing edge
		   (owner decision, 08.10). Measured: five 16 px digits take 51 px. The Ort takes the
		   rest; at 320 px it keeps ~9.5 rem. */
		.pc {
			/* Five digits' room for every country (AT and CH have four): a country
			   switch never moves the Ort (13 px before); the mask alone
			   counts the digits. */
			--pc-plz-w: calc(5 * 0.8rem + 3.375rem);
			display: grid;
			/* `--au-field-width` caps the pair, never under a town of 9rem beside the
			   postcode, and that floor fills a column hardly wider too (see
			   fieldWidthKnob). Read here, in the tracks, because the knob may hold a
			   percentage: here 100% is the pair's own width. The last track is what
			   the pair leaves, for the lines. */
			--_pc-gap: 0.75rem;
			--_pc-beside: calc(var(--pc-plz-w) + var(--_pc-gap));
			--_pc-least: calc(var(--_pc-beside) + 9rem);
			--_pc-pair: max(
				var(--au-field-width, 100%),
				var(--_pc-least),
				(1.25 * var(--_pc-least) - 100%) * 9999
			);
			grid-template-columns:
				var(--_pc-beside)
				minmax(0, calc(var(--_pc-pair) - var(--_pc-beside)))
				minmax(0, 1fr);
			align-items: start;
		}
		/* Each half fills its track: frame, list and flash. */
		.pc > :global(.pc-half) {
			min-width: 0;
			--au-field-width: initial;
		}
		/* The gap is in the postcode's track: a gap of the grid would also stand
		   before the last track, where the pair fills its column. */
		.pc:not([data-narrow]) > :global(.pc-half:first-child) {
			margin-inline-end: var(--_pc-gap);
		}
		/* Enlarged text in a narrow column: one column, the Ort under the PLZ,
		   the line under both (see `narrow`). */
		.pc[data-narrow] {
			/* Stacked, each frame has the whole width. */
			--_pc-least: 9rem;
			grid-template-columns: minmax(0, var(--_pc-pair)) minmax(0, 1fr);
		}
		.pc[data-narrow] > :global(.pc-half) {
			grid-column: 1;
		}
		/* A margin, not a row gap: a gap would stand above the line as well,
		   and a grid row cannot give it back. */
		.pc[data-narrow] :global(.pc-half + .pc-half) {
			margin-top: var(--_form-gap, var(--space-stack, 1rem));
		}
		.pc-kept {
			grid-column: 1 / -1;
			max-width: var(--au-field-line-width, 60ch);
			margin-top: var(--space-label, 0.375rem);
		}
		.pc[data-narrow] .pc-line-slot[data-align='city'],
		.pc[data-narrow] .pc-line-row[data-stacked] .pc-line-slot {
			grid-column: 1 / -1;
			padding-inline-end: 0;
		}
		.pc[data-narrow] .pc-line-row[data-stacked] .pc-line-slot[data-half='city'] {
			grid-row: 2;
		}
		/* The row's line: two cells, one per half, in the SAME grid area while
		   only one speaks (so the reserved height is one row, which both cells
		   reserve: the Ort's chip row is held at a chip's height, never at the
		   16 px of the hint it had on focus), the Ort's under
		   the PLZ's when both do. An empty cell lets taps through. */
		.pc-line-row {
			position: relative;
			grid-column: 1 / -1;
			display: grid;
			grid-template-columns: subgrid;
			/* FieldGroup's own stack gap between control and line. */
			margin-top: var(--space-label, 0.375rem);
			/* What a sentence reaches into the form's gap (form-rhythm.css). The
			   row says it, not the lines in it: a line that keeps no room reaches
			   further than it is high, and its cell cannot be less than nothing. */
			margin-bottom: max(var(--_line-opens, 0rem), var(--_line-rest, 1rem) - var(--_form-gap, 1rem));
			min-width: 0;
		}
		/* Both halves silent, or one with a hint: as every smart field's line. */
		.pc-line-row:not(:has(:global([data-smart-line]:not([data-silent])))) {
			margin-bottom: calc(
				min(var(--_line-rest, 1rem), var(--_form-rows, 2rem) - var(--_form-label, 0rem)) - var(--_form-gap, 1rem) +
					var(--_line-keeps, 0rem)
			);
		}
		.pc-line-row:has(:global([data-smart-line][data-hint])) {
			margin-bottom: max(0rem, var(--_line-rest, 1rem) - var(--_form-gap, 1rem));
		}
		.pc-line-slot > :global([data-smart-line]) {
			margin-block-end: 0;
		}
		.pc-line-slot {
			grid-row: 1;
			grid-column: 1 / -1;
			min-width: 0;
		}
		.pc-line-slot[data-empty] {
			pointer-events: none;
		}
		.pc-line-slot[data-align='city'] {
			grid-column: 2 / -1;
		}
		/* Both halves have a problem: each sentence stands under its own half, in
		   its own column, on the same row, so the Ort's never reads as the PLZ's
		   second line and the two never step down as a staircase (the PLZ's sentence ran across the Ort's column and pushed the Ort's below it). A
		   long sentence wraps inside its column. */
		.pc-line-row[data-stacked] .pc-line-slot[data-half='postcode'] {
			grid-column: 1;
			padding-inline-end: var(--_pc-gap);
		}
		.pc-line-row[data-stacked] .pc-line-slot[data-half='city'] {
			grid-row: 1;
			grid-column: 2 / -1;
		}
		/* Behind the PLZ's voice: not seen, not tabbable, still the Ort's
		   description (aria-describedby reads hidden content). */
		.pc-line-slot[data-behind] {
			visibility: hidden;
			pointer-events: none;
		}
	}
</style>
