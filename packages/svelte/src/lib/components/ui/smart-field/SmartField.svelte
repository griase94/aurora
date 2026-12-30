<script lang="ts" module>
	import { BROWSER, DEV } from 'esm-env';
	import type { Snippet } from 'svelte';
	import type { FullAutoFill, HTMLInputAttributes } from 'svelte/elements';
	import type { FieldWidth } from '../_shared/control-size.js';
	import type { Mask, Note } from './edit-model.js';
	import type { TimingOptions, Verdict, StatusMark, LineVoice } from './timing.js';
	import type { SmartFieldMessages } from './messages.js';

	/** What a field's pure validator says about a raw value. */
	export interface Validation<V = unknown> {
		verdict: Verdict;
		/** 0..1 honest progress, NaN when nothing can be counted. */
		progress?: number;
		/** The canonical value (valid / unusual): what is posted and emitted. */
		canonical?: string;
		/** What is posted and emitted while there is no canonical value. Default: the text as typed. */
		draft?: string;
		parsed?: V | null;
		/** The problem sentence, shown when timing says a problem shows. */
		problem?: string;
		/** The problem's short form, for a line too narrow for it (short first, then grow). */
		problemShort?: string;
		/** Rank 5: a confirmation / async result (“Sparkasse München”, “Mon, Mar 15”). */
		confirmation?: string;
		/** The confirmation's short form, for a narrow line. */
		confirmationShort?: string;
		/** Rank 6: progress while typing („DE: noch 18 Stellen"). */
		progressText?: string;
		/** The progress text is the field's payoff (a live sum): one ink step and weight up. */
		progressEmphasis?: boolean;
		/** The suggestion on offer; `confident` enables the soft stop. */
		suggestion?: {
			kind: 'ghost' | 'chip' | 'list';
			value: string;
			confident: boolean;
			/** The value is wrong and this only offers the fix: a shown problem (warn edge, aria-invalid, submit guard), not a question. */
			blocking?: boolean;
		} | null;
		/**
		 * Show `problem` AT ONCE, even while typing (warn tone), instead of at
		 * rest / on leave. For a definitive policy verdict the person must see
		 * before typing on (IBAN "country not allowed" after the second letter).
		 * aria-invalid follows for an invalid or malformed verdict; a partial
		 * countdown waits for leave or submit.
		 */
		problemNow?: boolean;
		/**
		 * The value cannot grow any further (a six-digit voucher at six digits):
		 * it blooms at once instead of after a pause. For a field without a Mask;
		 * a Mask says the same through `closure`.
		 */
		closed?: boolean;
		/**
		 * Spoken INSTEAD of the visible confirmation (or of „Passt." when there is
		 * none) when the value becomes right: the line may say „Commerzbank" while
		 * a screen reader hears „IBAN passt, Commerzbank." An empty string is
		 * silence: the field says it itself (a paste spoken once, through `say`).
		 */
		announce?: string;
		/**
		 * The confirmation's tone (default success; an `unusual` value's hint is
		 * nudge). nudge / warn: a sentence that is not an all-clear („Name und
		 * IBAN passen laut Bank nicht zusammen") — the status shows the quiet „?",
		 * never the green check beside it. `idle`: a fact about the value (how
		 * long a meeting lasts), in quiet ink beside the check.
		 */
		confirmationTone?: 'success' | 'idle' | 'nudge' | 'warn';
	}

	/** A raw range the overlay underlines (IBAN: the groups a failed checksum suspects). */
	export interface SmartMark {
		from: number;
		to: number;
		tone: 'warn';
	}

	/** Emitted through `onstate` (mirrors Stripe's change event). */
	export interface SmartFieldState<V = unknown> {
		verdict: Verdict;
		progress: number;
		parsed: V | null;
		canonical: string;
		shown: { key: string; tone: 'warn' | 'critical'; text: string } | null;
		/**
		 * What the line says right now, by voice, without a refusal that is
		 * only the moment's (a key the mask turned away). A form that repeats
		 * the field elsewhere (an ErrorSummary row) reads it so both say the
		 * same words in the same state: the countdown („Deutschland: noch 14
		 * Stellen.") while a problem is forgiven under an edit, the problem's
		 * sentence once it shows again. A chip's text is empty: its
		 * value is `suggestion`.
		 */
		line: { voice: LineVoice; text: string } | null;
		/**
		 * The field marks itself invalid right now (aria-invalid, and under the
		 * red look its red edge and icon). False while an edit forgives a shown
		 * problem: a form repeating the field's word says it in a neutral tone then.
		 */
		invalid: boolean;
		dirty: boolean;
		touched: boolean;
		focused: boolean;
		status: StatusMark | 'spin' | 'alert';
		suggestion: Validation['suggestion'];
		/**
		 * The submit guard held this field's submit once for its confident
		 * suggestion: relabel the action (“Send anyway”). Cleared by the next edit.
		 */
		softStopped: boolean;
		/**
		 * A refusal reason holds the line right now (“Two decimals only: a
		 * cent is a cent.”), for its hold time. A composing field that offers its
		 * own line voice (MoneyField's “+ Amount”) steps aside while it does: the
		 * reason is why the key did nothing.
		 */
		refusing: boolean;
		/**
		 * A problem the person ASKED for is showing: `leave` or `submit` (null
		 * otherwise, also for a problem at rest). A field that offers its chip only
		 * when unfocused keeps it while this is set (the guard focuses the field).
		 */
		asked: 'leave' | 'submit' | null;
		/**
		 * The value's last change did not come from the person (a prefill, a
		 * browser restore, an autofill): show completion without its moment
		 * (Button `chargeQuiet={state.quiet}`).
		 */
		quiet: boolean;
		/**
		 * The field was handed this value, nobody has edited it since, and
		 * `seededCheck` is off: the field neither confirms it nor asks about it.
		 * `verdict` and `suggestion` still say what it thinks of the value; a
		 * charge counts a value that can be sent as done.
		 */
		stored?: boolean;
	}

	/**
	 * What `bind:this` gives a composing field. Type the binding with this
	 * (`let field = $state<SmartFieldApi>()`): the generic component's own
	 * instance type does not widen across `V`.
	 */
	export interface SmartFieldApi {
		/** Put the caret in the field, at the end. */
		focus(): void;
		/**
		 * Take a suggestion: replaces raw a..b (default: all) as ONE undo step.
		 * `roll: true` rolls the replaced characters into place ("accepted
		 * correction": only the changed characters move, 200 ms; a 120 ms
		 * crossfade under reduced motion). Pass the MINIMAL range, so
		 * `replace("ai", 5, 7, { roll: true })` rolls only "ai". Skipped when
		 * the overlay cannot be trusted (overflow, scrolled, composing).
		 * Taking a suggestion counts as rest (`timing.acceptIsRest`, default
		 * on): an open value blooms at once. Pass `rest: false` for a replace
		 * that is not a decision (undoing a taken chip, stepping, restoring).
		 */
		replace(text: string, a?: number, b?: number, opts?: { roll?: boolean; rest?: boolean | 'quiet' }): void;
		/** Refuse something the mask could not, with the gesture and the line. */
		refuseNow(glyph: string, text: string): void;
		/** The current raw value. */
		getRaw(): string;
		/**
		 * Rewrite the text as a prefill: no undo step (the history is cleared,
		 * since the old text may mean something else now), nothing said, no
		 * take. `value` follows the new text, with no `onValueChange`. For a
		 * host whose format changed under the field (a locale) or whose value
		 * was set from outside. `keep`: the same value in another spelling, so
		 * it stays whose it was, with its check.
		 */
		reseed(text: string, options?: { keep?: boolean }): void;
		/**
		 * What the field says from here on is spoken, as after an edit of its own: another field is about
		 * to change what this one thinks of its value.
		 */
		wake(): void;
		/** Speak through the field's throttled polite channel. */
		say(text: string, current?: () => boolean): void;
		/**
		 * The server's word and a held submit step back, as at an edit: for a host that
		 * answers an act of the person's without changing the text (a paste that asks).
		 */
		dismissError(): void;
	}

	/** Where "loads up" lives inside the field (IN-foundation-charge: C = ring, D = edge). */
	/** Combinable (owner decision, 08.10): the ring in the status slot, the bottom edge, both, or none. */
	export type FieldCharge = 'ring' | 'edge' | 'ring+edge' | 'none';
	/** How a field says no: `tint` (the affix tints), `pop` (the glyph pops, the affix stays ink), `escalate` (tint and pop, a wiggle on a repeat). */
	export type RefusalMode = 'tint' | 'pop' | 'escalate';

	export interface SmartFieldProps<V = unknown> {
		id: string;
		/** Form name, always on the visible input, so autofill, password managers and a no-JS post see it. */
		name?: string;
		/**
		 * How the value is typed and shown. Optional: without one the field takes
		 * any text as typed (`plainMask`): pass only `validate` (and `refuse`) to
		 * get the ring, the check, the charge, the line and the guard.
		 */
		mask?: Mask;
		/** Per-character refusal with its reason (shown, spoken, with the gesture), on any mask. */
		refuse?: Refuse;
		/**
		 * A paste with characters the `refuse` rule refuses: `drop` (default)
		 * keeps what fits, `stop` cuts at the first one. A Mask's own `accept`
		 * decides for its own refusals (the Mask paste contract, Handbuch 03).
		 */
		refusePaste?: PasteRefusal;
		/**
		 * Reads the raw value into a verdict (empty, partial, valid, unusual,
		 * invalid) with its progress and the line's words; called on every edit.
		 */
		validate: (raw: string) => Validation<V>;
		/** `$bindable`: canonical when valid/unusual, else the raw text; never '' while text exists. */
		value?: string;
		/**
		 * Fires from the person's own edit (typing, paste, a take, the settle on
		 * leave) after `value` is written and read back, only when it changed,
		 * with the value read (the canonical value when valid or unusual, else
		 * the raw text) and the engine's reading of the text. Never for a
		 * caller's `value`, a re-seed or a re-validation.
		 */
		onValueChange?: (value: string, validation: Validation<V>) => void;
		required?: boolean;
		/** What an empty press says under this field, in the form's own words ("How much was it?"). Default: the shared sentence, `smartFieldMessages.required`. */
		requiredMessage?: string;
		disabled?: boolean;
		readonly?: boolean;
		/** Server / form error: shown at once (critical), gone on the next edit. */
		error?: string;
		/** The identity of the answer that carries `error` (`page.form` with `use:enhance`): see FieldGroup's `errorKey`. */
		errorKey?: unknown;
		/**
		 * `default`: the 44px field. `pair`: the same field grammar at the hero
		 * shell's 56px, for a field that shares a row with a hero (the date beside
		 * an amount). `hero`: the hero figure (a right-aligned amount).
		 */
		size?: 'default' | 'pair' | 'hero';
		/** Caps the field's width by its content type; default `full` (the column's width). */
		width?: FieldWidth;
		/**
		 * `hero` only: the value shows whole. When it is wider than the field (a
		 * phone, 200 % text) the hero's type steps down with its lead, never
		 * under 1rem, before anything is clipped. A wrapper that sizes its own
		 * figure (IbanField, MoneyField, DateField's hero) passes `false`.
		 */
		fit?: boolean;
		/**
		 * How a shown problem looks. Defaults to
		 * `PROBLEM_LOOK`; set it only to show the options side by side.
		 * @studio
		 */
		problemLook?: ProblemLook;
		/**
		 * A definitive verdict the field finds by itself marks the field invalid
		 * only once the person leaves it; while focused it shows in the
		 * not-yet-invalid look (amber under the red `PROBLEM_LOOK`). The server's word
		 * and a refused submit are never held. For a field's own specimen knob
		 * (EmailField's `asciiTone` `leave`).
		 * @studio
		 */
		invalidOnLeave?: boolean;
		/** An example value for an empty field, for instance `2026 0718`; the label names the field. */
		placeholder?: string;
		inputmode?: HTMLInputAttributes['inputmode'];
		autocomplete?: FullAutoFill;
		autocapitalize?: 'off' | 'none' | 'characters' | 'words' | 'sentences' | 'on';
		enterkeyhint?: HTMLInputAttributes['enterkeyhint'];
		/** From FieldGroup's snippet. */
		describedBy?: string;
		/** From FieldGroup's snippet (its `error` is set). */
		invalid?: boolean;
		/** Static hint, only when the field stands alone (inside a FieldGroup, the group's hint). */
		hint?: string;
		/** The hint stays while the field shows an error, which then stands below it: for a hint that says how to fill the field in. Inside a FieldGroup, the group's. Default: what `AuroraRoot keepHint` says, else the error takes its place. */
		keepHint?: boolean;
		/** The field's name for gaps and "suggestion below" (default: the text of its `<label>`). */
		label?: string;
		/** A fixed affix before the value (`AUS-`, a sign). Never part of the value. It is where the refusal tint plays. */
		lead?: Snippet | string;
		/**
		 * The lead holds a control (the hero date's calendar trigger): it stays
		 * in the accessibility tree. Default false: a lead is an affix the
		 * value already says, hidden from assistive tech.
		 */
		leadInteractive?: boolean;
		/** Unit, clear button, in-field keys (use `keepFocus` on buttons). */
		trail?: Snippet;
		/**
		 * Where the status sits beside a `trail`:
		 * `edge` (default): the status is the trailing edge, its slot
		 * reserved there while the trail stands; `inside`: the trail keeps the edge, the status sits
		 * just inside it and takes no room while it shows nothing; `badge`: the
		 * status stands in the place of the trail's glyph while it shows.
		 * Without a trail an empty status takes no room, so the input reaches
		 * the field's edge as a plain one does. `inside` then keeps the status at
		 * the edge too, and `badge` takes the lead's place (the date's figure,
		 * whose calendar leads), or keeps the edge when there is no lead either.
		 * @studio
		 */
		statusAt?: 'edge' | 'inside' | 'badge';
		/**
		 * A value the field was handed (a prefill, a stored value) wears the
		 * quiet check at rest. Off: the field says nothing about it, neither
		 * the check nor a question on an unusual value, until the person edits
		 * it. A value that cannot be sent is still a problem. An autofill is
		 * the person's; text the browser puts back (Back) counts as handed.
		 */
		seededCheck?: boolean;
		/** Completion drawn right after the text; `→` / End accept it (fine pointers). */
		ghost?: string;
		/** `struct`: a structural placeholder (decorative, lighter). */
		ghostKind?: 'completion' | 'struct';
		/**
		 * `struct` ghost that is a trailing adornment (a unit or currency after the
		 * value): once the field holds text, the ghost counts toward the fit, so the
		 * value fits only while text + ghost fit and `data-fits` clears the frame the
		 * adornment would clip (the field then moves it to the edge). Off: a long
		 * structural placeholder never decides the fit and runs out under a fade.
		 */
		ghostInFit?: boolean;
		/** Called when the person accepts the ghost completion. */
		onghostaccept?: () => void;
		/** Esc in the field; return true when it was used (a ghost dismissed). */
		onescape?: () => boolean;
		/** A suggestion for the line (a SmartSuggestion); a refusal and a shown problem rank above it. */
		suggestion?: Snippet;
		/** `rest` (default): at rest or after leave, per timing; `now`: at once (completion chip mirroring a ghost). */
		suggestionWhen?: 'now' | 'rest';
		/** What the reader hears when the suggestion appears. */
		suggestionAnnounce?: string;
		/**
		 * What the field's description reads while the suggestion shows. Default:
		 * `suggestionAnnounce`, else the line's text with each button as its words.
		 * An action that is not news (“+ Amount”) passes what is (the live sum, or
		 * nothing), so it never stands in for the hint it replaced.
		 */
		suggestionDescribe?: string;
		/** The first submit with a confident, unanswered suggestion stops once and keeps focus in the field. */
		softStop?: boolean;
		/**
		 * An answer is under way: a spinner after 300 ms. A value that is right on its own keeps its
		 * check until then; where the answer decides whether it is right, pass `check={!resolving}` too.
		 */
		resolving?: boolean;
		/** Where the field shows how far it has got: `ring` in the status slot, `edge` along the bottom edge, `ring+edge` both, `none` nowhere. */
		fieldCharge?: FieldCharge;
		/**
		 * Keep the in-field ring at rest and show the product `chargeOf` (a budget
		 * ring that stays at 0.50 with `check={false}`). Needs a ring in
		 * `fieldCharge` and a `chargeOf`; without `ringAtRest` the ring is the
		 * typing-only ring. Explicit on purpose: spelling out the default
		 * `fieldCharge` never changes behaviour.
		 */
		ringAtRest?: boolean;
		/**
		 * The field's own action charge for `<Button chargeFor={id}>` (0..1):
		 * e.g. an email typo question caps at .75. Default: 1 when valid, 0 when
		 * wrong or empty, the honest progress on the way.
		 */
		chargeOf?: (s: SmartFieldState<V>) => number;
		/** How the field says no: `tint` tints the affix, `pop` pops the glyph and leaves the affix ink, `escalate` does both and adds a wiggle on a repeat. */
		refusal?: RefusalMode;
		/** When problems show: after a short pause (default) or on leave only (`problemAtRest: false`). */
		timing?: Partial<TimingOptions>;
		/** Message overrides for this field, merged over the defaults of its message pack. */
		messages?: Partial<SmartFieldMessages>;
		/** Called whenever the field's state changes: its value, what the engine made of it and any problem. */
		onstate?: (s: SmartFieldState<V>) => void;
		/** Called on a key press inside the field. */
		onkeydown?: (e: KeyboardEvent) => void;
		/**
		 * A host's own undo step, consulted before the field's history on every
		 * ⌘Z / Ctrl+Z / redo key (and the browser's historyUndo/historyRedo).
		 * Return true when the host undid (or redid) something itself, e.g. a
		 * suggestion taken into another field: the field's own history is then
		 * left alone, so a take is exactly one undo step.
		 */
		onhistory?: (dir: 'undo' | 'redo') => boolean;
		/** Called when the field takes focus. */
		onfocus?: () => void;
		/** Called when focus leaves the field. */
		onleave?: () => void;
		/**
		 * Every note an edit produced (a paste was cut, a comma became a dot, a
		 * town came with a pasted postcode). Return the ones the line should
		 * show; default: all. A note key shows once until the field is left.
		 */
		onnotes?: (notes: Note[]) => Note[];
		/** Tabular figures on one ruler (amounts, dates; an IBAN adds the ID role's slashed zero itself). */
		numeric?: boolean;
		/**
		 * `false`: the field never shows or speaks a check (an amount is not
		 * "right" in a way the person can see; its moment is the result).
		 * The status slot stays for the spinner and the ring.
		 */
		check?: boolean;
		/** Underlines in the overlay, raw indices (hidden when the overlay cannot be trusted). */
		marks?: SmartMark[];
		/**
		 * Rows the line reserves (default 1, one chip row), so typing never moves
		 * what is below. A one-value step whose sentences need two lines at 390 px
		 * reserves 2. A longer sentence first shows its short form, then grows
		 * by the rows it needs.
		 */
		lineRows?: number;
		/**
		 * Rendered right after the line (quick chips: “Today”, “Yesterday”), so it
		 * follows the line in tab order. Inside a FieldGroup the group renders it.
		 */
		afterLine?: Snippet;
		/**
		 * What the line shows while nothing is said (a date field's quick picks).
		 * Beside a hint or after a problem it stands in a row of its own under
		 * the line. Inside a FieldGroup the group places it.
		 */
		atRest?: Snippet;
		/** Bindable: the input element. */
		input?: HTMLInputElement;
		/** Bindable: the input element, by the name every component has for it; `null` while there is none. */
		ref?: HTMLInputElement | null;
		/**
		 * More attributes for the input, on the server too: `aria-label`, `title`, a
		 * test id. What the field sets itself wins. `onkeydown`, `onfocus`, `onblur`
		 * and `onscroll` run before the field's own; a prevented `onkeydown` keeps the
		 * key from the ghost and from the `onkeydown` prop.
		 */
		inputProps?: Omit<HTMLInputAttributes, 'value' | 'type' | 'class' | 'id' | 'name' | 'size'>;
		class?: string;
		'data-testid'?: string;
	}
