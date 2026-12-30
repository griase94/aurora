<script lang="ts" module>
	/**
	 * a long IBAN (MT, FR, IT: 27 to 31
	 * characters) is wider than a phone field at 16 px. `fit` (recommended):
	 * at rest the value steps down until it shows whole (never under 13 px),
	 * so a payee can be read to the last group; focus brings 16 px back (a
	 * phone zooms into a smaller focused input). `fade`: it keeps 16 px and
	 * its tail fades under the edge, as first built. `wrap`: steps down like
	 * `fit`, and a value still too wide at 13 px goes back to its own size on
	 * two rows at a group boundary (the field grows by one row at rest; focus
	 * returns to one row).
	 */
	export type IbanRestFit = 'fit' | 'fade' | 'wrap';
	export const IBAN_REST_FIT: IbanRestFit = 'fit';
	/**
	 * The hero size joins the step-down at rest (recommended:
	 * a hero IBAN is one value and must never read worse than the default
	 * size). `false`: the hero keeps its clamp and fades its tail.
	 */
	export const IBAN_HERO_REST_FIT = true;
	import type { ProblemLook } from '../smart-field/problem-look.js';
	import type { FieldWidth } from '../_shared/control-size.js';
	import type { Snippet } from 'svelte';
	import type { FullAutoFill, HTMLInputAttributes } from 'svelte/elements';
	import type {
		FieldCharge,
		RefusalMode,
		SmartFieldMessages,
		SmartFieldState,
		TimingOptions
	} from '../smart-field/index.js';
	import type { ResolveBank } from './bank-lookup.js';
	import type { IbanDoubtCharge, IbanParsed } from './iban.js';
	import type { IbanMessages } from './iban-messages.js';

	/** What a Verification of Payee check answers (no data in v1). */
	export interface PayeeCheck {
		result: 'match' | 'close' | 'no-match' | 'unavailable';
		suggestedName?: string;
	}
	export type VerifyPayee = (iban: string, name: string, signal: AbortSignal) => Promise<PayeeCheck>;

	export interface IbanFieldProps {
		id: string;
		/** Form name, on the visible input (password managers, no-JS). */
		name?: string;
		/** `$bindable`: the raw IBAN (`DE89370400440532013000`); while not valid, the raw text so far. */
		value?: string;
		required?: boolean;
		/** What an empty press says under this field, in the form's own words ("How much was it?"). Default: the shared sentence, `smartFieldMessages.required`. */
		requiredMessage?: string;
		disabled?: boolean;
		readonly?: boolean;
		/** Server / form error: shown at once, gone on the next edit. */
		error?: string;
		/** `default` is a regular form field; `hero` makes it taller, in line with a hero amount beside it. */
		size?: 'default' | 'hero';
		/**
		 * Caps the field's width by its content type; default `full` (the column's
		 * width). Never narrower than a 22-character IBAN in its groups, unless the
		 * column is.
		 */
		width?: FieldWidth;
		/**
		 * A long IBAN at rest: `fit` steps down to show whole, `fade` fades its tail, `wrap` steps down then takes two rows (default `IBAN_REST_FIT`).
		 * @studio
		 */
		restFit?: IbanRestFit;
		/**
		 * The hero size joins the rest-fit. Default `IBAN_HERO_REST_FIT`.
		 * @studio
		 */
		heroRestFit?: boolean;
		/** An example value for an empty field, shown only when no structural ghost is drawn; the label names the field. */
		placeholder?: string;
		enterkeyhint?: HTMLInputAttributes['enterkeyhint'];
		/**
		 * `off` by default and on purpose: HTML has no IBAN token, so a browser
		 * could only offer its own field history, and an account number
		 * remembered on a shared Verein device is the wrong default.
		 */
		autocomplete?: FullAutoFill;
		describedBy?: string;
		invalid?: boolean;
		/** Standalone only (inside a FieldGroup, the group's hint). */
		hint?: string;
		/** The hint stays while the field shows an error, which then stands below it: for a hint that says how to fill the field in. Inside a FieldGroup, the group's. Default: what `AuroraRoot keepHint` says, else the error takes its place. */
		keepHint?: boolean;
		/** Names the field when it stands on its own, outside a FieldGroup. */
		label?: string;
		/**
		 * A quiet icon before the number, for a form whose fields all lead with
		 * one (an affix: hidden from assistive tech).
		 */
		lead?: Snippet;
		/**
		 * The assumed country: a structural ghost or a prefill. null = none.
		 * @studio
		 */
		defaultCountry?: string | null;
		/**
		 * `ghost` (default) or `prefill`. Init-only: the prefill is written once, at mount.
		 * @studio
		 */
		countryMode?: 'ghost' | 'prefill';
		/** Allowed countries (policy: a verdict with a sentence, never a refused key). Default: the whole registry. */
		countries?: readonly string[];
		/**
		 * Bank name (and BIC) for a complete bank code. Product data; core has
		 * none. Reactive: a resolver passed later (a lazily loaded bank file)
		 * takes over and asks again for the code already typed.
		 */
		resolveBank?: ResolveBank;
		/**
		 * On (default): the number pad while the country's BBAN is all digits,
		 * plus a quiet `ABC` key on touch screens for a country change. `false`
		 * keeps the text keyboard throughout.
		 */
		numericKeypad?: boolean;
		/**
		 * The structural ghost's slot glyphs. `dots` (default): a
		 * middle dot per place at the digit advance, the assumed country drawn one
		 * ink step stronger. `tracking`: the old letter N at −0.095em (lab veto option).
		 */
		ghostStyle?: 'dots' | 'tracking';
		/** The space between the groups of four drawn a little tighter (−0.12em). Default `false`: the plain word space. */
		tightGroups?: boolean;
		/**
		 * What the action shows beside a value with a question (default `IBAN_DOUBT_LOOK`).
		 * @studio
		 */
		doubtCharge?: IbanDoubtCharge;
		/** OCR repair of O → 0, I/l → 1 on paste (later scope; off in v1). */
		ocr?: boolean;
		/** Verification of Payee: the account holder's name to check (reserved; no data in v1). */
		holderName?: string;
		/**
		 * Verification of Payee: runs once the IBAN is valid and `holderName` is
		 * set. Never blocks: `close` (a nudge) and `no-match` (a warning) turn
		 * the line and the status into a question, never a success; `match`
		 * confirms it.
		 */
		verifyPayee?: VerifyPayee;
		/**
		 * Rows the line reserves (SmartField `lineRows`). A one-value step whose
		 * action sits right under the field passes 2 at phone width, so the
		 * checksum and SEPA sentences never move the button.
		 */
		lineRows?: number;
		/**
		 * Where the field's charge is drawn: `ring` (default), `edge`, `ring+edge` or `none`.
		 * @studio
		 */
		fieldCharge?: FieldCharge;
		/**
		 * How an impossible character is refused: `escalate` (default), `pop` or `tint`.
		 * @studio
		 */
		refusal?: RefusalMode;
		/**
		 * How a shown problem looks. Default `PROBLEM_LOOK`.
		 * @studio
		 */
		problemLook?: ProblemLook;
		/** When problems show: after a pause or on leave (default), or on leave only (`problemAtRest: false`). */
		timing?: Partial<TimingOptions>;
		/** The field's own strings, per key; the rest come from the language of AuroraContext. */
		messages?: Partial<IbanMessages>;
		/** The foundation's shared strings (ok, required, …). */
		fieldMessages?: Partial<SmartFieldMessages>;
		/** Called whenever the field's state changes: its value, what the engine made of it and any problem. */
		onstate?: (s: SmartFieldState<IbanParsed>) => void;
		/**
		 * A stored IBAN nobody has edited wears the check and “Looks good.”
		 * (default). Off: no check and no verdict until the person edits it,
		 * and none again once the page puts the stored one back; the hint (why
		 * the field is there) stays under it, as it does for a read-only IBAN.
		 * An edit dialog or a settings page. What the bank answers about the
		 * holder (`verifyPayee`) is news and still shows.
		 */
		seededCheck?: boolean;
		/** Bindable: the input element. */
		input?: HTMLInputElement;
		class?: string;
		'data-testid'?: string;
	}

	/**
	 * Laid-out widths of the dots' probe strings, per font and text, shared by
	 * every IbanField on the page (see the dots' tracking effect). A plain
	 * cache, never read reactively.
	 */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a measurement cache, not state
	const IBAN_WIDTHS = new Map<string, number>();