</script>

<script lang="ts" generics="V = unknown">
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	import { onFormReset } from '../_shared/form-reset.js';
	/**
	 * SmartField — the shell every smart input is built from. A field (email, IBAN, amount, date, postcode) brings a `Mask`
	 * (what the value IS) and a `validate` (what it says about a value); this
	 * shell does everything else the same way for all of them:
	 *
	 *  - the edit engine: structure forms itself, the caret never jumps, paste
	 *    and dictation are normalised, impossible characters are refused;
	 *  - the refusal gesture: `tint` tints the affix, `pop` pops the refused
	 *    glyph at the caret (the affix stays ink), `escalate` (default) does
	 *    both and adds a 2 px wiggle on a repeat within 2 s;
	 *  - the timing: never scold while typing, hold before bloom, punish late,
	 *    forgive fast;
	 *  - the status: a progress ring that fills while typing and blooms into
	 *    the check (field charge C, default), a quiet `?` for a closed value
	 *    that is complete but wrong, a spinner that never flashes;
	 *  - the ONE line: writes into the surrounding FieldGroup's line, or its
	 *    own when standing alone; announcements are polite and throttled;
	 *  - forms: the payload through `formdata`, the submit guard, native
	 *    validity mirrored for `:invalid` consumers.
	 */
	import { accessibleLabelText } from './label-text.js';
	import { onMount, tick, untrack } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import { PROBLEM_LOOK, problemTone, type ProblemLook } from './problem-look.js';
	import { cn } from '../../../utils.js';
	import { announce } from '../../../a11y/announce.js';
	import { refuse as refuseAction, createRefusalMemory } from '../../../motion/refuse.js';
	import { FIELD_SHELL_CLASS } from '../field-class/index.js';
	import { fieldWidthKnob } from '../_shared/control-size.js';
	import { registerChargeSource } from '../button/charge-source.js';
	import FieldLine from '../field-group/FieldLine.svelte';
	import { getFieldLineHost, restContent, restPlace, type FieldLineContent } from '../field-group/field-line.js';
	import { createRestRow } from '../field-group/rest-row.svelte.js';
	import { applyWhole, type EditResult, type Refusal } from './edit-model.js';
	import { plainMask, withRefuse, type PasteRefusal, type Refuse } from './plain-mask.js';
	import { attachMask, type EditMeta, type MaskBinding } from './bind-input.js';
	import {
		createAnnounceGate,
		ANNOUNCE_WINDOW_MS,
		initialTiming,
		isBlocking,
		lineFor,
		monotonicProgress,
		reduceTiming,
		shouldAnnounce,
		viewTiming,
		wakeAt,
		REFUSAL_LINE_MS,
		SPINNER_DELAY_MS,
		type LineChoice,
		type Snapshot,
		type TimingState
	} from './timing.js';
	import { smartSubmitGuard, type SmartGuard } from './submit-guard.js';
	import { getSmartStill, STILL_PAUSE_MS } from './still.js';
	import FieldLock from '../_shared/FieldLock.svelte';
	import { readonlyPointer } from './readonly-focus.js';
	import { attachFormData } from './form-data.js';
	import { smartFieldMessages } from './messages.js';
	import './smart-field.css';

	let {
		id,
		name,
		mask: maskProp,
		refuse,
		refusePaste,
		validate,
		value = $bindable(''),
		onValueChange,
		required = false,
		requiredMessage,
		disabled = false,
		readonly = false,
		error,
		errorKey,
		size = 'default',
		width,
		fit = true,
		placeholder,
		inputmode = 'text',
		// `on` so the browser restores the value on back/forward (the restore
		// path reads it quietly as a prefill); fields with a token pass their own.
		autocomplete = 'on',
		autocapitalize = 'off',
		enterkeyhint,
		describedBy,
		invalid = false,
		hint,
		keepHint,
		label,
		lead,
		leadInteractive = false,
		trail,
		statusAt = 'edge',
		seededCheck = true,
		ghost = '',
		ghostKind = 'completion',
		ghostInFit = false,
		onghostaccept,
		onescape,
		suggestion,
		suggestionWhen = 'rest',
		suggestionAnnounce,
		suggestionDescribe,
		softStop = false,
		resolving = false,
		fieldCharge: fieldChargeProp,
		ringAtRest = false,
		chargeOf,
		refusal = 'escalate',
		timing: timingOpts,
		messages,
		onstate,
		onkeydown,
		onhistory,
		onfocus,
		onleave,
		onnotes,
		numeric = false,
		check = true,
		marks = [],
		lineRows = 1,
		afterLine,
		atRest,
		problemLook = PROBLEM_LOOK,
		invalidOnLeave = false,
		input = $bindable(),
		// eslint-disable-next-line no-useless-assignment -- read by the caller, through the binding
		ref = $bindable(null),
		inputProps,
		class: className,
		'data-testid': testId
	}: SmartFieldProps<V> = $props();

	const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
	const host = getFieldLineHost();
	const aurora = useAurora();
	// A docs-page still (SmartStill): the field acts focused without the
	// document's focus, and a frozen still never ends its typing pause.
	const still = getSmartStill();
	// svelte-ignore state_referenced_locally
	// A live still reaches its rest at once (the typing pause is a frame), so a
	// page never shows the moment before the one its caption names (a
	// „wrong at rest" still read the hint for 1-3 s).
	const timingInit: Partial<TimingOptions> | undefined = still?.frozen
		? { ...timingOpts, pauseMs: STILL_PAUSE_MS, bloomHoldMs: STILL_PAUSE_MS }
		: still
			? { ...timingOpts, pauseMs: 1, bloomHoldMs: 1 }
			: timingOpts;
	const m = useMessages(smartFieldMessages, () => messages);

	// ── value, seeded once from the prop (a prefill), then owned here ──────
	const mask = $derived(withRefuse(maskProp ?? plainMask, refuse, { paste: refusePaste }));
	// `value` is canonical (cents, ISO); the mask turns it back into text.
	const textOf = (v: string | undefined) => (v ? (mask.fromCanonical?.(v) ?? v) : '');
	const initial = value;
	// svelte-ignore state_referenced_locally
	const seed = applyWhole(mask, '', textOf(value));
	let raw = $state(seed.raw);
	// Plain (non-reactive) bookkeeping for the re-seed rule below.
	let lastSeed: string | undefined = value ?? '';
	let lastEmitted = value ?? '';

	const snapOf = (r: string, v: Validation<V>): Snapshot => ({
		verdict: v.verdict,
		closure: v.closed ? 'closed' : mask.closure(r),
		atRest: mask.atRest(r),
		required
	});

	// svelte-ignore state_referenced_locally
	const seedResult = validate(seed.raw);
	/** How a field starts with this text: a value is a prefill, an empty field waits. */
	const startTiming = (r: string, v: Validation<V>): TimingState =>
		r
			? reduceTiming(initialTiming(timingInit), {
					type: 'edit',
					snap: snapOf(r, v),
					source: 'prefill',
					now: 0
				})
			: initialTiming(timingInit, snapOf('', v));
	let tstate = $state<TimingState>(startTiming(seed.raw, seedResult));
	let progress = $state(seedResult.progress ?? NaN);
	let clock = $state(0);

	const result = $derived(validate(raw));
	const snap = $derived(snapOf(raw, result));
	const disp = $derived(mask.display(raw));
	const fieldCharge = $derived<FieldCharge>(fieldChargeProp ?? 'ring');
	const ringOn = $derived(fieldCharge === 'ring' || fieldCharge === 'ring+edge');
	const edgeOn = $derived(fieldCharge === 'edge' || fieldCharge === 'ring+edge');
	// A field with a product `chargeOf` and an explicit ring keeps the ring at rest.
	const persistentRing = $derived(
		ringAtRest && !!chargeOf && ringOn
	);
	const view = $derived(viewTiming(tstate, clock, { ring: ringOn }));

	// ── transient line (refusal reasons, paste notes) ──────────────────────
	let transient = $state<string | null>(null);
	let transientTimer: ReturnType<typeof setTimeout> | undefined;
	// Whether the transient line is a REFUSAL (the state says `refused`) or a
	// plain note (an adoption, a cut paste): a note is not a refusal.
	let transientRefusal = $state(false);
	/** The refusal's short form, for a line too narrow for the sentence. */
	let transientShort = $state<string | undefined>(undefined);
	/**
	 * A note about what a PASTE did to the value („Minus weggelassen", „Aus „O“
	 * haben wir eine 0 gemacht.", „3 Beträge eingefügt …"): it stays until the
	 * next edit or the leave, never cleared by a timer or by the check blooming
	 * at the pause, so it is never gone before it was read (under
	 * reduced motion the bloom once took it at once).
	 */
	let transientHeld = $state(false);
	/** The held line stays through the keys that follow (a meaning-changing refusal), not only until the next one. */
	let transientSticky = false;
	function showTransient(text: string, refusal = false, short?: string, hold = false, sticky = false) {
		transient = text;
		transientRefusal = refusal;
		transientShort = short;
		transientHeld = hold || sticky;
		transientSticky = sticky;
		clearTimeout(transientTimer);
		if (still?.frozen || hold) return;
		transientTimer = setTimeout(() => (transient = null), REFUSAL_LINE_MS);
	}

	// ── refusal gesture ─────────────────────────────────────────────────────
	const memory = createRefusalMemory();
	let tintPlay = $state(0);
	let shakeLead = $state(false);
	let pops = $state<{ id: number; glyph: string; before: string; shake: boolean; over: boolean }[]>([]);
	// An accepted correction rolling into place (display text in three parts).
	let roll = $state<{ id: number; before: string; changed: string; after: string } | null>(null);
	let rollSeq = 0;
	let rollTimer: ReturnType<typeof setTimeout> | undefined;
	let popSeq = 0;

	// ── DOM state ──────────────────────────────────────────────────────────
	let binding: MaskBinding | undefined;
	let overlay = $state<HTMLSpanElement>();
	let mounted = $state(false);
	let focused = $state(false);
	let composing = $state(false);
	let fits = $state(true);
	/** A structural ghost runs past the field's end: clip it with a fade, status at the end. */
	let ghostClip = $state(false);
	/** The value is scrolled from its start (focused, longer than the field): its leading edge fades. */
	let scrolled = $state(false);
	/** Hero: the type size (px) its value steps down to so it shows whole; null at its own size. */
	let fitPx = $state<number | null>(null);
	let fitBase = 0;
	let fitKey = '';
	let fitPasses = 0;
	let spinner = $state(false);
	let forceSuggest = $state(false);
	let errorCleared = $state<string | undefined>(undefined);
	let softStopped = $state(false);
	/** The form's submit guard, once mounted in a form. */
	let guardApi: SmartGuard | null = null;
	/** A held submit was about the value it held: a new value ends the hold and the form's relabel („Trotzdem speichern"). */
	function endHold() {
		forceSuggest = false;
		if (softStopped && input) guardApi?.lapse(input);
		softStopped = false;
	}
	/** The person did something here, even if the value did not change (a refused paste that asks). */
	let acted = $state(false);
	/** A replace() from a suggestion is running: its own sentence speaks for it. */
	let taking = false;
	let tookRaw: string | null = null;
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- timer bookkeeping, never rendered
	const popTimers = new Set<ReturnType<typeof setTimeout>>();
	const lineId = $derived(`${id}-line`);

	const gate = createAnnounceGate();
	let announceTimer: ReturnType<typeof setTimeout> | undefined;
	/**
	 * Announcement priority: a refusal (3) > a blocking problem (2) > a chip,
	 * confirmation, note or take (1) > a field's own `say()` (0). A lower one
	 * never replaces a pending higher one, and while a blocking problem shows,
	 * nothing below it is said (the length of a country we just refused would
	 * invite the person to keep typing).
	 */
	type Prio = 0 | 1 | 2 | 3;
	/** What waits for the gate's window. */
	// The scheduled speech of `pending`, so leaving the field can flush it.
	let pendingFire: (() => void) | null = null;
	let pending: { text: string; prio: Prio; o?: { current?: () => boolean; prio?: Prio } } | null = null;
	/** The latest lower message that met a pending higher one: said after it. */
	let lastSaid: { text: string; raw: string } | null = null;
	let deferred: { text: string; o: { current?: () => boolean; prio?: Prio } } | null = null;
	/** When a problem (prio 2 or more) was last spoken: the check that fixes it may cut in. */
	let problemSaidAt = -Infinity;
	/**
	 * Speak through the throttled polite channel. `current` is asked again when
	 * a postponed message is due: a sentence about a value that has changed
	 * since (a cleared IBAN, a redo) is dropped, never read late. `resolves`:
	 * the confirmation that answers a problem spoken a moment ago is said at
	 * once, not after the throttle.
	 */
	function speak(text: string, o: { current?: () => boolean; prio?: Prio; resolves?: boolean } = {}) {
		if (!text) return;
		const prio: Prio = o.prio ?? 1;
		if (prio < 2 && blockingShown()) return;
		// A lower message never replaces a pending higher one, but it is not lost
		// either: the latest one waits and is offered once the higher one is said
		// (the sum after a refusal burst, „Ort ergänzt" after sloppy typing).
		if (pending && pending.prio > prio) {
			deferred = { text, o };
			return;
		}
		// Already inside the pending (merged) utterance: it will be said; never
		// replace the merge with this one sentence alone (a burst lost reasons).
		if (pending && pending.prio >= 2 && pending.text.includes(text)) return;
		let say = text;
		// A pending refusal or blocking problem is merged, not replaced: neither
		// is ever silent.
		// Two refusals with the same reason are one sentence naming both
		// characters („‚a‘ und ‚b‘ passen nicht."), never the reason twice.
		if (pending && pending.prio >= 2 && pending.text !== text && !pending.text.includes(text))
			say = m.foldRefusals(pending.text, text) ?? `${pending.text} ${text}`;
		const resolving = !!o.resolves && now() - problemSaidAt < ANNOUNCE_WINDOW_MS && !(pending && pending.prio >= 2);
		const slot = gate.offer(say, now(), { now: resolving });
		if (!slot) return;
		if (slot.replaces) {
			clearTimeout(announceTimer);
			// A lower message that a higher one replaces is not lost: it is offered
			// after it (unless something is already waiting), and its own validity
			// check still drops it when it went stale (e.g. the Ort fill).
			if (pending && pending.prio < prio && !deferred && pending.text !== say)
				deferred = { text: pending.text, o: pending.o ?? {} };
		}
		const fire = () => {
			pending = null;
			pendingFire = null;
			if (!o.current || o.current()) {
				announce(say, { from: input, lang: m.lang });
				lastSaid = { text: say, raw };
				if (prio >= 2) problemSaidAt = now();
			}
			const d = deferred;
			deferred = null;
			// A displaced message is re-offered once; if the very same text was
			// already said for this value it is not said twice.
			if (d && !(lastSaid?.text === d.text && lastSaid.raw === raw)) speak(d.text, d.o);
		};
		const delay = Math.max(0, slot.at - now());
		if (delay === 0) fire();
		else {
			pending = { text: say, prio: Math.max(prio, pending?.prio ?? 0) as Prio, o };
			pendingFire = fire;
			announceTimer = setTimeout(fire, delay);
		}
	}
	/** A blocking problem is on the line right now (shown, or `problemNow`). */
	function blockingShown(): boolean {
		return (
			choice.voice === 'server' ||
			(choice.voice === 'problem' && (view.blocking || !!result.problemNow))
		);
	}

	/** What `value` carries for this text: the canonical value when valid or unusual, else the text. */
	const outOf = (v: Validation<V>, r: string) =>
		((v.verdict === 'valid' || v.verdict === 'unusual') && v.canonical != null ? v.canonical : v.draft) ?? r;

	function emit(v: Validation<V>, r: string) {
		const out = outOf(v, r);
		lastEmitted = out;
		// After the field's own edit only `lastEmitted` gates a re-seed: a parent
		// that sets the first value back (a form reset) is heard.
		lastSeed = undefined;
		const before = value;
		value = out;
		// A controlled caller may refuse or change the write: report what stuck.
		const after = value;
		if (after !== before) onValueChange?.(after ?? '', v);
	}

	function commit(r: EditResult, meta: EditMeta) {
		const before = raw;
		lastEditInserted = r.raw.length >= before.length && meta.kind !== 'undo' && meta.kind !== 'delete';
		raw = r.raw;
		const next = validate(r.raw);
		// Progress may only fall when the person took something away — or
		// when the value stops being valid: „max@gmial.co" was valid on the way
		// to „…gmial.con", and a full ring beside „Meintest du …?" would be a lie
		// (honesty beats monotonic, team-lead 06.10).
		const leftValid = tstate.snap.verdict === 'valid' && next.verdict !== 'valid';
		const deleted =
			r.raw.length < before.length || meta.kind === 'undo' || meta.kind === 'replace' || leftValid;
		progress = monotonicProgress(progress, next.progress ?? NaN, deleted);
		const t = now();
		clock = t;
		tstate = reduceTiming(tstate, {
			type: 'edit',
			snap: snapOf(r.raw, next),
			source: meta.source,
			now: t
		});
		// A sticky refusal (a dropped sign) outlives the keys after it, never an
		// emptied field: what it explained is gone then.
		if (!transientSticky || !r.raw) {
			transient = null;
			transientSticky = false;
		}
		// A restored or prefilled value (bfcache, back/forward, autofill) settles
		// like a left one: a restored "12,5" shows 12,50 and its charge.
		if (meta.source === 'prefill' && !focused && mask.settle) queueMicrotask(settleNow);
		dismissError();
		emit(next, r.raw);
	}

	function onRefused(r: Refusal, meta: { paste: boolean }) {
		acted = true;
		// A paste that lost several characters names the first reason and the count.
		const said = r.more ? m.refusedMore(r.text, r.more + 1) : r.text;
		const short = r.short && (r.more ? m.refusedMore(r.short, r.more + 1) : r.short);
		// A refused paste holds its reason until the next edit or the leave,
		// as a paste note does: an older note must not come back over it when
		// the refusal line times out.
		showTransient(said, true, short || undefined, meta.paste, !!r.hold);
		// A refusal is about a keystroke that really happened: later keys never
		// make it stale (only confirmations and countdowns are dropped then), so
		// it is spoken in its slot or merged into the pending utterance.
		speak(said, { prio: 3 });
		if (meta.paste) return;
		const { repeat } = memory.note(r.at, now());
		const escalate = refusal === 'escalate' && repeat;
		shakeLead = escalate;
		// Variant B (pop only) plays no lead tint beside the glyph.
		if (refusal !== 'pop') tintPlay++;
		if (refusal === 'tint' || composing || !r.glyph) return;
		const pid = ++popSeq;
		const glyph = r.glyph === ' ' ? '␣' : r.glyph;
		pops = [
			...pops.slice(-2),
			{
				id: pid,
				glyph,
				before: disp.text.slice(0, disp.toDisplay(r.at)),
				shake: escalate,
				// Existing ink after the caret (a refusal mid-value, or at a group's end):
				// the glyph rises above the text row, never over a digit.
				over: r.at < raw.length
			}
		];
		if (still?.frozen) return;
		popTimers.add(
			setTimeout(
				() => {
					pops = pops.filter((p) => p.id !== pid);
				},
				escalate ? 600 : 460
			)
		);
	}

	// "The line says so once" (doctrine 6): a note is not repeated until the
	// person leaves the field (a comma made a dot on every comma otherwise).
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping only, never rendered
	const notesSaid = new Set<string>();
	function onNotes(notes: Note[], meta: { paste: boolean }) {
		acted = true;
		// A paste is its own event: every paste says what it did (the same note
		// text again included, „Minus weggelassen"); duplicates inside ONE edit
		// are folded. Typed edits say a note once per visit (a comma made a dot
		// on every comma otherwise).
		const said = (n: Note) => `${n.key}\u0000${n.text}`;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping only, never rendered
		const inEdit = new Set<string>();
		const shown = (onnotes ? onnotes(notes) : notes).filter((n) => {
			if (!n.text || inEdit.has(said(n)) || (!meta.paste && notesSaid.has(said(n)))) return false;
			inEdit.add(said(n));
			return true;
		});
		if (!shown.length) return;
		if (!meta.paste) for (const n of shown) notesSaid.add(said(n));
		const text = shown.map((n) => n.text).join(' ');
		showTransient(text, false, undefined, meta.paste);
		speak(text);
	}

	function settleNow() {
		// Restored text the field never heard about is read first (bfcache, restore).
		binding?.resync('prefill');
		const s = mask.settle?.(raw);
		if (s === undefined || s === raw) return;
		// One undo step: ⌘Z after leave brings the unsettled value back
		// (`24,60` -> `12,50+3,20+8,90`).
		binding?.history.record({ raw, caret: raw.length }, 'replace', now());
		raw = s;
		binding?.write(s);
		const next = validate(s);
		tstate = reduceTiming(tstate, {
			type: 'edit',
			snap: snapOf(s, next),
			// Settling is no edit: the value stays whose it was (an autofill the
			// person's, one the page put back after an edit the page's).
			source:
				tstate.dirty && tstate.lastSource !== 'prefill' ? 'type' : (tstate.lastSource ?? 'prefill'),
			now: now(),
			settle: true
		});
		// The settled value supersedes any refusal line still on screen.
		transient = null;
		emit(next, s);
	}

	function onLeave() {
		// Never focused for the engine (read-only): nothing to settle or say.
		if (readonly && !focused) return;
		notesSaid.clear();
		// A refusal (burst) still waiting for its slot is said now: leaving must not
		// push it behind the result sentence.
		if (pendingFire && pending && pending.prio >= 2) {
			clearTimeout(announceTimer);
			pendingFire();
		}
		settleNow();
		// A held note or refusal lasts until the next edit OR the leave: the
		// left field speaks with its result, never a stale paste note.
		if (transientHeld) {
			transient = null;
			transientHeld = false;
			transientSticky = false;
		}
		// A left field shows the START of its value, not the caret's end (Chromium
		// keeps the scroll; WebKit resets it).
		if (input) input.scrollLeft = 0;
		focused = false;
		host?.hold(false);
		const t = now();
		clock = t;
		tstate = reduceTiming(tstate, { type: 'leave', now: t });
		onleave?.();
	}

	type OnInput<E extends Event> = E & { currentTarget: EventTarget & HTMLInputElement };

	function handleFocus(e?: OnInput<FocusEvent>) {
		if (e) inputProps?.onfocus?.(e);
		// Read-only runs no engine (readonly-edge note): a keyboard focus is
		// the native read-only field's, to read and copy the value; a pointer's
		// is given back at once (readonlyPointer).
		if (readonly) return;
		focused = true;
		host?.hold(true);
		tstate = reduceTiming(tstate, { type: 'focus', now: now() });
		onfocus?.();
	}

	function isOwn(el: Element | null): boolean {
		return el?.closest?.('[data-smart-for]')?.getAttribute('data-smart-for') === id;
	}

	function labelText(): string {
		if (label) return label;
		if (typeof document === 'undefined') return id;
		const el = document.querySelector(`label[for="${id}"]`);
		if (!el) return id;
		// The accessible text only, its parts apart („E-Mail optional").
		return accessibleLabelText(el) || id;
	}

	function handleKeydown(e: OnInput<KeyboardEvent>) {
		if (inputProps?.onkeydown) {
			inputProps.onkeydown(e);
			if (e.defaultPrevented) return;
		}
		onkeydown?.(e);
		if (e.defaultPrevented || !input) return;
		const atEnd =
			input.selectionStart === input.value.length && input.selectionEnd === input.value.length;
		if ((e.key === 'ArrowRight' || e.key === 'End') && atEnd && ghost && ghostKind === 'completion') {
			if (onghostaccept) {
				e.preventDefault();
				onghostaccept();
			}
		} else if (e.key === 'Escape' && onescape?.()) {
			e.preventDefault();
		}
	}

	function handleShellPointer(e: PointerEvent) {
		if (!input || e.target === input || disabled || readonly) return;
		if ((e.target as Element).closest('button, a, input, select, textarea')) return;
		e.preventDefault();
		input.focus();
		const end = input.value.length;
		input.setSelectionRange(end, end);
	}

	function measure() {
		if (!input || !overlay) return;
		// The value's room is the slot, which the overlay fills; the input may
		// reach on to the frame, with the frame's padding as its own.
		const room = overlay.clientWidth;
		// A structural ghost („DENN NNNN …") never decides the fit: when it is
		// longer than the field it is clipped at the end with a fade, not hidden.
		const struct =
			ghostKind === 'struct' ? overlay.querySelector<HTMLElement>('[data-slot="smart-ghost"]') : null;
		const structW = struct?.getBoundingClientRect().width ?? 0;
		const counted = ghostInFit && raw !== '' ? 0 : structW;
		fits = input.scrollLeft === 0 && overlay.scrollWidth - counted <= room + 0.5;
		ghostClip = !!struct && fits && overlay.scrollWidth > overlay.clientWidth + 0.5;
		if (!fits && focused && input.selectionEnd === input.value.length) {
			input.scrollLeft = input.scrollWidth;
		}
		scrolled = input.scrollLeft > 0.5;
		fitHero(counted);
	}

	/**
	 * Hero fit: the lead and the value scale with the type, the insets and the
	 * status do not, so one proportion finds the size at which the value just
	 * fits; a few passes settle what the em gaps add. Shrinks to the room,
	 * grows back to the hero's own size when the value gets shorter, never
	 * under the root size (a phone zooms into a smaller focused input).
	 */
	function fitHero(counted: number) {
		if (size !== 'hero' || !fit || !input || !overlay) {
			if (fitPx !== null) fitPx = null;
			return;
		}
		const shell = input.closest<HTMLElement>('.smart-shell');
		if (!shell) return;
		const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
		const fs = parseFloat(getComputedStyle(shell).fontSize);
		if (fitPx === null) fitBase = fs;
		const key = `${disp.text}|${ghost}|${shell.clientWidth}|${rootPx}`;
		if (key !== fitKey) {
			fitKey = key;
			fitPasses = 0;
		}
		if (fitPasses >= 4 || !fitBase) return;
		const lead = shell.querySelector<HTMLElement>('.smart-lead')?.getBoundingClientRect().width ?? 0;
		const need = overlay.scrollWidth - counted;
		const room = overlay.clientWidth;
		if (need <= 0) {
			if (fitPx !== null) fitPx = null;
			return;
		}
		const ideal = (fs * (room + lead)) / (need + lead);
		// Shrink exactly; grow only by a whole pixel's worth, a pixel short, so
		// the em gaps growing with it cannot tip it back over.
		const grow = need <= room + 0.5;
		if (grow && (fitPx === null || ideal - fs < 1)) return;
		let next = Math.max(rootPx, Math.min(fitBase, Math.floor((grow ? ideal - 1 : ideal) * 4) / 4));
		if (!grow) next = Math.max(rootPx, Math.min(next, fs - 0.25));
		if (Math.abs(next - fs) < 0.25) return;
		fitPasses++;
		fitPx = next >= fitBase ? null : next;
	}

	// A still (SmartStill) acts focused without the document's focus; turning
	// it off is a leave, like a Tab out.
	$effect(() => {
		if (!still || !mounted) return;
		const on = still.focused;
		untrack(() => {
			if (on && !focused) handleFocus();
			else if (!on && focused) onLeave();
		});
	});
	// svelte-ignore state_referenced_locally
	let lastErrorKey = errorKey;
	$effect(() => {
		const k = errorKey;
		untrack(() => {
			if (k === lastErrorKey) return;
			lastErrorKey = k;
			errorCleared = undefined;
		});
	});
	// The server's word re-arms whenever it changes (also through undefined):
	// a new failure is never hidden by the dismissal of an old one.
	// svelte-ignore state_referenced_locally
	let lastError = error;
	$effect(() => {
		const e = error;
		untrack(() => {
			if (e === lastError) return;
			lastError = e;
			errorCleared = undefined;
		});
	});

	// ── the line ───────────────────────────────────────────────────────────
	const serverShown = $derived(!!error && error !== errorCleared);
	// The field's own words go first, then those of the group around it.
	const emptyText = $derived(
		requiredMessage || messages?.required || host?.requiredMessage || m.required
	);
	const ownProblem = $derived(
		result.problem || (result.verdict === 'empty' && required ? emptyText : '')
	);
	// Never refused silently: a problem the person asked for (leave, submit)
	// with no sentence and no chip of its own says the generic floor.
	const fallbackProblem = $derived(
		!ownProblem && !!view.problem && view.problem !== 'rest' && !suggestion
	);
	const problemText = $derived(fallbackProblem ? m.notYet : ownProblem);
	// Judged once the field has settled: a composing field hands its chip in
	// a tick after the verdict (EmailField's blocking umlaut chip), and that
	// first frame is not a missing sentence.
	$effect(() => {
		if (!fallbackProblem || !DEV) return;
		const verdict = result.verdict;
		const t = setTimeout(() => {
			if (untrack(() => fallbackProblem))
				console.warn(
					`[SmartField #${id}] a ${verdict} value was shown as a problem without a sentence or a chip; ` +
						'said the generic "notYet". Give validate() a `problem` or pass a `suggestion`.'
				);
		}, 150);
		return () => clearTimeout(t);
	});
	/**
	 * A value the field was handed and nobody has edited since: with
	 * `seededCheck` off it is neither confirmed nor, where it is only unusual
	 * (an ending the field does not know, a likely typo), asked about.
	 */
	const stored = $derived(!seededCheck && tstate.lastSource === 'prefill');
	const storedUnasked = $derived(stored && result.verdict === 'unusual');
	// A shown problem with no sentence of its own but a suggestion (`max@gma`
	// -> „max@gmail.com") is explained by its chip: the chip shows (rank 3).
	const chipVisible = $derived(
		!readonly &&
			!!suggestion &&
			(forceSuggest ||
				(!storedUnasked &&
					(suggestionWhen === 'now' || view.suggest || (!!view.problem && !ownProblem))))
	);
	// A problem explained only by its chip („max@gma" → „max@gmail.com?") only
	// ASKS until a submit is blocked by it: the quiet „?", no amber edge and no
	// aria-invalid. A submit makes it a problem like any other.
	const askOnly = $derived(
		!!view.problem &&
			view.problem !== 'submit' &&
			!ownProblem &&
			chipVisible &&
			!serverShown &&
			!invalid &&
			!result.suggestion?.blocking
	);
	// A definitive problem on screen (a failed checksum at rest, a policy
	// verdict shown at once) is invalid for assistive tech too; a countdown
	// („noch 6") never is: it waits for leave or submit.
	// A blocking chip on a definitive verdict (an umlaut the server cannot
	// send to, with its spelling offered) is the problem's own explanation: it
	// marks the field invalid the moment it shows, so the red look
	// is true for it too.
	const definitiveShown = $derived(
		(result.verdict === 'invalid' || result.verdict === 'malformed') &&
			((!!problemText && (view.problem === 'rest' || !!result.problemNow)) ||
				(chipVisible && !!result.suggestion?.blocking))
	);
	// What the field says to assistive tech right now, and so whether
	// it wears the red edge: a definitive verdict on screen, a problem shown on
	// leave or submit, the server's word or the group's error.
	const ariaInvalidNow = $derived(
		(!readonly &&
			((view.invalid && !askOnly) || definitiveShown) &&
			!(invalidOnLeave && focused && view.problem !== 'submit')) ||
			serverShown ||
			invalid
	);
	// Read-only: the field judges nothing; only the server's or the group's word shows.
	const problemShown = $derived(
		!readonly && ((!!view.problem && !askOnly) || (!!result.problemNow && !!problemText))
	);
	// The shell's tone: the server's (or the group's) word is always critical;
	// a problem the field found takes the `PROBLEM_LOOK`.
	const shellTone = $derived<'critical' | 'warn' | undefined>(
		serverShown || invalid
			? 'critical'
			: problemShown
				? problemTone(problemLook, ariaInvalidNow)
				: undefined
	);
	// Read-only (readonly-edge note): no smart voice at all — no problem,
	// chip, refusal, progress or confirmation; only the server's word and a
	// standalone field's static hint, which are the page's, not the engine's.
	const readonlyChoice = $derived<LineChoice>(
		lineFor({
			server: serverShown ? error : null,
			problem: null,
			chip: false,
			refusal: null,
			typing: false,
			confirmation: null,
			progress: null,
			hint: host ? null : hint
		})
	);
	const choice = $derived<LineChoice>(
		readonly ? readonlyChoice : lineFor({
			server: serverShown ? error : null,
			problem: view.problem || (result.problemNow && problemText) ? problemText : null,
			chip: chipVisible,
			refusal: disabled ? null : transient,
			typing: focused && transientRefusal,
			// An unusual value's soft hint waits for rest or leave, like its chip.
			// While an answer is out (the spinner), nothing is confirmed yet.
			confirmation:
				disabled || resolving || storedUnasked
					? null
					: view.status === 'check' || (result.verdict === 'unusual' && view.suggest)
						? result.confirmation
						: null,
			// While an answer is out, the line says so (the spinner's words).
			progress: spinner ? m.checking : focused && !storedUnasked ? result.progressText : null,
			hint: host ? null : hint
		})
	);
	// The line without a refusal reason on it (a note still stands): what the ACCEPTED value says. A refusal
	// is about a key that never became part of the value, so announcements ask this
	// (what is spoken, whether it is still current), never the transient `choice`.
	const choiceBase = $derived<LineChoice>(
		readonly ? readonlyChoice : lineFor({
			server: serverShown ? error : null,
			problem: view.problem || (result.problemNow && problemText) ? problemText : null,
			chip: chipVisible,
			refusal: disabled || transientRefusal ? null : transient,
			// An unusual value's soft hint waits for rest or leave, like its chip.
			// While an answer is out (the spinner), nothing is confirmed yet.
			confirmation:
				disabled || resolving || storedUnasked
					? null
					: view.status === 'check' || (result.verdict === 'unusual' && view.suggest)
						? result.confirmation
						: null,
			// While an answer is out, the line says so (the spinner's words).
			progress: spinner ? m.checking : focused && !storedUnasked ? result.progressText : null,
			hint: host ? null : hint
		})
	);
	/** A stored value nobody has edited, shown without the check (`seededCheck` off). */
	const seededQuiet = $derived(stored && tstate.checkQuiet);
	const lineContent = $derived<FieldLineContent | null>(
		choice.voice === null
			? null
			: choice.voice === 'chip' && suggestion
				? {
						key: `chip:${result.suggestion?.value ?? ''}`,
						// A blocking chip under the amber look (an
						// address the server cannot send to) carries the line's warn icon,
						// as every other amber problem does.
						// A red field's chip row is in the problem's tone; whether its
						// lead words take the critical text is `SUGG_LEAD_ON_INVALID`
						// (SUGG_LEAD_ON_INVALID, today ink); the chips stay neutral.
						tone:
							shellTone === 'warn' && result.suggestion?.blocking
								? 'warn'
								: shellTone === 'critical'
									? 'critical'
									: 'idle',
						snippet: suggestion,
						describe: suggestionDescribe ?? suggestionAnnounce,
						lang: m.lang,
						// A question with several answers (an amount pasted ambiguously, a
						// working that does not fit one row in a narrow column) may take a
						// second row rather than be clipped; a one-row chip never grows.
						grow: true
					}
				: {
						// Keyed by VOICE: a new text in the same voice (the countdown
						// „noch 12" → „noch 11") replaces in place, never crossfades.
						key: choice.voice,
						// Only what the person asked for may grow the line while focused.
						// A note about a paste („3 Beträge eingefügt und zusammengerechnet.")
						// answers one discrete act, so it may take a second row too; a
						// refusal while typing stays clamped (the line never moves under keys).
						grow:
							choice.voice === 'server' ||
							(choice.voice === 'refusal' && !transientRefusal) ||
							(choice.voice === 'problem' && (view.problem === 'leave' || view.problem === 'submit')),
						// An unusual value's soft hint is a question („stimmt das Jahr?“),
						// not an all-clear: never success green.
						// Read-only: what the value says (a bank, a name) is information,
						// never an all-clear the person could act on.
						// A stored value that wears no check (seededCheck off) is not
						// confirmed by the field either: its echo is information in ink,
						// never green beside an empty status slot.
						tone:
							choice.voice === 'confirmation' && (readonly || seededQuiet)
								? 'idle'
								: choice.voice === 'confirmation'
								? (result.confirmationTone ?? (result.verdict === 'unusual' ? 'nudge' : 'success'))
								: choice.voice === 'problem'
									? problemTone(problemLook, ariaInvalidNow)
									: choice.tone,
						// The field draws the alert itself: the line's sentence carries none.
						fieldMark: shellTone === 'critical' && !disabled,
						lang: m.lang,
						text: choice.text,
						emphasis: (choice.voice === 'progress' && result.progressEmphasis) || undefined,
						short:
							choice.voice === 'refusal' && transientRefusal && choice.text === transient
								? transientShort
								: choice.voice === 'problem' && choice.text === problemText
									? result.problemShort
									: choice.voice === 'confirmation' && choice.text === result.confirmation
										? result.confirmationShort
										: undefined
					}
	);

	const release = host?.claim();
	$effect(() => () => {
		// Replaced while focused: no leave follows, so the line lets go here.
		if (untrack(() => focused)) host?.hold(false);
		release?.();
	});
	$effect(() => {
		host?.set(lineContent);
	});
	// At init too: the server draws the line at the height it will have.
	const reserveLine = () => {
		host?.reserve(!disabled && !readonly);
		host?.rows?.(lineRows);
	};
	reserveLine();
	$effect(reserveLine);
	$effect(() => {
		host?.after?.(afterLine ?? (host.atRest ? null : atRest) ?? null);
	});
	// At init too: the server draws the resting row with the field, so nothing
	// appears under it when the page wakes up.
	// svelte-ignore state_referenced_locally
	host?.atRest?.(atRest ?? null);
	$effect(() => {
		host?.atRest?.(atRest ?? null);
	});
	/** The resting row's place where this field renders its own line. */
	const restAt = $derived(host ? null : restPlace(lineContent, !!hint, atRest));
	const restRow = createRestRow(
		() => restAt,
		() => focused || !!hint
	);

	/**
	 * The check arrived without the person: a prefill, an autofill, a restore.
	 * A check that is quiet only because it came back quickly after one edit
	 * (hold-before-bloom hysteresis) is still the person's and is spoken.
	 */
	function quietCheck(): boolean {
		return tstate.checkQuiet && tstate.lastSource !== 'type' && tstate.lastSource !== 'paste';
	}
	let prevChoice: LineChoice | null = null;
	/** The soft stop said the chip itself (with „send again"): the line stays quiet. */
	let softStopVoice = false;
	$effect(() => {
		const c = choiceBase;
		// A `problemNow` problem is spoken like one found at rest: once per text.
		const via = view.problem ?? (result.problemNow && problemText ? 'rest' : null);
		untrack(() => {
			// A check that arrived quietly (prefill, autofill) is not news, and
			// nothing is said about a value nobody has edited yet (a prefill at
			// load is validated silently): the line still shows it.
			const quietOk =
				c.voice === 'confirmation' && (quietCheck() || taking || raw === tookRaw);
			const stopSaid = softStopVoice && c.voice === 'chip';
			if (
				(tstate.dirty || acted) &&
				c.voice !== 'refusal' &&
				!quietOk &&
				!stopSaid &&
				shouldAnnounce(prevChoice, c, via)
			) {
				let text =
					c.voice === 'chip'
						? (suggestionAnnounce ?? '')
						: c.voice === 'confirmation' && result.announce !== undefined
							? result.announce
							: c.text;
				if (c.voice === 'chip' && !focused && text) text = `${m.suggestionBelow(labelText())}: ${text}`;
				// A problem found on leave: focus is elsewhere, so the description is
				// read by nobody; it is said once, named by its field.
				else if (c.voice === 'problem' && !focused && text) text = `${labelText()}: ${text}`;
				const voice = c.voice;
				const said = c.text;
				speak(text, {
					prio: voice === 'problem' ? 2 : 1,
					current: () =>
						choiceBase.voice === voice && (voice === 'chip' ? !!suggestion : choiceBase.text === said),
					// A confirmation that answers a problem just spoken (the fixing key
					// on a field that names its result, „Gefunden: …") is said at once,
					// as the bloom's check is.
					resolves: voice === 'confirmation'
				});
			}
			prevChoice = c;
		});
	});

	// The check blooming is spoken once (the icon itself is aria-hidden). A
	// check that comes back without a bloom because it was gone only briefly
	// (valid → one Backspace → valid) is still news for the ear when the person
	// typed it: the eye sees a steady check, the reader hears it again.
	let spokenBloom = 0;
	let hadCheck = false;
	$effect(() => {
		const b = tstate.bloom;
		const on = tstate.check;
		untrack(() => {
			const back = on && !hadCheck && !quietCheck();
			hadCheck = on;
			if (b > spokenBloom || back) {
				spokenBloom = b;
				// A bloom supersedes a note, never a refusal reason: that stays 3 s or
				// until the next accepted keystroke (the smart-field spec), which
				// clears it in applyEdit. A settle that changed the value is such an edit.
				// A paste note is held too: it says what happened to the value.
				if (b > 0 && !transientRefusal && !transientHeld) transient = null;
				if (!result.confirmation && check && statusShown === 'check' && !taking && raw !== tookRaw)
					speak(result.announce ?? m.ok, { current: () => statusShown === 'check', resolves: true });
			}
		});
	});

	// ── timers ─────────────────────────────────────────────────────────────
	$effect(() => {
		const at = wakeAt(tstate);
		if (at === null) return;
		const t = setTimeout(
			() => {
				// Chromium fires timers up to ~0.5 ms early against performance.now();
				// a tick a hair before `at` would change nothing and re-arm nothing,
				// leaving the field "typing" for good. The timer was armed for `at`.
				const n = Math.max(now(), at);
				clock = n;
				tstate = reduceTiming(tstate, { type: 'tick', now: n });
			},
			Math.max(0, at - now())
		);
		return () => clearTimeout(t);
	});

	$effect(() => {
		if (!resolving) {
			spinner = false;
			return;
		}
		const t = setTimeout(() => (spinner = true), SPINNER_DELAY_MS);
		return () => clearTimeout(t);
	});

	// Validation's progress can change without an edit or a verdict change (the
	// person answered „Nein, passt so": nothing is left to ask, progress 1):
	// follow it, rising only (an edit still lets it fall, see commit()).
	$effect(() => {
		const p = result.progress;
		untrack(() => {
			if (p !== undefined && !Number.isNaN(p)) progress = monotonicProgress(progress, p, false);
		});
	});

	// An async answer can change the verdict without an edit.
	$effect(() => {
		const s = snap;
		untrack(() => {
			const cur = tstate.snap;
			if (cur.verdict !== s.verdict || cur.closure !== s.closure || cur.atRest !== s.atRest || cur.required !== s.required) {
				tstate = reduceTiming(tstate, { type: 'revalidate', snap: s, now: now() });
				progress = monotonicProgress(progress, result.progress ?? NaN, false);
			}
		});
	});

	// An external value change re-seeds the field as a prefill — but only when
	// it differs from both the last seed and what the field itself emitted, so
	// a parent that trims and echoes can never wipe typing.
	$effect(() => {
		const v = value ?? '';
		untrack(() => {
			if (v === lastEmitted || v === lastSeed) return;
			lastSeed = v;
			lastEmitted = v;
			const r = applyWhole(mask, '', textOf(v));
			raw = r.raw;
			binding?.write(r.raw);
			const next = validate(r.raw);
			progress = next.progress ?? NaN;
			endHold();
			tstate = reduceTiming(tstate, {
				type: 'edit',
				snap: snapOf(r.raw, next),
				source: 'prefill',
				now: now()
			});
		});
	});

	// Native validity mirrors the verdict (`:invalid`, checkValidity()); the
	// guard makes the form novalidate, so the browser bubble never shows.
	$effect(() => {
		input?.setCustomValidity(view.blocking ? problemText || emptyText : '');
	});

	$effect(() => {
		void disp.text;
		void ghost;
		void view.status;
		void focused;
		if (mounted) requestAnimationFrame(measure);
	});

	// Disabled shows no status; a ring without an honest count shows nothing.
	const statusBase = $derived<SmartFieldState['status']>(
		// Read-only: a value the person cannot change carries no verdict.
		disabled || readonly
			? 'none'
			: spinner
				? 'spin'
				: softStopped && chipVisible && (view.status === 'ring' || view.status === 'check')
					? // The soft stop holds a question: the quiet "?", never the ring or the check.
						'q'
					: (view.status === 'ring' && Number.isNaN(progress) && !persistentRing) ||
						  (view.status === 'check' && !check) ||
						  // No ring over an empty field: it starts with the first character.
						  (view.status === 'ring' && raw === '' && !persistentRing)
					? 'none'
					: storedUnasked || (view.status === 'check' && seededQuiet)
						? // A stored value: nothing to confirm or ask until the person edits it.
							'none'
					: view.status === 'check' && (serverShown || invalid)
						? // The server (or the group) said no: never a green check beside a
							// red sentence. An alert mark (an error the field did not produce is
							// not a question) until the next edit clears it.
							'alert'
						: view.status === 'check' &&
							  (result.confirmationTone === 'nudge' || result.confirmationTone === 'warn')
							? 'q'
						: view.status === 'ring' && askOnly
							? 'q'
							: view.status === 'ring' && view.problem
							? // A shown problem: no pink „still loading" beside amber „act now".
								'none'
							: view.status === 'ring' && result.verdict === 'unusual' && view.suggest
								? // An unusual value at rest asks (or was answered): the quiet „?",
									// never a still, partly filled arc that reads as a stuck spinner.
									'q'
								: view.status === 'ring' && !focused && !persistentRing
									? // The ring is a typing-only mark: a prefilled, still partial
										// value nobody is typing in rests without a still arc that
										// reads as a stuck spinner.
										'none'
									: view.status
	);

	// A budget ring persists: with an explicit ring and a product `chargeOf`, the
	// ring stays at rest (and without a check) and shows the charge; a shown
	// problem, a wrong complete value, a server error or a spinner still win.
	const statusKept = $derived<SmartFieldState['status']>(
		persistentRing &&
			statusBase === 'none' &&
			!disabled &&
			!readonly &&
			!view.problem &&
			result.verdict !== 'invalid' &&
			result.verdict !== 'malformed'
			? 'ring'
			: statusBase
	);

	// A critical shell draws its alert icon in the status slot, the field's one
	// trailing place (the icon inside the field), so the line carries none.
	const statusShown = $derived<SmartFieldState['status']>(
		shellTone === 'critical' && !disabled ? 'alert' : statusKept
	);

	// The status slot of a read-only field holds the lock; an alert takes its place.
	const locked = $derived(readonly && !disabled && shellTone !== 'critical');
	/** Without a trail the status takes the place of the lead's glyph. */
	const leadBadge = $derived(statusAt === 'badge' && !trail && !!lead && !locked);

	// Marks as display segments: [text before, marked text, …]. The end is one
	// past the last marked char, so a following separator is not underlined.
	const markSegments = $derived.by(() => {
		if (!marks.length) return null;
		const d = disp;
		const parts: { t: string; tone: SmartMark['tone'] | null }[] = [];
		let at = 0;
		for (const mk of [...marks].sort((x, y) => x.from - y.from)) {
			const from = Math.max(0, Math.min(raw.length, mk.from));
			const to = Math.max(from, Math.min(raw.length, mk.to));
			if (to <= from) continue;
			const s0 = Math.max(at, d.toDisplay(from));
			const e0 = d.toDisplay(to - 1) + 1;
			if (e0 <= s0) continue;
			if (s0 > at) parts.push({ t: d.text.slice(at, s0), tone: null });
			parts.push({ t: d.text.slice(s0, e0), tone: mk.tone });
			at = e0;
		}
		return parts.length ? parts : null;
	});

	const fieldState = $derived<SmartFieldState<V>>({
			verdict: result.verdict,
			progress,
			parsed: result.parsed ?? null,
			canonical: result.canonical ?? raw,
			shown:
				serverShown && error
					? { key: 'server', tone: 'critical', text: error }
					: view.problem && problemText
						? {
								key: `problem:${view.problem}`,
								tone: problemTone(problemLook, ariaInvalidNow),
								text: problemText
							}
						: null,
			line: choiceBase.voice === null ? null : { voice: choiceBase.voice, text: choiceBase.text },
			invalid: ariaInvalidNow,
			dirty: tstate.dirty,
			touched: tstate.touched,
			focused,
			status: statusShown,
			softStopped,
			refusing: transient !== null && transientRefusal,
			asked: view.problem === 'leave' || view.problem === 'submit' ? view.problem : null,
			quiet: tstate.lastSource === 'prefill' || tstate.lastSource === 'autofill',
			stored,
			suggestion: result.suggestion ?? null
	});
	$effect(() => {
		onstate?.(fieldState);
	});

	// What a charging Button reads (`<Button chargeFor={id}>`): the field's own
	// rule (`chargeOf`), else 1 when it can be sent, 0 when it is wrong, the
	// honest progress on the way.
	let chargeMemory = 0;
	let lastEditInserted = false;
	const ruleCharge = $derived.by(() => {
		if (chargeOf) {
			const raw = Math.max(0, Math.min(1, chargeOf(fieldState) || 0));
			// A product rule need not hold through partial states (a decimal comma
			// or an operator is partial): while the verdict is partial and the
			// edit was an insert the charge may not fall, like honest progress.
			// A problem the field SHOWS (leave, submit, rest) ends the hold: the
			// action never keeps a charge beside a field that says it is wrong.
			const held =
				result.verdict === 'partial' && lastEditInserted && !problemShown
					? Math.max(raw, chargeMemory)
					: raw;
			chargeMemory = held;
			return held;
		}
		const v = result.verdict;
		if (v === 'valid') return 1;
		if (v === 'invalid' || v === 'malformed' || v === 'empty') return 0;
		return Number.isNaN(progress) ? 0 : Math.max(0, Math.min(1, progress));
	});
	// Hold before bloom applies to the BUTTON too (doctrine 2): a
	// value that may still grow („max@firma.co" on the way to .com) caps at the
	// wash's own „almost" (0.9) until the field itself bloomed, rested, was left
	// or took a suggestion. Enforced here, after `chargeOf`, so no field's rule
	// can bypass it: the button's moment and the field's check are one moment.
	const settled = $derived(tstate.check || tstate.rested || tstate.leftSinceEdit);
	const chargeValue = $derived(ruleCharge >= 1 && !settled ? 0.9 : ruleCharge);
	let statusEl = $state<HTMLElement | null>(null);
	// fieldCharge was asked for explicitly but nothing can drive it: say so in
	// dev instead of a ring that never shows (owner decision, 08.10: an elegant error).
	$effect(() => {
		if (DEV && mounted && ringAtRest && (!chargeOf || !ringOn))
			console.error(
				`[SmartField #${id}] ringAtRest needs a product chargeOf and a ring in fieldCharge ("ring" or "ring+edge").`
			);
		if (!DEV || !mounted || !fieldChargeProp || fieldChargeProp === 'none') return;
		const t = setTimeout(() => {
			const hidden = !!statusEl && ringOn && getComputedStyle(statusEl).display === 'none';
			if (hidden)
				console.error(
					`[SmartField #${id}] fieldCharge="${fieldChargeProp}" asks for the ring, but the status slot is display:none ` +
						'(a host CSS rule hides it). Remove that rule, or use fieldCharge="edge".'
				);
			if (Number.isNaN(chargeBase))
				console.error(
					`[SmartField #${id}] fieldCharge="${fieldChargeProp}" but the field has no progress source: ` +
						'give validate() a `progress` (0..1) or pass `chargeOf`.'
				);
		}, 1500);
		return () => clearTimeout(t);
	});
	$effect(() => {
		const fid = id;
		return registerChargeSource(fid, {
			get value() {
				return chargeValue;
			},
			get quiet() {
				return fieldState.quiet;
			},
			get from() {
				return statusEl;
			}
		});
	});

	onMount(() => {
		if (!input) return;
		const el = input;
		let resetting = false;
		binding = attachMask(el, {
			mask: () => mask,
			raw: () => raw,
			commit,
			refused: onRefused,
			notes: onNotes,
			composing: (on) => (composing = on),
			// A still acts focused whatever the document's focus does (another
			// still's step may focus its own field): only the still leaves.
			leave: () => {
				if (!still?.focused) onLeave();
			},
			isOwn,
			external: (dir) => onhistory?.(dir) ?? false,
			resetting: () => resetting
		});
		// Someone may have typed before hydration; otherwise write the seed.
		if (el.value && el.value !== disp.text) binding.resync(raw ? 'prefill' : 'type');
		else binding.write(raw);
		mounted = true;

		const offFormData = attachFormData(el, () => {
			if (!name) return null;
			binding?.resync('prefill');
			// An empty verdict posts nothing (an untouched „DE" is not an IBAN).
			return { name, payload: result.verdict === 'empty' ? '' : (value ?? raw) };
		});
		const form = el.form;
		const offReset = form
			? onFormReset(
					form,
					() => {
						resetting = true;
						return value;
					},
					(before) => {
						// A caller that wrote the value in its own reset listener keeps it; the browser has
						// emptied the input by then either way.
						if (value !== before) return void binding?.write(raw);
						transient = null;
						reseed(textOf(initial));
						// As at load: what was said about the old value is gone with it.
						tstate = { ...startTiming(raw, validate(raw)), focused: tstate.focused };
					},
					() => (resetting = false)
				)
			: () => {};
		guardApi = form ? smartSubmitGuard(form, () => m) : null;
		// The server's word re-arms on every submit that reaches the server: an
		// action that fails again with the same sentence shows it again.
		const rearm = () => {
			// With an answer key, a NEW answer re-arms instead (no flash while the request is out).
			if (errorKey === undefined) errorCleared = undefined;
		};
		form?.addEventListener('submit', rearm);
		const offGuard = guardApi
			? guardApi.register({
					input: el,
					label: labelText,
					settle: settleNow,
					// Read-only is barred from validation, as the native field is: a
					// value the person cannot change never holds their submit.
					blocking: () => !readonly && isBlocking(snap),
					complete: () => result.verdict === 'valid' || result.verdict === 'unusual',
					showProblem: () => {
						tstate = reduceTiming(tstate, { type: 'submit', now: now() });
					},
					// A problem explained by its chip has no sentence: speak the chip's.
					problemText: () => problemText || (suggestion ? (suggestionAnnounce ?? '') : ''),
					focus: () => el.focus(),
					speak: (t) => announce(t, { from: el }),
					softStop: () =>
						softStop && !storedUnasked && suggestion && result.suggestion?.confident
							? `${raw}|${result.suggestion.value}`
							: null,
					// The soft stop shows the chip and keeps the person IN the field
					// (as in EmailField): a second Enter sends what they typed, Tab reaches
					// the chip. Spoken once, since focus that does not move reads nothing.
					focusSuggestion: () => {
						if (document.activeElement !== el) el.focus();
						if (suggestionAnnounce)
							speak(`${m.suggestionBelow(labelText())}: ${suggestionAnnounce} ${m.sendAgain}`);
						softStopVoice = true;
						forceSuggest = true;
						softStopped = true;
						tick().then(() => (softStopVoice = false));
					}
				})
			: () => {};

		const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measure()) : null;
		ro?.observe(el);
		document.fonts?.ready.then(() => measure());
		// A wrapper that tunes the ghost on the shell's style (the IBAN's dot
		// tracking, measured after its font settles) changes the ghost's width
		// without a resize: measure again, or the clip fade never comes (an
		// empty IBAN hero lost its last places with no fade).
		const shellNode = el.closest<HTMLElement>('.smart-shell');
		const mo =
			shellNode && typeof MutationObserver !== 'undefined'
				? new MutationObserver(() => requestAnimationFrame(measure))
				: null;
		if (shellNode) mo?.observe(shellNode, { attributes: true, attributeFilter: ['style'] });
		return () => {
			mo?.disconnect();
			ro?.disconnect();
			offFormData();
			offReset();
			offGuard();
			form?.removeEventListener('submit', rearm);
			binding?.destroy();
			clearTimeout(transientTimer);
			clearTimeout(announceTimer);
			clearTimeout(rollTimer);
			popTimers.forEach(clearTimeout);
		};
	});

	// ── exposed to the field that composes this shell ─────────────────────
	/** Put the caret in the field (at the end). */
	export function focus() {
		input?.focus();
		const end = input?.value.length ?? 0;
		input?.setSelectionRange(end, end);
	}
	/** Take a suggestion / completion (see SmartFieldApi.replace). */
	export function replace(
		text: string,
		a?: number,
		b?: number,
		opts?: { roll?: boolean; rest?: boolean | 'quiet' }
	) {
		const from = a ?? 0;
		const before = raw;
		// The take's own sentence below replaces the check's „Passt." / confirmation.
		taking = opts?.rest !== false && opts?.rest !== 'quiet';
		binding?.replace(text, a, b);
		taking = false;
		if (opts?.rest === 'quiet') {
			// Back to what the person typed (an undo): the field settles at once,
			// the check without a bloom and nothing said, never a second of ring.
			tstate = reduceTiming(tstate, { type: 'accept', now: now(), quiet: true });
		} else if (opts?.rest !== false) {
			tstate = reduceTiming(tstate, { type: 'accept', now: now() });
			// A take keeps focus in the input (pointer, touch): say once what the
			// value became, and that the undo waits below when it does.
			// Nothing taken when the take emptied the field (a lone „DE" cleared).
			if (raw !== before && raw !== '') {
				const took = raw;
				tookRaw = took;
				tick().then(() =>
					speak(chipVisible ? m.takenUndo(disp.text) : m.taken(disp.text), {
						current: () => raw === took
					})
				);
			}
		}
		if (!opts?.roll || !text || composing || !fits || !input) return;
		const d = mask.display(raw);
		const s = d.toDisplay(from);
		// One past the LAST changed char: toDisplay(end) would land after a
		// following group separator and roll the space too.
		const end = Math.min(raw.length, from + text.length);
		const e = end > from ? d.toDisplay(end - 1) + 1 : s;
		if (e <= s) return;
		const id = ++rollSeq;
		roll = { id, before: d.text.slice(0, s), changed: d.text.slice(s, e), after: d.text.slice(e) };
		clearTimeout(rollTimer);
		rollTimer = setTimeout(() => {
			if (roll?.id === id) roll = null;
		}, 260);
	}
	/** Refuse something the mask could not (a field-level rule), with the gesture. */
	export function refuseNow(glyph: string, text: string) {
		onRefused({ key: 'field', text, glyph, at: binding?.selection()[1] ?? raw.length }, { paste: false });
	}
	/** The current raw value. */
	export function getRaw() {
		return raw;
	}
	/** Rewrite the text as a prefill, with no undo step (see SmartFieldApi.reseed). */
	export function reseed(text: string, { keep = false }: { keep?: boolean } = {}) {
		const r = applyWhole(mask, '', text);
		raw = r.raw;
		binding?.write(r.raw);
		binding?.history.clear();
		const next = validate(r.raw);
		// The value follows the text (canonical when valid or unusual, else the
		// raw text), unreported: the next edit compares against what is shown.
		const out = outOf(next, r.raw);
		lastEmitted = out;
		lastSeed = undefined;
		value = out;
		progress = next.progress ?? NaN;
		endHold();
		const snap = snapOf(r.raw, next);
		tstate = reduceTiming(
			tstate,
			keep
				? { type: 'revalidate', snap, now: now() }
				: { type: 'edit', snap, source: 'prefill', now: now() }
		);
	}
	/** The server's word and a held submit step back (see SmartFieldApi.dismissError). */
	export function dismissError() {
		endHold();
		errorCleared = error;
		host?.dismissError();
	}
	/** What the field says next is news, though nobody edited it (see SmartFieldApi.wake). */
	export function wake() {
		acted = true;
	}
	/** Speak through the field's throttled polite channel (lowest priority: never over a refusal or a blocking problem). */
	export function say(text: string, current?: () => boolean) {
		speak(text, { prio: 0, current });
	}

	// Server-render the value attribute only; the client never writes it
	// (the AusIdField rule: a hydrating browser would reset what was typed).
	// A draft goes out as it is posted: without JavaScript nobody else says it.
	const ssrValue = BROWSER ? {} : { value: seedResult.draft ?? seed.display };
	// A completion is an offer, so a read-only field has none; the unit after a
	// value belongs to it and stays („12,50 €").
	const ghostShown = $derived(!!ghost && !composing && (!readonly || (ghostInFit && raw !== '')));
	const ringC = 2 * Math.PI * 7.5;
	// What the ring and the edge show: the honest progress, else the field's own
	// `chargeOf` (a field with no countable progress, e.g. an amount, still
	// charges). A complete value that is wrong DRAINS to 0, never to full.
	// A field with a product `chargeOf` and an explicit ring shows THAT charge
	// (a budget ring), persistently; else the honest progress, else chargeOf.
	const chargeBase = $derived(
		persistentRing && chargeOf
			? ruleCharge
			: !Number.isNaN(progress)
				? progress
				: chargeOf
					? ruleCharge
					: Number.NaN
	);
	const ringP = $derived(
		(result.verdict === 'invalid' || result.verdict === 'malformed') && tstate.snap.closure === 'closed'
			? 0
			: Number.isNaN(chargeBase)
				? 0
				: Math.max(0, Math.min(1, chargeBase))
	);

	const stateName = $derived(
		disabled
			? 'disabled'
			: readonly
				? 'readonly'
				: serverShown
					? 'error'
					: view.problem && !askOnly
						? 'warning'
						: pops.length || (transient && transientRefusal)
							? 'refused'
							: statusShown === 'check'
								? 'valid'
								: spinner
									? 'loading'
									: chipVisible || (ghost && ghostKind === 'completion')
										? 'suggesting'
										: focused && view.typing
											? 'typing'
											: focused
												? 'focus'
												: 'idle'
	);
</script>

{#snippet statusMark()}
	<!-- The status ALWAYS sits at the trailing edge (owner decision, 08.10): its slot
	     never follows the text, so the ring, the check and the „?" stay put. While it
	     shows nothing it takes no room (smart-field.css). -->
	<span
		bind:this={statusEl}
		class="smart-status"
		data-slot="smart-status"
		data-s={locked ? 'lock' : statusShown}
		data-quiet={tstate.checkQuiet || undefined}
		aria-hidden="true"
	>
		<svg class="smart-ring" viewBox="0 0 18 18" focusable="false">
			<circle class="smart-ring-track" cx="9" cy="9" r="7.5" />
			<circle
				class="smart-ring-arc"
				cx="9"
				cy="9"
				r="7.5"
				stroke-dasharray={ringC}
				stroke-dashoffset={(1 - ringP) * ringC}
			/>
		</svg>
		<span class="smart-check"><Check /></span>
		<span class="smart-q">?</span>
		<span class="smart-alert"><CircleAlert /></span>
		<span class="smart-spin"></span>
		{#if locked}<FieldLock class="smart-lock" />{/if}
	</span>
{/snippet}

<!-- The shell only forwards a press on its padding or affix to the input,
     which stays the one interactive element (keyboard users are already in
     it); a role here would add a second, empty stop for screen readers. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class={cn(FIELD_SHELL_CLASS, 'smart-shell', className)}
	data-slot="smart-shell"
	data-smart-for={id}
	data-size={size}
	data-status-at={statusAt === 'edge' ? undefined : statusAt}
	data-status={locked ? 'lock' : statusShown}
	data-lead={lead ? '' : undefined}
	data-trail={trail ? '' : undefined}
	data-state={stateName}
	data-tone={shellTone}
	data-fits={fits || undefined}
	data-ghost-clip={ghostClip || undefined}
	data-scrolled={scrolled || undefined}
	data-composing={composing || undefined}
	data-popping={pops.length ? '' : undefined}
	data-rolling={roll ? '' : undefined}
	data-numeric={numeric || undefined}
	data-disabled={disabled || undefined}
	data-fitted={fitPx === null ? undefined : ''}
	style:font-size={fitPx === null ? undefined : `${fitPx}px`}
	style:--au-field-width={fieldWidthKnob(width)}
	onpointerdown={handleShellPointer}
>
	{#if lead}
		<span
			class="smart-lead"
			data-slot="smart-lead"
			data-text={typeof lead === 'string' || undefined}
			aria-hidden={leadInteractive ? undefined : 'true'}
			use:refuseAction={{ play: tintPlay, shake: shakeLead, hold: !!still?.frozen }}
		>
			{#if typeof lead === 'string'}{lead}{:else}{@render lead()}{/if}{#if leadBadge}{@render statusMark()}{/if}
		</span>
	{/if}
	<span class="smart-slot">
		<input
			{...inputProps}
			bind:this={
				() => input ?? null,
				(el) => {
					input = el ?? undefined;
					ref = el;
				}
			}
			{id}
			{name}
			type="text"
			{inputmode}
			{autocomplete}
			{autocapitalize}
			autocorrect="off"
			spellcheck={false}
			{enterkeyhint}
			{required}
			{disabled}
			{readonly}
			{...ssrValue}
			placeholder={raw || (ghost && mounted) ? '' : placeholder}
			aria-describedby={describedBy ?? (host ? host.hintId : lineId)}
			aria-invalid={ariaInvalidNow ? 'true' : 'false'}
			data-slot="smart-input"
			data-testid={testId ?? inputProps?.['data-testid']}
			class="smart-input"
			use:readonlyPointer={readonly && !disabled}
			onkeydown={handleKeydown}
			onfocus={handleFocus}
			onscroll={(e) => {
				inputProps?.onscroll?.(e);
				measure();
			}}
			onblur={(e) => {
				inputProps?.onblur?.(e);
				// An input without the caret (left, or focus on a trail key) shows the
				// START of its value. Chromium keeps the selection's end in view even
				// unfocused, so a long value moves the selection to its start too.
				if (input && !still?.focused && input.scrollWidth > input.clientWidth + 1) {
					input.setSelectionRange(0, 0);
					input.scrollLeft = 0;
				}
			}}
		/>
		{#if mounted}
			<span class="smart-overlay" aria-hidden="true" bind:this={overlay}
				><span class="smart-sizer">{disp.text}</span>{#if ghostShown}<span
						class="smart-ghost"
						data-slot="smart-ghost"
						data-kind={ghostKind}>{ghost}</span
					>{#if ghostKind === 'completion' && !readonly}<span class="smart-keyhint">{m.ghostKey}</span>{/if}{/if}</span
			>
			{#if markSegments}
				<span class="smart-overlay smart-markline" aria-hidden="true"
					>{#each markSegments as seg, i (i)}{#if seg.tone}<span
								class="smart-mark"
								data-slot="smart-mark"
								data-tone={seg.tone}>{seg.t}</span
							>{:else}{seg.t}{/if}{/each}</span
				>
			{/if}
			{#if roll}
				{#key roll.id}
					<span class="smart-overlay smart-rollline" aria-hidden="true"
						>{roll.before}<span class="smart-roll" data-slot="smart-roll">{roll.changed}</span>{roll.after}</span
					>
				{/key}
			{/if}
			{#each pops as p (p.id)}
				<span class="smart-overlay smart-popline" aria-hidden="true"
					><span class="smart-sizer">{p.before}</span><span class="smart-popanchor"
						><span class="smart-pop" data-slot="smart-pop" data-shake={p.shake || undefined} data-over={p.over || undefined}>{p.glyph}</span></span
					></span
				>
			{/each}
		{/if}
	</span>
	{#if trail && statusAt === 'inside'}{@render statusMark()}{/if}
	{#if trail}<span class="smart-trail" data-slot="smart-trail"
			>{@render trail()}{#if statusAt === 'badge'}{@render statusMark()}{/if}</span
		>{/if}
	<!-- After the trail: the status IS the field's trailing edge, so a trail key
	     that comes and goes (the IBAN's ABC key on touch) never moves it. -->
	{#if (!trail && !leadBadge) || statusAt === 'edge'}{@render statusMark()}{/if}
	{#if edgeOn && !readonly}
		<span
			class="smart-edge"
			aria-hidden="true"
			style:--p={statusShown === 'check' ? 1 : ringP}
			data-done={statusShown === 'check' || undefined}
		></span>
	{/if}
</div>
{#if !host}
	<FieldLine
		id={lineId}
		forId={id}
		content={lineContent ?? (restAt === 'line' && atRest && !restRow.open ? restContent(atRest) : null)}
		hinted={!!hint}
		kept={(keepHint ?? aurora.keepHint) ? hint : undefined}
		hold={focused}
		reserve={!disabled && !readonly && lineRows}
		roomBelow={!!atRest && restRow.open}
	/>
	{#if afterLine}<div data-slot="field-after">{@render afterLine()}</div>{/if}
	{#if atRest && restRow.open}<div data-slot="field-after" data-rest-row onfocusin={restRow.focusin} onfocusout={restRow.focusout}>
			{#if restAt}{@render atRest()}{/if}
		</div>{/if}
{/if}