</script>

<script lang="ts">
	import { useMessages } from '../_shared/aurora-context.js';
	/**
	 * IbanField — the IBAN field of Aurora core. A thin layer on
	 * SmartField: the IBAN mask (refusal by position, groups of four, the
	 * caret in raw space, paste that finds the IBAN), the verdict, the line
	 * and the bank that recognises itself. Domain-free: which countries are
	 * allowed and who knows bank names come in as props.
	 *
	 * The moments: an empty field shows `DENN NNNN …` as structure, the first
	 * digit adopts DE („DE ergänzt."), a first letter starts another country;
	 * the line counts down („Deutschland: noch 18 Stellen."), turns into the
	 * bank's name once the bank code stands, and into the check when the
	 * value is right. A complete but wrong IBAN drains its charge and shows a
	 * quiet `?`; the sentence comes at rest or on leave and, when the bank
	 * code is unknown, underlines the groups to look at. It never proposes a
	 * different account. On a touch screen the number pad opens; the ABC key
	 * switches to letters for another country, and once that country's code
	 * stands the keyboard goes back to digits by itself.
	 */
	import { onMount, untrack } from 'svelte';
	import {
		SmartField,
		keepFocus,
		REFUSAL_LINE_MS,
		type Mask,
		type Note,
		type SmartFieldApi,
		type SmartMark,
		type Validation
	} from '../smart-field/index.js';
	import { applyWhole } from '../smart-field/edit-model.js';
	import { createBankLookup } from './bank-lookup.js';
	import {
		IBAN_GROUP,
		IBAN_KEYS,
		ibanCharge,
		IBAN_DOUBT_LOOK,
		ibanGhostRest,
		ibanLine,
		ibanMask,
		ibanPendingMask,
		ibanRegistryReady,
		loadIbanRegistry,
		mod97,
		ibanSlots,
		ibanSpec,
		ibanVerdict,
		reasonText,
		type BankLookup
	} from './iban.js';
	import { ibanMessages } from './iban-messages.js';

	let {
		id,
		name = 'iban',
		value = $bindable(''),
		required = false,
		requiredMessage,
		disabled = false,
		readonly = false,
		error,
		size = 'default',
		width,
		restFit = IBAN_REST_FIT,
		heroRestFit = IBAN_HERO_REST_FIT,
		placeholder,
		enterkeyhint,
		autocomplete = 'off',
		describedBy,
		invalid = false,
		hint,
		keepHint,
		label,
		defaultCountry = 'DE',
		countryMode = 'ghost',
		countries,
		resolveBank,
		numericKeypad = true,
		tightGroups = false,
		doubtCharge = IBAN_DOUBT_LOOK,
		ghostStyle = 'dots',
		ocr = false,
		holderName,
		verifyPayee,
		lineRows,
		fieldCharge,
		refusal,
		problemLook,
		timing,
		messages,
		fieldMessages,
		onstate,
		seededCheck = true,
		input = $bindable(),
		lead: leadIcon,
		class: className,
		'data-testid': testId
	}: IbanFieldProps = $props();

	/** `seededCheck` is off and the value stands as the page handed it. */
	let stored = $state(true);
	const quietStored = $derived(!seededCheck && stored);
	const m = useMessages(ibanMessages, () => messages);

	// The country the field supplied (adopted from the ghost, or prefilled):
	// it counts as nothing typed (the honesty rule). Set by the mask inside
	// the edit, so the very first validation already leaves it out.
	// svelte-ignore state_referenced_locally
	const prefill = countryMode === 'prefill' && !value && defaultCountry ? defaultCountry : null;
	let supplied = $state<string | null>(prefill);
	// The country already said (announced once per country).
	let saidCountry = '';
	if (prefill) value = prefill;

	let raw = $state(prefill ?? '');
	let bank = $state<BankLookup>({ status: 'idle' });
	// svelte-ignore state_referenced_locally
	let lookupFor = resolveBank;
	// svelte-ignore state_referenced_locally
	let lookup = createBankLookup(resolveBank, (s) => (bank = s));
	$effect(() => {
		const next = resolveBank;
		untrack(() => {
			if (next === lookupFor) return;
			lookup.dispose();
			lookupFor = next;
			bank = { status: 'idle' };
			lookup = createBankLookup(next, (s) => (bank = s));
			lookup.update(raw);
		});
	});

	// A character typed one past the end while the checksum fails: the
	// value it was refused on gets its checksum sentence without waiting for
	// rest or leave, right after the refusal's own line („Eine Stelle zu viel").
	let extraOn: string | null = null;
	let urgent = $state<string | null>(null);
	/** The value that holds digits the mask read from look-alike letters (owner decision, 12.10). */
	let readValue: string | null = null;
	/** What was read, for that value's sentence. */
	let readNote = '';
	/** Raw indices of the characters that were read as digits (underlined while that value stands). */
	let readAt: number[] = [];
	let urgentTimer: ReturnType<typeof setTimeout> | undefined;

	// The registry is a lazy chunk (iban.ts): until it is there the field runs
	// the stand-in mask (groups of four, nothing refused) and says nothing
	// about the value; when it lands, mask and verdict are read again.
	let registryReady = $state(ibanRegistryReady());
	const real = $derived(
		!registryReady
			? null
			: ibanMask({
			defaultCountry,
			countryMode,
			ocr,
			messages: () => m,
			onadopt: (cc) => {
				supplied = cc;
				// The adoption note carries the country's length: one utterance,
				// not „DE ergänzt." and then „Deutschland: IBAN mit 22 Stellen."
				saidCountry = cc;
			},
			// A paste or composition with look-alikes read as digits: that very value
			// is unusual (a „?" and „stimmt's?") until the person edits it.
			onread: (r, text, at) => {
				readValue = r;
				readNote = text;
				readAt = at;
			},
			onrestart: () => (supplied = null),
			// Restart only over a country the person did not type, or over a
			// selection (a whole IBAN retyped over the old one).
			restart: (r) =>
				(supplied !== null && r === supplied) ||
				(!!input && input.selectionStart !== input.selectionEnd)
			})
	);
	/**
	 * A stored value the registry's mask would change (a digit start, a sign
	 * no IBAN holds) stays as the server sent it, and its verdict says what is
	 * wrong, until the person's first edit. That already held when the
	 * registry landed after mount (onMount below); a field mounted once the
	 * registry was in ran the seed through the strict mask and showed an empty
	 * field instead (a capture caught it): saved, the IBAN was gone.
	 */
	// svelte-ignore state_referenced_locally
	let keepSeed = $state(!!value && registryReady && seedChanges(value));
	function seedChanges(v: string): boolean {
		const strict = ibanMask({ defaultCountry, countryMode, ocr });
		return applyWhole(strict, '', v).raw !== applyWhole(ibanPendingMask(), '', v).raw;
	}
	let mounted = false;
	const seed = value ?? '';
	/** The text on its way into the field, as it was before any mask read it. */
	let incoming = '';
	const base = $derived(!real || keepSeed ? ibanPendingMask() : real);
	const mask: Mask = $derived({
		...base,
		normalize(text) {
			incoming = text;
			return base.normalize(text);
		},
		accept(r, at, chars, kind) {
			// The stored value put in whole again (the form was reset, the page took an
			// edit back) stays as it was at mount; any other edit judges by the registry.
			if (real && kind === 'replace' && r === '' && seed && incoming === seed && seedChanges(seed)) {
				keepSeed = true;
				chars = ibanPendingMask().normalize(seed).raw;
			} else if (keepSeed && mounted) keepSeed = false;
			// Any further edit clears the reading; the mask sets it again if this one reads too.
			const kept = { readValue, readNote, readAt };
			readValue = null;
			const a = (keepSeed || !real ? base : real).accept(r, at, chars, kind);
			// …but only an edit that happens: a refused key or paste leaves the value,
			// so its question („?", „stimmt's?") and its underlines stay with it, never
			// a green check beside amber marks.
			if (a.refused && !a.insert && !a.replace && readValue === null) {
				({ readValue, readNote, readAt } = kept);
			}
			if (a.refused?.key === IBAN_KEYS.extraChar && extraOn !== r) {
				extraOn = r;
				clearTimeout(urgentTimer);
				urgentTimer = setTimeout(() => (urgent = r), REFUSAL_LINE_MS);
			}
			return a;
		},
		// Asked after `accept`: a stored value put in whole again is not cut to its country's length.
		limit: (r) => (keepSeed ? null : (base.limit?.(r) ?? null))
	});

	// Values seen while a supplied country stood in front, so undo/redo of the
	// same value keeps it supplied (progress is the same for the same value).
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping only, never rendered
	const suppliedSeen = new Map<string, string>();
	const suppliedLen = (r: string) =>
		supplied && r.startsWith(supplied) ? supplied.length : (suppliedSeen.get(r)?.length ?? 0);

	// ── Verification of Payee (reserved) ───────────────────────────────────
	let payee = $state<{ key: string; check: PayeeCheck } | null>(null);
	let payeeCtrl: AbortController | null = null;
	let payeeKey = '';
	let validIban: string | null = null;
	function checkPayee() {
		const who = holderName?.trim() ?? '';
		const key = validIban && who && verifyPayee ? `${validIban}|${who}` : '';
		if (key === payeeKey) return;
		payeeKey = key;
		payeeCtrl?.abort();
		payeeCtrl = null;
		payee = null;
		if (!key || !validIban || !verifyPayee) return;
		const ctrl = new AbortController();
		payeeCtrl = ctrl;
		verifyPayee(validIban, who, ctrl.signal).then(
			(check) => {
				if (!ctrl.signal.aborted) payee = { key, check };
			},
			() => {}
		);
	}
	function payeeText(c: PayeeCheck): string | undefined {
		if (c.result === 'match') return m.vopMatch;
		if (c.result === 'no-match') return m.vopNoMatch;
		if (c.result === 'close' && c.suggestedName) return m.vopClose(c.suggestedName);
		return undefined;
	}

	/** The last countdown sentence, held while a complete value waits for its bank. */
	let lastCount: string | null = null;

	/** What holds without the registry (ISO 13616): the shape, 15 to 34 characters, and the checksum. */
	const checksumHolds = (r: string) => /^[A-Z]{2}\d{2}[A-Z\d]{11,30}$/.test(r) && mod97(r) === 1;

	function validate(r: string): Validation<IbanParsed> {
		// Without the registry the checksum and `countries` decide whether the
		// value can be sent, so a stored IBAN never holds a form while the chunk
		// is on its way, nor a typed one where it never arrives. The field shows
		// and says nothing about it (`check` is off, `announce` is silence).
		if (!registryReady)
			return {
				verdict: !r
					? 'empty'
					: checksumHolds(r) && (!countries || countries.includes(r.slice(0, 2)))
						? 'valid'
						: 'partial',
				progress: Number.NaN,
				announce: ''
			};
		const s0 = ibanVerdict(r, { countries, supplied: suppliedLen(r), bank });
		// Digits the mask read from look-alike letters: unusual, not valid, until an edit.
		const read = readValue === r && s0.verdict === 'valid';
		const s = read ? { ...s0, verdict: 'unusual' as const } : s0;
		const bankName = bank.status === 'found' ? bank.name : null;
		const vop = payee && s.verdict === 'valid' ? payeeText(payee.check) : undefined;
		// A payee doubt is a question, never an all-clear: the value stays
		// usable (VoP is a third party's heuristic, it never blocks), but the
		// line takes the doubt's tone and the status the quiet „?".
		const doubt = !!vop && payee?.check.result !== 'match';
		// The bank lookup is running, or about to (the validation runs before
		// the lookup sees the new code): the answer comes with ONE sentence.
		const waiting =
			s.verdict === 'valid' &&
			(bank.status === 'pending' || (bank.status === 'idle' && !!resolveBank && !!s.bankCode));
		const held = waiting || s.verdict === 'unusual';
		if (s.verdict === 'partial' || s.verdict === 'empty') lastCount = ibanLine(m, s, bankName);
		return {
			verdict: s.verdict,
			// A complete value whose checksum fails drains toward 0 (never toward
			// full), so a wrong IBAN never looks complete.
			progress: s.verdict === 'invalid' ? 0 : s.progress,
			canonical: s.verdict === 'valid' || s.verdict === 'unusual' ? r : undefined,
			parsed: s.parsed && doubt ? { ...s.parsed, payee: payee!.check.result as 'close' | 'no-match' } : s.parsed,
			problem: s.reason
				? reasonText(m, s.reason)
				: s.verdict === 'partial' && r.length === 1
					? m.countryIncomplete
					: undefined,
			// A country outside the policy is said at once, and so is the
			// checksum after a refused extra character.
			problemNow:
				s.reason?.key === 'countryNotAllowed' || (s.verdict === 'invalid' && urgent === r),
			confirmation: waiting
				? undefined
				: s.verdict === 'valid'
					? // Read-only: the bank is information; a bare „Passt.“ would be a
						// verdict on a value nobody can change, so the hint stays. The
						// same for a stored value nobody edited (seededCheck off): the
						// hint says why the field is there, a verdict is news only
						// after an edit.
						(vop ?? (readonly && !bankName ? undefined : quietStored ? undefined : m.valid(bankName)))
					: s.verdict === 'unusual'
						? read
							? readNote
							: m.unknownBank
						: undefined,
			// The line names the bank; the reader hears that the IBAN itself is right.
			// A paste can land valid before the bank answers. Then the check says
			// nothing yet (announce '' is silence; the line counts as progress),
			// and ONE sentence comes with the answer: „IBAN passt, Commerzbank.",
			// or „IBAN passt." when the lookup knows nothing.
			announce: waiting
				? ''
				: s.verdict === 'valid' && !doubt
					? vop
						? `${m.ok(bankName)} ${vop}`
						: m.ok(bankName)
					: undefined,
			// A payee doubt is a question (close) or a warning (no-match), never green.
			confirmationTone: doubt
				? payee?.check.result === 'no-match'
					? 'warn'
					: 'nudge'
				: undefined,
			// Never „Passt." before the lookup settles: while it runs,
			// and for an unusual value until its own sentence arrives, the line
			// keeps the last countdown voice.
			progressText: held
				? (lastCount ?? undefined)
				: // A stored value nobody edited (seededCheck off) says nothing on
					// focus either: „Passt." replaced the env note on the Verein page
					// the moment the field was focused.
					s.verdict === 'valid' && quietStored
					? undefined
					: (ibanLine(m, s, bankName) ?? undefined)
		};
	}

	// ── the structural ghost ──────────────────────────────────────────────
	const ghostCountry = $derived(
		raw.length >= 2 ? raw.slice(0, 2) : raw.length === 0 ? defaultCountry : null
	);
	// The registry is not reactive state: read `registryReady` so the ghost
	// and the keyboard follow once the lazy chunk lands.
	const ghostFull = $derived(
		registryReady && ghostCountry ? ibanGhostRest(raw, ghostCountry) : ''
	);
	// dots: the assumed country (only while the field is empty) is drawn by a
	// pseudo-element at normal tracking; the places are middle dots whose
	// tracking makes each exactly one digit wide.
	const dotsMode = $derived(ghostStyle === 'dots');
	const lead = $derived(
		dotsMode && raw.length === 0 && ghostCountry && ghostFull.startsWith(ghostCountry)
			? ghostCountry
			: ''
	);
	/** The shell's own width rule (FIELD_SHELL_CLASS) with a floor: `--iban-floor`, below. */
	const KNOB_WIDTH = 'w-[min(100%,max(var(--au-field-width,100%),var(--iban-floor)))]';
	const slotGlyphs = (t: string) => t.replace(/[NAX]/g, '\u00B7');
	// The whole structure, always: where it does not fit (a phone with the ABC
	// key at rest, 320 px) SmartField clips it under its edge fade
	// (`data-ghost-clip`), so the field still says „more places follow". A
	// baseline ellipsis after a row of middle dots read as a glyph of its own
	// and shortened the IBAN the ghost stands for.
	let inputW = $state(0);
	let fontKey = $state('');
	/** Faces this field asked the page to load before measuring (once each). */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping, not state
	const faceAsked = new Set<string>();
	/** Faces that did not load: measured in what the page has, uncached. */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping, not state
	const faceGaveUp = new Set<string>();
	/** Bumped once the dots' tracking is set, so the rest-fit sees the ghost's real width. */
	let dotsTick = $state(0);
	/**
	 * Bumped once a rest-fit pass has set the value's size: the edge fade
	 * measures again. A pass that landed after the fade's own late measure
	 * left a value that fits faded, as if it ran past the edge (a specimen
	 * page's rest look under load).
	 */
	let fitTick = $state(0);
	const ghost = $derived.by(() => {
		const full = lead ? ghostFull.slice(lead.length) : ghostFull;
		return dotsMode ? slotGlyphs(full) : full;
	});
	/** The pitch of the ghost's dots inside a group, as a share of a digit's advance. */
	const DOT_PITCH = 0.78;

	// A value that does not fit at rest (320 px, blurred) is cut by the field's
	// edge: fade that edge, so it reads as „more follows" and not as a shorter
	// number.
	$effect(() => {
		void raw;
		void inputW;
		void fontKey;
		void dotsTick;
		void fitTick;
		const on = focusedNow;
		const el = input;
		const shell = el?.closest<HTMLElement>('.smart-shell');
		if (!el || !shell || typeof requestAnimationFrame === 'undefined') return;
		const measure = () =>
			shell.toggleAttribute(
				'data-iban-clip',
				document.activeElement !== el && el.scrollWidth > el.clientWidth + 1
			);
		void on;
		const id = requestAnimationFrame(measure);
		// WebKit settles the blurred scroll position a beat later.
		const late = setTimeout(measure, 250);
		// One pending blur re-measure at a time, cleared with the effect: a
		// timer outliving the field would read a torn-down document.
		let afterBlur: ReturnType<typeof setTimeout> | undefined;
		const onBlur = () => {
			clearTimeout(afterBlur);
			afterBlur = setTimeout(measure, 250);
		};
		const onFocus = () => shell.removeAttribute('data-iban-clip');
		el.addEventListener('blur', onBlur);
		el.addEventListener('focus', onFocus);
		return () => {
			cancelAnimationFrame(id);
			clearTimeout(late);
			clearTimeout(afterBlur);
			el.removeEventListener('blur', onBlur);
			el.removeEventListener('focus', onFocus);
		};
	});

	// The dots' tracking (the pitch minus the dot's advance), the group gap and the lead,
	// handed to the CSS on the shell; measured in the field's own font.
	$effect(() => {
		void fontKey;
		void inputW;
		void ghost;
		const el = input;
		const shell = el?.closest<HTMLElement>('.smart-shell');
		if (!el || !shell || typeof document === 'undefined') return;
		if (!dotsMode) {
			shell.style.removeProperty('--iban-dot-ls');
			shell.style.removeProperty('--iban-lead');
			return;
		}
		// Measured in the DOM, not on a canvas: the canvas ignores the field's
		// font features and is off by a third of a pixel per place. Each
		// reading is a forced layout, and a page of IBAN stills (the Handbuch
		// page holds dozens) re-laid itself out five times per field, about 9 s
		// of blocked main thread: the widths are cached per font and text.
		const cs = getComputedStyle(el);
		const font = `${fontOf(cs)}|${cs.fontFeatureSettings}|${cs.fontVariationSettings}`;
		// Before the field's own face is in, a width is the fallback's and is
		// thrown away a moment later: ask for the face and measure once it
		// arrives (or failed, then in what the page has). The page may still
		// be loading other faces for seconds; what counts is this one, by its
		// first family: a metric fallback face (local()) never reports loaded.
		const face = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily.split(',')[0]}`;
		const faceIn = document.fonts?.check(face) ?? true;
		if (!faceIn && !faceGaveUp.has(face)) {
			if (!faceAsked.has(face)) {
				faceAsked.add(face);
				void document.fonts.load(face).finally(() => {
					if (!document.fonts.check(face)) faceGaveUp.add(face);
					fontKey = `face ${face}`;
				});
			}
			return;
		}
		let probe: HTMLSpanElement | null = null;
		const width = (text: string, wordSpacing = '0px'): number => {
			const key = `${font}|${wordSpacing}|${text}`;
			const known = IBAN_WIDTHS.get(key);
			if (known !== undefined) return known;
			if (!probe) {
				probe = document.createElement('span');
				probe.setAttribute('aria-hidden', 'true');
				probe.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:${fontOf(cs)};font-feature-settings:${cs.fontFeatureSettings};letter-spacing:0`;
				shell.appendChild(probe);
			}
			probe.style.wordSpacing = wordSpacing;
			probe.textContent = text;
			const w = probe.getBoundingClientRect().width;
			// A face that never loaded is measured each time, never kept.
			if (faceIn) IBAN_WIDTHS.set(key, w);
			return w;
		};
		const digit = width('0'.repeat(20)) / 20;
		const dot = width('\u00B7'.repeat(20)) / 20;
		// The value the ghost stands for, as the input draws it (its own
		// word-spacing), and the lead and a bare space at no tracking: the
		// group gap is solved against these, not assumed (the empty
		// hero ran 20 % wider than the typed IBAN).
		const leadW = lead ? width(lead) : 0;
		const space = width(' '.repeat(20)) / 20;
		// Derived, not measured per text: the ghost is tabular digits and spaces
		// after the lead, so its value's width is the units' sum. Measuring each
		// new ghost text forced a layout on every key (232 ms INP at
		// 4x CPU while typing an IBAN); the units are cached per font.
		const spaceWs = width(' '.repeat(20), cs.wordSpacing) / 20;
		const valueW =
			leadW +
			(ghost.match(/\u00B7/g) ?? []).length * digit +
			(ghost.match(/ /g) ?? []).length * spaceWs;
		(probe as HTMLSpanElement | null)?.remove();
		if (digit > 0 && dot > 0) {
			// Groups of four show as groups: the dots of a group sit
			// closer than a digit's pitch, and the group gap takes up the slack, so
			// the whole ghost is still exactly as wide as the value it stands for.
			const pitch = digit * DOT_PITCH;
			let ls = pitch - dot;
			const dots = (ghost.match(/\u00B7/g) ?? []).length;
			const gaps = (ghost.match(/ /g) ?? []).length;
			// Every glyph of the ghost (dots and spaces) carries `ls`; the lead
			// carries none. What is left of the value's width is the gaps' share.
			let ws = gaps > 0 ? (valueW - leadW - dots * (dot + ls) - gaps * (space + ls)) / gaps : 0;
			// Wider than the field (a phone with the ABC key beside it): the
			// structure tightens before anything is cut, the group gaps first,
			// then the dots' pitch, so every group still shows (at 390 the
			// focused ghost lost its last group under the key). Below these
			// floors the field's edge fade takes over.
			const over = valueW - textRoom(el) + 2;
			if (over > 0 && gaps > 0) {
				const gapFloor = digit * 0.45 - space - ls;
				const fromGaps = Math.min(over, Math.max(0, (ws - gapFloor) * gaps));
				ws -= fromGaps / gaps;
				const lsFloor = digit * 0.55 - dot;
				const rest = over - fromGaps;
				if (rest > 0 && dots + gaps > 0) {
					const fromDots = Math.min(rest, Math.max(0, (ls - lsFloor) * (dots + gaps)));
					ls -= fromDots / (dots + gaps);
				}
			}
			// In em, so the dots step with the rest-fit's size (an empty hero at
			// 320 kept its 16 px tracking and showed 14 of 20 dots: r4 IBAN).
			const em = parseFloat(cs.fontSize) || 16;
			shell.style.setProperty('--iban-dot-ls', `${(ls / em).toFixed(4)}em`);
			shell.style.setProperty('--iban-dot-ws', `${(ws / em).toFixed(4)}em`);
			shell.style.setProperty('--iban-dot-shift', `${(((digit - dot) / 2 + 1) / em).toFixed(4)}em`);
		}
		if (lead) shell.style.setProperty('--iban-lead', `"${lead}"`);
		else shell.style.removeProperty('--iban-lead');
		// The ghost's width changed: the rest-fit measures again.
		untrack(() => dotsTick++);
	});

	// ── where to look: an unknown bank code with a failing checksum ─────────
	let problemShown = $state(false);
	let focusedNow = $state(false);

	// ── a value too long for the field (320 px) is cut at a whole group ─────
	// The shell scrolls a value that does not fit to its end while the caret
	// is there. The window would start mid-group („704 0044 …") and the value
	// reads like a different number. A little trailing room in the input
	// makes the scroll end start exactly at a group.
	$effect(() => {
		void raw;
		void inputW;
		void fontKey;
		const on = focusedNow;
		const el = input;
		if (!el || typeof requestAnimationFrame === 'undefined') return;
		const id = requestAnimationFrame(() => alignToGroup(el, on));
		return () => cancelAnimationFrame(id);
	});
	/**
	 * The input's font as a shorthand. `getComputedStyle().font` is empty
	 * whenever a longhand has no shorthand form (tabular-nums does), so a
	 * probe set from it measured in the body's 14 px.
	 */
	const fontOf = (cs: CSSStyleDeclaration) =>
		`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} / ${cs.lineHeight} ${cs.fontFamily}`;
	let mirror: HTMLSpanElement | null = null;
	/** Laid-out width of `t` in the input's own type (a hidden mirror, so tabular figures and word-spacing are exact). */
	function laidOut(el: HTMLInputElement, t: string): number {
		if (!mirror) {
			mirror = document.createElement('span');
			mirror.setAttribute('aria-hidden', 'true');
			mirror.style.cssText =
				'position:absolute;visibility:hidden;white-space:pre;left:-9999px;top:0;pointer-events:none';
			document.body.appendChild(mirror);
		}
		const cs = getComputedStyle(el);
		mirror.style.font = fontOf(cs);
		mirror.style.fontVariantNumeric = cs.fontVariantNumeric;
		mirror.style.fontFeatureSettings = cs.fontFeatureSettings;
		mirror.style.wordSpacing = cs.wordSpacing;
		mirror.style.letterSpacing = cs.letterSpacing;
		mirror.textContent = t;
		return mirror.getBoundingClientRect().width;
	}
	/** The input's own padding: it reaches over the frame's (smart-field.css). */
	function padsOf(el: HTMLInputElement): { start: number; end: number } {
		const cs = getComputedStyle(el);
		return { start: parseFloat(cs.paddingLeft) || 0, end: parseFloat(cs.paddingRight) || 0 };
	}
	/** The room of the value inside the input. */
	function textRoom(el: HTMLInputElement): number {
		const pad = padsOf(el);
		return el.clientWidth - pad.start - pad.end;
	}
	function alignToGroup(el: HTMLInputElement, on: boolean) {
		el.style.paddingRight = '';
		const text = el.value;
		const atEnd = el.selectionStart === text.length && el.selectionEnd === text.length;
		if (!on || !atEnd || !text) return;
		const needed = el.scrollWidth - el.clientWidth;
		if (needed <= 0.5) return;
		// The scrolled value fades in over its first 1.25rem (smart-field.css,
		// [data-scrolled]): the group starts just past the fade, never under it
		// („₀110").
		const fade = 1.25 * parseFloat(getComputedStyle(document.documentElement).fontSize || '16');
		let g = -1;
		for (let i = text.indexOf(' '); i >= 0; i = text.indexOf(' ', i + 1)) {
			const off = laidOut(el, text.slice(0, i + 1)) - fade;
			if (off >= needed) {
				g = off;
				break;
			}
		}
		if (g < 0) return;
		el.style.paddingRight = `${g - needed + padsOf(el).end}px`;
		el.scrollLeft = el.scrollWidth;
	}
	const marks = $derived.by<SmartMark[]>(() => {
		// Where look-alike letters were read as digits: the sentence points somewhere.
		const reads: SmartMark[] =
			readValue !== null && readValue === raw
				? readAt.filter((p) => p < raw.length).map((p) => ({ from: p, to: p + 1, tone: 'warn' as const }))
				: [];
		if (!problemShown && urgent !== raw) return reads;
		const s = ibanVerdict(raw, { countries, bank });
		if (s.reason?.key !== 'checksumBank') return reads;
		const groups = s.reason.groups;
		if (!groups.length) return reads;
		const from = Math.min(...groups) * IBAN_GROUP;
		const to = (Math.max(...groups) + 1) * IBAN_GROUP;
		return [...reads, { from, to, tone: 'warn' }];
	});

	// ── keyboard ───────────────────────────────────────────────────
	let letters = $state(false);
	const digitsOnly = $derived.by(() => {
		if (!registryReady) return false;
		const cc = raw.length >= 2 ? raw.slice(0, 2) : raw.length === 0 ? defaultCountry : null;
		const slots = cc ? ibanSlots(cc) : null;
		return !!slots && !/[ac]/.test(slots.slice(4));
	});
	const inputmode = $derived<HTMLInputAttributes['inputmode']>(
		numericKeypad && !letters && digitsOnly ? 'numeric' : 'text'
	);
	// The key is for choosing a country, so it stands only while the country
	// is still open (empty or a bare code); once the digits come it steps
	// aside and the IBAN gets its width back (a DE IBAN fits a 390 px phone).
	// Only while the field is focused: at rest an unexplained „ABC" sat in an
	// empty optional field; the keyboard it switches exists only then.
	const keyShown = $derived(
		numericKeypad &&
			focusedNow &&
			!disabled &&
			!readonly &&
			(letters || (raw.length <= 2 && digitsOnly))
	);

	// ── announcements, the lookup, the adopted-only revert ─────────────────
	let field = $state<SmartFieldApi>();
	function handleNotes(notes: Note[]): Note[] {
		return notes.map((n) => {
			if (n.key !== IBAN_KEYS.adopted || !supplied) return n;
			const spec = ibanSpec(supplied);
			return spec ? { ...n, text: m.adoptedCountry(spec.code, spec.length) } : n;
		});
	}
	let saidBank = '';
	/** The field's verdict right now, for the `current` checks of queued announcements. */
	let verdictNow = '';
	/** The value is a prefill or autofill nobody has edited yet. */
	let quietNow = true;
	function handleState(s: SmartFieldState<IbanParsed>) {
		// Runs inside SmartField's state effect: nothing read here may become
		// its dependency, or writing it back would loop.
		untrack(() => {
			// `canonical` is the raw IBAN in every verdict (this field's canonical
			// form IS its raw), and it is there before `bind:this` is.
			const r = s.canonical;
			const before = raw;
			raw = r;
			verdictNow = s.verdict;
			quietNow = s.quiet;
			lookup.update(r);
			if (supplied && r.startsWith(supplied) && r.length > supplied.length) suppliedSeen.set(r, supplied);
			else if (!supplied && suppliedSeen.has(r)) supplied = suppliedSeen.get(r)!;
			if (r.length < 2) supplied = null;
			if (extraOn !== null && extraOn !== r) {
				extraOn = null;
				urgent = null;
				clearTimeout(urgentTimer);
			}
			problemShown = !!s.shown;
			focusedNow = s.focused;
			const spec = r.length >= 2 ? ibanSpec(r.slice(0, 2)) : null;
			if (spec && spec.code !== saidCountry && s.focused) {
				saidCountry = spec.code;
				// A paste that lands a whole value is told by its verdict, and a
				// country outside the policy by its problem: never invite the
				// person to type 22 more characters into a refused country.
				// A supplied country (prefill, adoption) is not news: the adoption
				// note already carries the length, and an untouched prefill says nothing.
				const refused = !!countries && !countries.includes(spec.code);
				if (r.length < spec.length && !refused && !supplied)
					{
					const cc = spec.code;
					field?.say(m.countryAnnounce(cc, spec.length), () => raw.startsWith(cc));
				}
			} else if (!spec) saidCountry = '';
			// The keyboard follows the structure: a country typed on the letter
			// keyboard whose account part is all digits goes back to the number pad.
			if (letters && before.length < 2 && r.length === 2 && spec) {
				const slots = ibanSlots(spec.code);
				if (slots && !/[ac]/.test(slots.slice(4))) letters = false;
			}
			if (bank.status === 'found' && bank.name !== saidBank && s.verdict === 'partial') {
				saidBank = bank.name;
				// Dropped when the bank is no longer the one found, the value is gone or the
				// verdict left „partial“ before it is due (a clear, the valid utterance that
				// already names the bank). Typing on with the same bank keeps it true.
				const name = bank.name;
				field?.say(m.bankRecognized(name), () => raw !== '' && verdictNow === 'partial' && bank.status === 'found' && bank.name === name);
			}
			// The valid utterance names the bank: „erkannt" must not follow it.
			else if (bank.status === 'found' && s.verdict === 'valid') saidBank = bank.name;
			// The payee check follows the IBAN's own verdict, not one its answer changed.
			validIban =
				ibanVerdict(r, { countries, supplied: suppliedLen(r), bank }).verdict === 'valid' ? r : null;
			checkPayee();
			// Only the adopted country is left: go back to rest (the ghost), post nothing.
			if (countryMode === 'ghost' && supplied && r === supplied) {
				supplied = null;
				field?.replace('');
			}
		});
		stored = !!s.stored;
		onstate?.(s);
	}

	// A changed holder name asks again (or drops a stale answer).
	$effect(() => {
		void holderName;
		untrack(checkPayee);
	});

	// focus rule (the AusIdField's): while only the prefilled country
	// stands, the caret goes after it however the field was entered (a click
	// on the D would otherwise type digits into the country); with a body, a
	// Tab's native select-all is narrowed to the body, so a keystroke never
	// wipes the country. A letter typed after a bare country still restarts it.
	// iban-rest `fit`: at rest, a value wider than the field steps down
	// (from its start, never under 13 px) until it shows whole; still too
	// wide at the floor, its tail fades (data-iban-clip). The group spaces
	// never give way: they are what makes an IBAN readable.
	// Measured again once the web font has loaded and whenever the field
	// resizes.
	$effect(() => {
		const el = input;
		const fit = (restFit === 'fit' || restFit === 'wrap') && (size === 'default' || heroRestFit);
		void raw;
		void dotsTick;
		const resting = !focusedNow;
		if (!el) return;
		const slot = el.parentElement;
		const shell = el.closest<HTMLElement>('.smart-shell');
		if (!slot || !shell) return;
		// `wrap`: the native input cannot wrap, so a quiet copy of the value
		// stands in for it at rest, on two rows (aria-hidden: the input keeps
		// its value, name and description, and sits on top for a click).
		const unwrap = () => {
			shell.removeAttribute('data-iban-wrap');
			slot.querySelector('.iban-wrapview')?.remove();
		};
		slot.style.removeProperty('font-size');
		slot.style.removeProperty('word-spacing');
		unwrap();
		if (!fit || !resting) return;
		let gone = false;
		const fitNow = () => {
			if (gone) return;
			fitOnce();
			fitTick++;
		};
		const fitOnce = () => {
			slot.style.removeProperty('font-size');
			slot.style.removeProperty('word-spacing');
			unwrap();
			el.scrollLeft = 0;
			// The empty structure steps with the value: „DE·· ···· …" promises
			// the length the typed IBAN will have, so its dots fit wherever the
			// value would (14 of 20 dots at 320).
			const ghost = slot.querySelector<HTMLElement>('[data-slot=smart-ghost]');
			const overlay = shell.querySelector<HTMLElement>('.smart-overlay');
			const pad = padsOf(el);
			const need = () =>
				Math.max(
					el.scrollWidth - pad.start - pad.end,
					ghost
						? ghost.getBoundingClientRect().right - el.getBoundingClientRect().left - pad.start
						: 0
				);
			// The value's scrollWidth is a whole pixel, so it gets one pixel of
			// slack. The ghost is a sub-pixel box drawn in the overlay, whose
			// edge can sit half a pixel inside the input's: it must end at that
			// edge, or the last dot pokes past it (1 px at 320 on CI's fonts).
			const fits = () => {
				if (el.scrollWidth > el.clientWidth + 1) return false;
				if (!ghost) return true;
				const edge =
					overlay?.getBoundingClientRect().right ??
					el.getBoundingClientRect().left + el.clientWidth - pad.end;
				return ghost.getBoundingClientRect().right <= edge + 0.01;
			};
			if (fits()) return;
			const base = parseFloat(getComputedStyle(slot).fontSize) || 16;
			// A first guess by proportion, then half-pixel steps: the group
			// spaces and the caret's room do not scale exactly with the size.
			let px = Math.max(13, Math.floor(((base * textRoom(el)) / need()) * 2) / 2);
			slot.style.fontSize = `${px}px`;
			while (px > 13 && !fits()) {
				px -= 0.5;
				slot.style.fontSize = `${px}px`;
			}
			if (restFit !== 'wrap' || el.scrollWidth <= el.clientWidth + 1) return;
			// Still too wide at the floor: its own size, two rows, split at the
			// group boundary nearest the middle.
			slot.style.removeProperty('font-size');
			const groups = el.value.split(' ');
			const cut = Math.ceil(groups.length / 2);
			const view = document.createElement('span');
			view.className = 'iban-wrapview';
			view.setAttribute('aria-hidden', 'true');
			view.textContent = `${groups.slice(0, cut).join(' ')}\n${groups.slice(cut).join(' ')}`;
			slot.append(view);
			shell.setAttribute('data-iban-wrap', '');
		};
		const frame = requestAnimationFrame(fitNow);
		void document.fonts?.ready.then(fitNow);
		let width = el.clientWidth;
		const ro =
			typeof ResizeObserver === 'undefined'
				? null
				: new ResizeObserver(() => {
						if (el.clientWidth === width) return;
						width = el.clientWidth;
						fitNow();
					});
		ro?.observe(el);
		return () => {
			gone = true;
			cancelAnimationFrame(frame);
			ro?.disconnect();
			unwrap();
		};
	});

	function handleFocus() {
		if (countryMode !== 'prefill' || !input) return;
		const el = input;
		requestAnimationFrame(() => {
			if (document.activeElement !== el) return;
			const len = el.value.length;
			if (raw.length <= 2) el.setSelectionRange(len, len);
			else if (el.selectionStart === 0 && el.selectionEnd === len) el.setSelectionRange(2, len);
		});
	}

	onMount(() => {
		mounted = true;
		if (!registryReady)
			loadIbanRegistry().then(
				() => {
					registryReady = true;
					// Text the person typed or pasted before the registry arrived is
					// read again by the real mask, as a paste: refused where it must
					// be, said once. A prefill is the server's and stays quiet (its
					// verdict is re-read with the mask anyway).
					const r = field?.getRaw() ?? '';
					if (r && !quietNow) field?.replace(r, 0, r.length, { rest: false });
				},
				// Offline or a failed chunk: the stand-in stays, a value whose checksum
				// holds can be sent, and the server checks the rest.
				() => {}
			);
		const el = input;
		const ro =
			el && typeof ResizeObserver !== 'undefined'
				? new ResizeObserver(() => (inputW = el.clientWidth))
				: null;
		if (el) {
			ro?.observe(el);
			inputW = el.clientWidth;
		}
		// Measured glyph widths change once the web font is in.
		document.fonts?.ready.then(() => (fontKey = 'ready'));
		return () => {
			mirror?.remove();
			ro?.disconnect();
			lookup.dispose();
			payeeCtrl?.abort();
			clearTimeout(urgentTimer);
		};
	});
</script>

{#snippet keySwitch()}
	<button
		type="button"
		class="iban-key hit-area"
		data-slot="iban-keyboard"
		data-letters={letters || undefined}
		use:keepFocus
		tabindex="-1"
		aria-label={letters ? `123 – ${m.keyDigits}` : `ABC – ${m.keyLetters}`}
		onclick={() => (letters = !letters)}>{letters ? '123' : 'ABC'}</button
	>
{/snippet}

<SmartField
	bind:this={field}
	bind:input
	bind:value
	{id}
	{name}
	{mask}
	{validate}
	{required}
	{requiredMessage}
	{disabled}
	{readonly}
	{error}
	{size}
	{width}
	fit={false}
	{placeholder}
	{inputmode}
	{autocomplete}
	autocapitalize="characters"
	{enterkeyhint}
	{describedBy}
	{invalid}
	{hint}
	{keepHint}
	{label}
	{seededCheck}
	{ghost}
	ghostKind="struct"
	{marks}
	resolving={bank.status === 'pending'}
	check={registryReady}
	trail={keyShown ? keySwitch : undefined}
	statusAt={keyShown ? 'inside' : 'edge'}
	lead={leadIcon}
	{lineRows}
	chargeOf={(st) => (st.stored && st.verdict === 'unusual' ? 1 : ibanCharge(st, doubtCharge))}
	{fieldCharge}
	{refusal}
	{problemLook}
	{timing}
	messages={fieldMessages}
	numeric
	class={['iban-shell', KNOB_WIDTH, tightGroups && 'iban-tight', dotsMode && 'iban-dots', className].filter(Boolean).join(' ')}
	data-testid={testId}
	onfocus={handleFocus}
	onnotes={handleNotes}
	onstate={handleState}
/>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* An IBAN is an identifier: the text-id role's figures (tabular, the
		   slashed zero, the serifed capital I and the l with a tail), so 0/O and
		   1/I/l never pass for each other. */
		:global(.iban-shell .smart-slot) {
			font-variant-numeric: tabular-nums;
			font-feature-settings: 'tnum', 'zero', 'cv05', 'cv08', 'cv11', 'calt';
		}
		/* `tightGroups`: the paper format's space, drawn a little tighter. Set on
		   the slot, so the em is the value's own size (on the shell it resolved
		   against the hero shell's 21 px and inherited as a length: a tighter gap
		   than designed). Input and overlays inherit it, so the
		   check, the ghost and the marks stay aligned. It is also the floor: no
		   width and no step-down ever draws the groups tighter. */
		:global(.smart-shell.iban-tight .smart-slot) {
			word-spacing: -0.12em;
		}
		/* The shell is the size container its value fits against: a hero IBAN is
		   one value, and it shows whole. Below the width a DE IBAN needs at
		   text-title (~380 px) the figure steps down with the field, never under
		   16 px (a phone zooms into a smaller focused input). */
		:global(.smart-shell.iban-shell) {
			container-type: inline-size;
			/* What a DE IBAN needs with its status, for a parent as wide as its content;
			   never so much that a narrow page or enlarged text scrolls sideways. */
			contain-intrinsic-inline-size: min(18rem, 100vw - 6rem);
			/* The least width `--au-field-width` can give the frame: a 22-character
			   IBAN whole at the field's own type. 27ch is its 22 characters and the
			   five spaces between the groups (a space is under half a figure, and
			   the letters are a little wider than one), with 2ch to spare for a
			   system that draws every figure on whole pixels. 3.75rem is what stands beside
			   it: the padding (2 × 0.75rem), the edge, the status (1.125rem) and the
			   two gaps before it (0.5rem each). */
			--iban-min: calc(27ch + 3.75rem + var(--_iban-lead, 0rem));
			/* As every named width, it fills a column hardly wider (fieldWidthKnob). */
			--iban-floor: max(var(--iban-min), (1.25 * var(--iban-min) - 100%) * 9999);
		}
		/* An icon before the number, and the gap after it. */
		:global(.smart-shell.iban-shell:has(> .smart-lead)) {
			--_iban-lead: 1.75rem;
		}
		/* The hero steps its figure down to 1rem before anything is cut, so its
		   floor is the same IBAN at 1rem (15.75rem) beside the hero's larger
		   status and gap (4.25rem). */
		:global(.smart-shell.iban-shell[data-size='hero']) {
			--iban-min: calc(15.75rem + 4.25rem + var(--_iban-lead, 0rem));
		}
		:global(.smart-shell.iban-shell[data-size='hero'] .smart-slot) {
			font-size: clamp(1rem, calc((100cqi - 4.25rem) / 15.2), var(--text-title));
		}
		:global(.smart-shell.iban-shell.iban-tight[data-size='hero'] .smart-slot) {
			font-size: clamp(1rem, calc((100cqi - 4.25rem) / 14.6), var(--text-title));
		}
		/* The struct ghost's slot glyphs (N, and the assumed DE) at the digits'
		   advance, so DENN NNNN … is exactly as wide as the IBAN it stands for and
		   fits wherever the value fits: Inter's N is 12.06 px at
		   16 px against a tabular digit's 10.38, the ghost 274 px against 241.
		   The group spaces keep the value's own advance (−0.12em in all): the
		   word-spacing gives back what the letter-spacing takes from a space. */
		:global(.iban-shell:not(.iban-dots) [data-slot='smart-ghost'][data-kind='struct']) {
			letter-spacing: -0.095em;
			word-spacing: -0.025em;
		}
		:global(.iban-shell:not(.iban-dots):not(.iban-tight) [data-slot='smart-ghost'][data-kind='struct']) {
			word-spacing: 0.095em;
		}
		/* A field of a 320 px phone is short of a whole DE IBAN at 16 px. The
		   groups take the tighter gap there: at rest the value steps down less to
		   show whole, and with the caret at its end less of its start is out of
		   view (12 px in a field of 288, where it was 22). */
		@container (max-width: 16.75rem) {
			:global(.smart-shell.iban-shell:not([data-size='hero']) .smart-slot) {
				word-spacing: -0.12em;
			}
			:global(.iban-shell:not(.iban-dots, .iban-tight, [data-size='hero']) [data-slot='smart-ghost'][data-kind='struct']) {
				word-spacing: -0.025em;
			}
		}
		/* Dots: a middle dot per place, drawn in groups of four
		   closer together than the digits, the group gap taking up the difference, so
		   the ghost is as wide as the value it stands for. */
		:global(.iban-shell.iban-dots [data-slot='smart-ghost'][data-kind='struct']) {
			letter-spacing: var(--iban-dot-ls, 0px);
			word-spacing: var(--iban-dot-ws, 0px);
			/* The first dot starts a little after the assumed country. */
			position: relative;
			left: var(--iban-dot-shift, 0px);
		}
		/* The assumed country, one ink step above the places, at the value's own tracking. */
		:global(.iban-shell.iban-dots [data-slot='smart-ghost'][data-kind='struct']::before) {
			content: var(--iban-lead, '');
			letter-spacing: 0;
			color: var(--ink-700);
			position: relative;
			left: calc(var(--iban-dot-shift, 0px) * -1);
		}
	}

	@layer utilities {
		/* iban-rest `wrap`: at rest a value too wide at 13 px stands on two rows.
		   The shell grows by a row (the field canon's 44 px is the one-row height);
		   the input stays on top, invisible, so a click or a tap focuses it, and
		   focus brings the one-row value back. The overlays (ghost, marks) belong
		   to the one-row value and step back with it. The height overrides the
		   shell's own h-11 (FIELD_HEIGHT), so this rule sits in `utilities` with a
		   heavier selector (packages/svelte/src/lib/styles/layers.ts). */
		:global(.smart-shell.iban-shell[data-iban-wrap]) {
			height: auto;
			padding-block: 0.375rem;
		}
	}

	@layer aurora.components {
		:global(.iban-shell[data-iban-wrap] .smart-slot) {
			align-self: center;
		}
		:global(.iban-shell[data-iban-wrap] [data-slot='smart-input']) {
			position: absolute;
			inset: 0;
			opacity: 0;
		}
		:global(.iban-shell[data-iban-wrap] .smart-overlay) {
			visibility: hidden;
		}
		:global(.iban-wrapview) {
			display: block;
			white-space: pre-line;
			line-height: 1.4;
			color: var(--ink-900);
			pointer-events: none;
		}
		/* The blurred value runs past the edge: fade it out instead of cutting a glyph.
		   One class heavier than smart-field.css's scrolled-value mask, so this
		   fade wins where both apply. */
		:global(.smart-shell.iban-shell[data-iban-clip] [data-slot='smart-input']) {
			mask-image: linear-gradient(to right, #000 calc(100% - 1.75rem - var(--_reach-end)), transparent calc(100% - var(--_reach-end)));
			-webkit-mask-image: linear-gradient(to right, #000 calc(100% - 1.75rem - var(--_reach-end)), transparent calc(100% - var(--_reach-end)));
		}
		.iban-key {
			font: inherit;
			font-size: var(--text-meta);
			font-weight: 600;
			letter-spacing: 0.04em;
			word-spacing: normal;
			color: var(--ink-700);
			padding: 0.25rem 0.5rem;
			border-radius: var(--radius-inner);
			/* The well, opaque in both modes (the Opaque State Rule). */
			background: var(--secondary);
			position: relative;
			transition:
				color var(--dur-instant) var(--ease-out),
				background-color var(--dur-instant) var(--ease-out);
		}
	}

	@layer utilities {
		/* 44 px hit area without growing the row. The hit-area utility draws its
		   own ::after under a coarse pointer; this box is the key's on every
		   pointer, so it sits in `utilities` with a heavier selector. */
		.iban-key::after {
			content: '';
			position: absolute;
			inset: 50% auto auto 50%;
			width: max(100%, 44px);
			height: 44px;
			translate: -50% -50%;
		}
	}

	@layer aurora.components {
		.iban-key:active,
		.iban-key[data-letters] {
			color: var(--ink-900);
			background: color-mix(in oklab, var(--ink-900) 12%, var(--secondary));
		}
		/* A keyboard switch only means something where a soft keyboard opens. */
		@media (hover: hover) and (pointer: fine) {
			:global(.iban-shell [data-slot='smart-trail']:has(> .iban-key)) {
				display: none;
			}
			/* So the focused, empty field keeps the box it has at rest. */
			:global(.iban-shell[data-trail]:not([data-lead])) {
				--_reach-start: var(--_reach);
			}
			:global(.iban-shell[data-trail][data-status='none']) {
				--_reach-end: var(--_reach);
			}
		}
		/* A Handbuch still of the touch moment shows the key on any pointer. */
		:global([data-iban-touch] .iban-shell [data-slot='smart-trail']:has(> .iban-key)) {
			display: inline-flex;
		}
		:global([data-iban-touch] .iban-shell[data-trail]) {
			--_reach-start: 0px;
			--_reach-end: 0px;
		}
	}
</style>
