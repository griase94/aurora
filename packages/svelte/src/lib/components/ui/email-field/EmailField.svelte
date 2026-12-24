<script lang="ts" module>
	import type { ProblemLook } from '../smart-field/problem-look.js';
	import type { FieldWidth } from '../_shared/control-size.js';
	import type { Snippet } from 'svelte';
	import type { FullAutoFill } from 'svelte/elements';
	import type {
		FieldCharge,
		RefusalMode,
		SmartFieldMessages,
		SmartFieldState
	} from '../smart-field/index.js';
	import type { TimingOptions } from '../smart-field/timing.js';
	import type { EmailMessages } from './email-messages.js';
	import type { EmailParts } from './email.js';
	import type { ExtraDomain } from './email-suggest.js';

	/**
	 * How the remembered address is offered on an empty field (`EMAIL_REMEMBERED_LOOK`): `address` (the chosen default) the address
	 * alone in the chip's pink, the shortest row; `lead` puts the quiet words
	 * „Deine Adresse:" before the address in ink. Either way the chip's name
	 * says „Deine Adresse einsetzen: …".
	 */
	export type EmailRememberedLook = 'lead' | 'address';
	export const EMAIL_REMEMBERED_LOOK: EmailRememberedLook = 'address';
	/**
	 * What gives way when a typo chip's row is too narrow for its frame and the
	 * whole address: `yield` (shipped) drops
	 * „Meintest du" first, so the address is whole and the „?" still asks;
	 * `keep` keeps the frame and lets the address elide its unchanged runs.
	 */
	export type EmailTypoFrame = 'yield' | 'keep';
	export const EMAIL_TYPO_FRAME: EmailTypoFrame = 'yield';
	/**
	 * How a correction that only DELETES shows where it deletes
	 * („max@gmx.dee" → „max@gmx.de": nothing in the chip is new, so nothing
	 * is pink) — `strike` (the chosen
	 * default) the removed letters in quiet ink under a 2 px accent
	 * strike, `caret` a 2 px accent bar at the spot (it read as a second
	 * caret beside a focused field), `none` no mark.
	 */
	export type EmailDeleteMark = 'caret' | 'strike' | 'none';
	export const EMAIL_DELETE_MARK: EmailDeleteMark = 'strike';
	/**
	 * How the person answers „‚.zzq‘ kennen wir nicht – stimmt’s?" (`EMAIL_TLD_ANSWER`): `confirm` (the chosen default, copy
	 * signed off) adds a quiet „Ja, passt so" that settles it with the check;
	 * `leave` has no control, leaving the field is the answer and the address
	 * is sent as typed (it still is under `confirm`: the answer is optional).
	 */
	export type EmailTldAnswer = 'leave' | 'confirm';
	export const EMAIL_TLD_ANSWER: EmailTldAnswer = 'confirm';
	/**
	 * When an address the server cannot send to (`asciiOnly`, an umlaut before
	 * the @) turns the field red: `now`
	 * (shipped) the moment its blocking chip shows; `leave` amber while the
	 * person is still in the field, red once they leave it.
	 */
	export type EmailAsciiTone = 'now' | 'leave';
	export const EMAIL_ASCII_TONE: EmailAsciiTone = 'now';

	export interface EmailFieldProps {
		id: string;
		/** Form name, on the visible input (autofill, password managers, no-JS). */
		name?: string;
		/**
		 * `$bindable`: the payload (local + "@" + ASCII domain, punycode for an IDN)
		 * when valid or unusual, else the text. Echo an address back to the person from
		 * `onstate().parsed` (local + "@" + the Unicode domain), never from `value`.
		 */
		value?: string;
		required?: boolean;
		/** What an empty press says under this field, in the form's own words ("How much was it?"). Default: the shared sentence, `smartFieldMessages.required`. */
		requiredMessage?: string;
		disabled?: boolean;
		readonly?: boolean;
		/** Server error: shown at once, gone on the next edit. */
		error?: string;
		/** `default` is a regular form field; `hero` makes it taller for a form whose first field is the address. */
		size?: 'default' | 'hero';
		/** Caps the field's width by its content type; default `full` (the column's width). */
		width?: FieldWidth;
		/** An example, never a label. */
		placeholder?: string;
		/** From FieldGroup's snippet. */
		describedBy?: string;
		/** From FieldGroup's snippet. */
		invalid?: boolean;
		/** Static hint, only when the field stands alone. */
		hint?: string;
		/** The field's name for "suggestion below" (default: the text of its `<label>`). */
		label?: string;
		/** Extra domains, merged over the core list; weight defaults to "above every provider". */
		domains?: ExtraDomain[];
		/** The person's own remembered addresses (the product feeds them only after opt-in). */
		remembered?: string[];
		/**
		 * How the remembered address is offered. Default `EMAIL_REMEMBERED_LOOK`.
		 * @studio
		 */
		rememberedLook?: EmailRememberedLook;
		/**
		 * What gives way on a narrow typo chip row. Default `EMAIL_TYPO_FRAME`.
		 * @studio
		 */
		typoFrame?: EmailTypoFrame;
		/**
		 * How a correction that only deletes marks the spot. Default `EMAIL_DELETE_MARK`.
		 * @studio
		 */
		deleteMark?: EmailDeleteMark;
		/**
		 * How an unknown ending's question is answered. Default `EMAIL_TLD_ANSWER`.
		 * @studio
		 */
		tldAnswer?: EmailTldAnswer;
		/**
		 * When a blocked address turns red. Default `EMAIL_ASCII_TONE`.
		 * @studio
		 */
		asciiTone?: EmailAsciiTone;
		/** Offer typo corrections (chip). Default true. */
		suggest?: boolean;
		/** Ghost / completion chip for the domain. Default true. */
		complete?: boolean;
		/**
		 * Which completion surfaces the field uses: `auto` (default) follows
		 * `(pointer: coarse)`; `fine` (the inline ghost) and `coarse` (chips)
		 * force one, for a kiosk, a story or a specimen.
		 */
		pointer?: 'auto' | 'fine' | 'coarse';
		/** Touch screens: starter chips after a bare @, and the one completion chip. */
		touchCompletion?: 'off' | 'starters' | 'starters+completion';
		/**
		 * `email` (default), `username` (sign-in, so password managers pair and
		 * save it) or `off` (a lookup of someone else's address, where the
		 * browser's own address would be the wrong offer).
		 */
		autocompleteToken?: 'email' | 'username' | 'off';
		/**
		 * Offer saved passkeys in the autofill bar too (WebAuthn conditional
		 * UI): appends `webauthn` to the token, so a sign-in field reads
		 * `autocomplete="username webauthn"`. The page starts the conditional
		 * request itself; the field only names the slot.
		 */
		webauthn?: boolean;
		/**
		 * One submit speed bump for a confident suggestion. Default: on for `autocompleteToken="username"`, off otherwise.
		 * @studio
		 */
		softStop?: boolean;
		/**
		 * The server accepts ASCII local parts and letter-only endings only. Set
		 * it when the server checks with zod's `.email()`: that check refuses a
		 * punycode ending, and `max@web.dé` posts as `max@web.xn--d-bga`.
		 */
		asciiOnly?: boolean;
		/**
		 * An "@" lead that lights up once an @ is typed. Default false.
		 * @studio
		 */
		atLead?: boolean;
		/**
		 * A quiet icon before the address, for a form whose fields all lead with
		 * one (an affix: hidden from assistive tech). Wins over `atLead`.
		 */
		lead?: Snippet;
		/** The label of the Enter key on a touch keyboard (`next` in a multi-step form). */
		enterkeyhint?: 'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send';
		/** Where the field's charge is drawn: `ring` (default), `edge`, `ring+edge` or `none`. */
		fieldCharge?: FieldCharge;
		/** How an impossible character is refused: `escalate` (default), `pop` or `tint`. */
		refusal?: RefusalMode;
		/**
		 * How a shown problem looks. Default `PROBLEM_LOOK` (`red`).
		 * @studio
		 */
		problemLook?: ProblemLook;
		/** Timing overrides (`pauseMs`, `problemAtRest`, `acceptIsRest`); the defaults are SmartField's. */
		timing?: Partial<TimingOptions>;
		/** The field's own strings, per key; the rest come from the language of AuroraContext. */
		messages?: Partial<EmailMessages>;
		/** Foundation copy overrides (the chip frame, “Send anyway”, …). */
		smartMessages?: Partial<SmartFieldMessages>;
		/** Called whenever the field's state changes: its value, what the engine made of it and any problem. */
		onstate?: (s: SmartFieldState<EmailParts>) => void;
		/**
		 * A stored address wears the quiet check at rest (default). Off, for a
		 * form that edits a stored record: neither the check nor a question
		 * (an unknown ending, a likely typo) until the person edits the address
		 * (SmartField `seededCheck`).
		 */
		seededCheck?: boolean;
		/** Called when focus leaves the field. */
		onleave?: () => void;
		/**
		 * Bindable: the last submit was held by the soft stop and the value has
		 * not changed since. Relabel the form's action from it (“Send
		 * anyway”, `smartFieldMessages.submitAnyway`); no guard plumbing needed.
		 */
		softStopped?: boolean;
		/** Called when the soft stop holds a submit (true) and when that lapses (false). */
		onsoftstop?: (held: boolean) => void;
		/** Bindable: the input element. */
		input?: HTMLInputElement;
		class?: string;
		'data-testid'?: string;
	}

	/**
	 * The charge for the field's one action (`Button charge`): the
	 * address's milestones .25 / .5 / .75, empty (the wash drains) when it
	 * cannot be sent. An address is OPEN (doctrine 2): `max@firma.co` is valid
	 * on its way to `.com`, so the button fills — and plays its moment — only
	 * when the field says it is done: the check bloomed (a pause, a leave, a
	 * taken suggestion, or an answered question: „Nein, passt so" and
	 * Rückgängig settle the address with the check). Until then it holds at
	 * .75, and an open suggestion always does.
	 */
	export function emailActionCharge(s: SmartFieldState<EmailParts> | null | undefined): number {
		if (!s) return 0;
		if (s.verdict === 'invalid' || s.verdict === 'malformed') return 0;
		// A problem the field has SHOWN (leave, submit) with nothing to offer: the wash
		// drains; progress toward a send the field just refused would mislead.
		if (s.asked && !s.suggestion && (s.verdict === 'partial' || s.verdict === 'empty')) return 0;
		const p = Number.isNaN(s.progress) ? 0 : s.progress;
		const settled = s.status === 'check' || s.status === 'q' || !s.focused || s.quiet;
		// A stored address the field does not ask about can be sent as it stands.
		if (s.stored && s.verdict === 'unusual') return 1;
		if (!settled || s.suggestion) return Math.min(p, 0.75);
		return s.verdict === 'valid' ? 1 : p;
	}
</script>

<script lang="ts">
	import { useMessages } from '../_shared/aurora-context.js';
	/**
	 * EmailField — an address field that finishes the provider, catches the
	 * domain typo before the mail leaves, and never touches the part before
	 * the "@". A thin field on the SmartField shell: the mask and
	 * the brain are `email.ts` / `email-suggest.ts`; this file only decides
	 * which surface speaks.
	 *
	 *  - Fine pointer: an inline ghost finishes the domain (`→` / End take it).
	 *  - Coarse pointer: three starter chips after a bare "@", then ONE
	 *    completion chip with the whole address whenever a ghost would show.
	 *  - Remembered: on an empty field, the person's own address first — never
	 *    filled without a gesture, and only after the first keystroke or 300 ms
	 *    (the browser's own autofill may be opening).
	 *  - Typo radar: at rest or on leave, „Meintest du [max@gmail.com]?" with
	 *    only the changed characters marked; taking it writes only those
	 *    characters (one native undo step) and offers „Übernommen · Rückgängig"
	 *    until the next edit, leave or submit. × and undo are remembered per
	 *    domain: the same chip never comes back for it.
	 *  - Soft stop (on for `username`): a first submit with a confident
	 *    open suggestion shows the chip instead, focus stays in the field;
	 *    the second press (Enter again) always sends as typed.
	 */
	import { onMount, untrack } from 'svelte';
	import { getFieldLineHost } from '../field-group/field-line.js';
	import { SvelteSet } from 'svelte/reactivity';
	import { getSmartStill } from '../smart-field/still.js';
	import {
		SmartField,
		SmartSuggestion,
		smartSubmitGuard,
		smartFieldMessages,
		type SmartFieldApi
	} from '../smart-field/index.js';
	import { chipTemplate, emailMessages } from './email-messages.js';
	import { ianaTldsReady, loadIanaTlds } from './iana-tlds.js';
	import {
		createEmailMask,
		typedJoinStands,
		type TypedJoin,
		emailValidation,
		takeSuggestion,
		undoTaken,
		type TakenSuggestion
	} from './email.js';
	import { blockingChipFloor, diffParts, emailCompletion, fitParts, fitSingleEllipsis, starterAddresses, truncateDomainEnd } from './email-suggest.js';

	let {
		id,
		name,
		value = $bindable(''),
		required = false,
		requiredMessage,
		disabled = false,
		readonly = false,
		error,
		size = 'default',
		width,
		placeholder,
		describedBy,
		invalid = false,
		hint,
		label,
		domains = [],
		remembered = [],
		rememberedLook = EMAIL_REMEMBERED_LOOK,
		typoFrame = EMAIL_TYPO_FRAME,
		deleteMark = EMAIL_DELETE_MARK,
		tldAnswer = EMAIL_TLD_ANSWER,
		asciiTone = EMAIL_ASCII_TONE,
		suggest = true,
		complete = true,
		pointer = 'auto',
		touchCompletion = 'starters+completion',
		autocompleteToken = 'email',
		webauthn = false,
		softStop,
		asciiOnly = false,
		atLead = false,
		lead,
		enterkeyhint,
		fieldCharge,
		refusal,
		problemLook,
		timing,
		messages,
		smartMessages,
		onstate,
		seededCheck = true,
		onleave,
		softStopped = $bindable(false),
		onsoftstop,
		input = $bindable(),
		class: className,
		'data-testid': testId
	}: EmailFieldProps = $props();

	const m = useMessages(emailMessages, () => messages);
	const sm = useMessages(smartFieldMessages, () => smartMessages);

	// „max muster@web.de" -> maxmuster@web.de is a guess (it could be max.muster):
	// until the person edits or submits, the verdict is `unusual` (quiet „?",
	// the action at .99), never a valid address with a full button; leaving does
	// not answer the question the line asks.
	let spaceGuess = $state<string | null>(null);
	// „max mustermann@web.de" TYPED is the same guess: the space is refused
	// and the words joined, and the pause settles to the same „?" and question
	//. The guess stands while the mailbox still joins
	// those two words at that point; a dot typed there, or deleting back past
	// it, answers it.
	let typedJoin = $state<TypedJoin | null>(null);
	const mask = $derived(
		createEmailMask({
			messages: m,
			onSpacesJoined: (r) => (spaceGuess = r),
			onTypedJoin: (j) => (typedJoin = j)
		})
	);
	let field = $state<SmartFieldApi>();

	// ── what the person has done, as far as the surfaces care ─────────────
	let raw = $state('');
	let focused = $state(false);
	let coarsePointer = $state(false);
	const coarse = $derived(pointer === 'auto' ? coarsePointer : pointer === 'coarse');
	let caretAtEnd = $state(true);
	/** The last change was a paste: no ghost until the next keystroke. */
	let pasted = $state(false);
	/** The empty-field remembered ghost waits for a keystroke or 300 ms. */
	let rememberArmed = $state(false);
	let accepted = $state<TakenSuggestion | null>(null);
	/** The shell's soft stop held the last submit for this value (cleared by the next edit). */
	let shellHeld = $state(false);
	/** The value whose question the person answered with × („Nein, passt so"). */
	let answered = $state<string | null>(null);
	/** The value whose unknown ending the person confirmed („Ja, passt so", `tldAnswer` `confirm`). */
	let confirmedTld = $state<string | null>(null);
	// Answering the question ends the hold too: the action is no longer an override.
	const held = $derived(shellHeld && answered !== raw);
	let heldWas = false;
	$effect(() => {
		const h = held;
		if (softStopped !== h) softStopped = h;
		if (h !== heldWas) {
			heldWas = h;
			onsoftstop?.(h);
		}
	});
	const dismissed = new SvelteSet<string>();
	/** A docs-page still that acts focused (SmartStill). */
	const still = getSmartStill();

	const opts = $derived({ asciiOnly, suggest, complete, domains, dismissed });
	// The IANA list is a lazy chunk (iana-tlds.ts): until it is there no ending
	// is called unknown; when it lands, every verdict is read again.
	let tldsReady = $state(ianaTldsReady());
	const validate = (r: string) => {
		void tldsReady;
		const v = emailValidation(r, opts, m).validation;
		// The question stays the line's own once the paste note is gone (a
		// held note goes on leave): „?" never stands without its sentence.
		if (
			v.verdict === 'valid' &&
			((spaceGuess !== null && r === spaceGuess) || typedJoinStands(typedJoin, r))
		)
			return {
				...v,
				verdict: 'unusual' as const,
				progress: 0.99,
				confirmation: m.emailSpacesJoined,
				confirmationTone: 'nudge' as const
			};
		// The person answered the question („Nein, passt so", Rückgängig): the
		// address is theirs, so it settles like any other, with the check. The
		// quiet „?" stands only while a question is on screen.
		if (answered === r && v.verdict === 'unusual' && !v.suggestion && (!v.confirmation || confirmedTld === r))
			// A confirmed ending's question is answered: it leaves the line.
			return { ...v, verdict: 'valid' as const, progress: 1, ...(confirmedTld === r ? { confirmation: undefined } : {}) };
		return v;
	};
	const current = $derived((void tldsReady, emailValidation(raw, opts, m)));
	const offer = $derived(current.suggestion);

	// ── completion: ghost (fine), chip or starters (coarse) ───────────────
	const completion = $derived.by(() => {
		if (!complete || !focused || pasted || !caretAtEnd || disabled || readonly) return null;
		if (!raw && !rememberArmed) return null;
		const c = emailCompletion(raw, { domains, remembered });
		if (c?.source === 'provider' && dismissed.has(raw.slice(raw.indexOf('@') + 1).toLowerCase()))
			return null;
		return c;
	});
	const starters = $derived(
		coarse && focused && touchCompletion !== 'off' && complete && !disabled && !readonly
			? starterAddresses(raw, domains)
			: []
	);
	// The person's own address in an EMPTY field is an offer, never something
	// that looks typed or like the placeholder: a named chip on every pointer.
	const rememberedOffer = $derived(!raw && completion?.source === 'remembered');
	const touchChip = $derived(
		completion &&
			(rememberedOffer ||
				(coarse &&
					touchCompletion !== 'off' &&
					(touchCompletion === 'starters+completion' || completion.source === 'remembered')))
			? completion
			: null
	);

	/** A problem the person asked for (leave, submit) is showing. */
	let asked = $state(false);
	// The leave-time chip for a live ghost („max@gma" → „Meintest du
	// max@gmail.com?") says what the ghost says. While the person types on,
	// the ghost speaks alone; once a leave or a submit asked what is wrong,
	// the chip IS the answer and the ghost steps back (one surface at a time).
	const offerIsGhost = $derived(
		!!offer && !!completion && offer.address.toLowerCase() === completion.full.toLowerCase()
	);
	// (`touchCompletion="off"`) keeps the desktop ghost on a phone too.
	const ghost = $derived(
		completion && !touchChip && (!coarse || touchCompletion === 'off') && !(asked && offerIsGhost)
			? ghostCase(completion.tail)
			: ''
	);
	// The completion follows the case of the domain being typed (MAX@GMAIL.C →
	// „OM"); the settled value is lower-cased anyway.
	function ghostCase(tail: string): string {
		const typed = raw.slice(raw.indexOf('@') + 1);
		return typed.length > 1 && typed === typed.toUpperCase() && /[A-Z]/.test(typed)
			? tail.toUpperCase()
			: tail;
	}
	const offerShown = $derived(offer && !(ghost && offerIsGhost) ? offer : null);
	// The one surface in the line, in this order: the undo after a take, the
	// touch starters, the touch completion, the correction at rest / on leave.
	// `tldAnswer` `confirm`: the unknown ending's question with its answer.
	const tldQuestion = $derived(
		// Only „Ja, passt so" answers it; × on a typo chip answers the typo alone.
		tldAnswer === 'confirm' && confirmedTld !== raw ? current.validation.confirmation : undefined
	);
	const surface = $derived<'undo' | 'starters' | 'completion' | 'correction' | 'confirm' | null>(
		accepted && raw === accepted.after
			? 'undo'
			: starters.length
				? 'starters'
				: touchChip
					? 'completion'
					: offerShown
						? 'correction'
						: tldQuestion
							? 'confirm'
							: null
	);
	// The local part's marks decide the words: umlaut copy for ä ö ü ß, accent
	// copy for any other mark (é is not an umlaut).
	const umlautKind = $derived(/[äöüßÄÖÜẞ]/.test(raw.slice(0, Math.max(raw.indexOf('@'), 0))));
	const [umlautBefore, umlautAfter] = $derived(
		chipTemplate(
			umlautKind
				? asciiOnly
					? m.emailUmlautBlocked
					: m.emailUmlaut
				: asciiOnly
					? m.emailAccentBlocked
					: m.emailAccent
		)
	);
	const transliterating = $derived(offer?.reason === 'transliterate');
	// With `asciiOnly` the transliteration is not a question: the address cannot
	// be sent as typed. Then the chip is the fix, never dismissible.
	const blockingOffer = $derived(asciiOnly && transliterating);
	// How many characters a chip may show in one row beside its prompt, ?
	// and × (the prompt at the chip's 14 px ≈ 7.5 px a character, 6.8 in the
	// chip; gaps, ?, × and the chip's padding ≈ 70 px).
	let lineWidth = $state(0);
	/**
	 * The text's size against the 16 px root those figures were measured at:
	 * at 200 % text a character is twice as wide, and a budget in fixed px
	 * let the chip overprint its „?" (WCAG 1.4.4).
	 */
	let textScale = $state(1);
	const PX = (n: number) => n * textScale;
	// The umlaut's changes sit in the local part, so its chip cannot shrink
	// around them like a domain typo's: where the frame and the whole chip do
	// not fit one row (a 320 px phone), the frame steps back. The marked
	// letters and the „?" still ask, and the reason stays in the spoken
	// sentence and the field's description.
	// A BLOCKING chip always keeps its words: it renders neither „?" nor ×, and
	// the row may wrap once (frame above, chip below), so the frame is never the
	// thing that gives way.
	const umlautFrameFits = $derived(
		!transliterating ||
			blockingOffer ||
			!lineWidth ||
			(offer?.address.length ?? 0) * PX(6.8) + PX(70) + (umlautBefore.length + umlautAfter.length) * PX(7.5) <= lineWidth
	);
	// A typo chip's frame steps back the same way (`yield`):
	// below about 300 px „Meintest du" and the whole address do not share a
	// row, and the address is what the person has to check, so the frame goes
	// first. The „?" still asks, and the spoken sentence keeps the words.
	const typoFrameFits = $derived(
		typoFrame !== 'yield' ||
			transliterating ||
			!lineWidth ||
			(offer?.address.length ?? 0) * PX(6.8) + PX(70) + (sm.didYouMean.length + sm.didYouMeanAfter.length) * PX(7.5) <= lineWidth
	);
	const promptChars = $derived(
		transliterating
			? (umlautFrameFits ? umlautBefore.length : 0) + umlautAfter.length
			: (typoFrameFits ? sm.didYouMean.length : 0) + sm.didYouMeanAfter.length
	);
	// The estimate is the first guess; the row is then MEASURED, and while it
	// still overflows or the browser had to cut the prompt or the chip, the
	// chip gives up characters (its middle ellipsis, never the changes).
	let shrink = $state(0);
	/**
	 * The largest `shrink` measured too wide. A clean measure steps `shrink`
	 * back down while the step below has not failed, so a shrink taken in a
	 * moment that overflowed (the line's crossfade, a font still loading)
	 * never stays: at 390 „jürgen.müller@web.de" printed „juer…ue…r@web.de"
	 * with 95 px of the row free.
	 */
	let shrinkFail = -1;
	// The umlaut chip may wrap ONCE (the „?" and × fall to a second row), so the
	// chip alone is what has to fit a row; only an address longer than that
	// elides its unchanged runs.
	// A BLOCKING chip keeps its frame. From 376 px it stays on ONE row (one middle
	// ellipsis, see fitSingleEllipsis); below, it wraps (frame above, chip below)
	// inside the reserve the line already holds, and shows the whole address.
	// The wrapped row is the frame row plus the chip row: 28 px + 1.4 text rows
	// (16.8 px each, the meta role) = 51.5 px, which the line reserves in that
	// state only, so it never sits over the CTA. One row (the usual case)
	// reserves nothing extra.
	const WRAPPED_ROWS = 2.4;
	// …and in the FIRST paint: SmartField hands the rows to the
	// group through an effect, a frame late, so the line would grow (and animate)
	// after load and a focus in that window would pin a half-grown box. Telling
	// the group now, synchronously, makes the reserve part of the first render.
	// Under `asciiOnly` the 2.4-row reserve is taken at MOUNT up to 375 px, where
	// the blocking chip wraps before it elides (`narrowPhone`), so entering the
	// blocking state moves nothing. From 376 px the chip stays on one row (one
	// middle ellipsis), so the line keeps one row like every field: a second,
	// empty row there was dead space before the action.
	const narrowAtMount =
		typeof matchMedia !== 'undefined' && matchMedia('(max-width: 375px)').matches;
	getFieldLineHost()?.rows?.(untrack(() => (asciiOnly && narrowAtMount ? WRAPPED_ROWS : 1)));
	let narrowPhone = $state(narrowAtMount);
	$effect(() => {
		if (!asciiOnly || typeof matchMedia === 'undefined') return;
		const mq = matchMedia('(max-width: 375px)');
		const set = () => (narrowPhone = mq.matches);
		set();
		mq.addEventListener?.('change', set);
		return () => mq.removeEventListener?.('change', set);
	});
	let wrapBlocking = $state(false);
	/**
	 * At the floor and still too wide (enlarged text in a narrow column, 320
	 * px at 200 %): the question's chip takes its own row and wraps its whole
	 * address there, so nothing of it is lost (WCAG
	 * 1.4.4). The blocking chip has its own last resort (`wrapBlocking`).
	 */
	let chipWrap = $state(false);
	// From 376 px on a blocking chip never wraps: one row, one middle ellipsis,
	// down to its first 3 local characters and the whole domain.
	const blockingMin = $derived(blockingChipFloor(offer?.address ?? ''));
	// Below 376 the reserve for a wrapped chip is already held, so the chip does not
	// elide first: it wraps and shows the whole address (elided only if a whole row is too short).
	const blockingFloor = $derived(
		narrowPhone && !wrapBlocking ? (offer?.address.length ?? 0) : blockingMin
	);
	const chipChars = $derived(
		lineWidth && !chipWrap
			? transliterating
				? blockingOffer && !wrapBlocking
					? Math.max(blockingFloor, (offer?.address.length ?? 0) - shrink)
					: Math.max(12, Math.floor((lineWidth - PX(24)) / PX(6.8)) - shrink)
				: Math.max(12, Math.floor((lineWidth - PX(70) - promptChars * PX(7.5)) / PX(6.8)) - shrink)
			: Infinity
	);
	$effect(() => {
		void raw;
		void offer?.address;
		void lineWidth;
		shrink = 0;
		shrinkFail = -1;
		wrapBlocking = false;
		chipWrap = false;
	});
	// The wrapped chip: on its own row, its address wrapping inside it. Set
	// again whenever the line swaps its cell (the crossfade mounts a new one).
	$effect(() => {
		if (!chipWrap) return;
		const line = document.querySelector<HTMLElement>(`[data-smart-for="${id}"][data-smart-line]`);
		if (!line) return;
		const apply = () => {
			// A group whose wrapped chip is gone is a plain group again.
			for (const row of line.querySelectorAll<HTMLElement>('[data-chip-wrap-row]'))
				if (!row.querySelector(':scope > [data-chip-wrap]')) row.removeAttribute('data-chip-wrap-row');
			for (const chip of line.querySelectorAll<HTMLElement>('.smart-line-cell:not([inert]) [data-smart-chip]:not(.smart-chip-x)')) {
				chip.setAttribute('data-chip-wrap', '');
				// The chip's group steps aside (CSS below): marked here, not found
				// with a :has() on every element.
				chip.parentElement?.setAttribute('data-chip-wrap-row', '');
				chip.closest<HTMLElement>('.smart-sugg')?.style.setProperty('flex-wrap', 'wrap');
			}
		};
		apply();
		const watch = new MutationObserver(apply);
		watch.observe(line, { childList: true, subtree: true });
		return () => watch.disconnect();
	});
	$effect(() => {
		if (surface !== 'correction' || chipChars === Infinity) return;
		void offer?.address;
		const chars = chipChars;
		const blocking = blockingOffer;
		const wrapped = wrapBlocking;
		let frame = 0;
		let tries = 0;
		const line = document.querySelector<HTMLElement>(`[data-smart-for="${id}"][data-smart-line]`);
		const measure = () => {
			// The live cell only: during the line's crossfade the outgoing cell
			// still holds the longer chip, and measuring it shrank the new chip
			// to its floor with half the row free.
			const live = line ? [...line.querySelectorAll<HTMLElement>('.smart-line-cell:not([inert]) .smart-sugg')] : [];
			const row = live[live.length - 1] ?? null;
			// The line's crossfade mounts the chip a moment after the state change.
			if (!row) {
				if (tries++ < 40) frame = requestAnimationFrame(measure);
				return;
			}
			if (transliterating) {
				// The frame and the chip each keep their whole width. A blocking chip
				// wraps only as the last resort; the other umlaut chip wraps freely.
				row.style.flexWrap = !blocking || wrapped ? 'wrap' : 'nowrap';
				row.querySelector<HTMLElement>('.smart-sugg-lead')?.style.setProperty('flex', 'none');
				row.querySelector<HTMLElement>('[data-smart-chip]')?.style.setProperty('flex', '0 0 auto');
			}
			// Visible boxes only: the × button's 44 px hit area (a pseudo-element
			// on a coarse pointer) reaches past the row and once counted as an
			// overflow, so the chip shrank to „jul…" with half the line free.
			const rowRight = row.getBoundingClientRect().right;
			const right = Math.max(
				0,
				...[...row.querySelectorAll<HTMLElement>('.smart-sugg-prompt, [data-smart-chip]')].map(
					(e) => e.getBoundingClientRect().right
				)
			);
			const over = Math.max(0, Math.ceil(right - rowRight));
			// The chip itself counts too: its parts stay whole until SmartSuggestion
			// measures a squeeze, so a chip held to its row's width first shows as
			// text running past its own box, before any part is elided. Text boxes
			// only, never the dismiss ×: on a coarse pointer its 44 px hit area
			// (`.hit-area::after`) makes its scrollWidth 35 against 26, so every
			// chip on a phone counted as cut, shrank to its floor and wrapped onto
			// three rows (every touch screen).
			const cut = [
				...row.querySelectorAll<HTMLElement>(
					'.smart-sugg-prompt, .smart-chip-part, [data-smart-chip]:not(.smart-chip-x)'
				)
			].some((e) => e.scrollWidth > e.clientWidth + 1);
			if (over <= 0 && !cut) {
				// Clean with characters given up: take one back while the step
				// below has not failed (each step is measured again).
				if (shrink > 0 && shrink - 1 > shrinkFail) shrink -= 1;
				return;
			}
			if (blocking && !wrapped && chars <= blockingFloor) {
				// Last resort (local part and domain labels already elided): the chip
				// takes a whole row, so what the one-row attempt gave up returns. Below
				// 376 px the 2.4-row reserve is held already; above, a wrap here is
				// the rare case that moves the CTA.
				wrapBlocking = true;
				shrink = 0;
				shrinkFail = -1;
				return;
			}
			if (chars <= (blocking && !wrapped ? blockingFloor : 12)) {
				// At the floor and still too wide (enlarged text in a narrow
				// column, 320 px at 200 %): the chip may shrink after all, its
				// longest unchanged part elided by CSS, so the ×, the „?" and the
				// changed letters stay inside the line (WCAG 1.4.10).
				if ((over > 0 || cut) && !blocking) {
					chipWrap = true;
					return;
				}
				if (over > 0) row.querySelector<HTMLElement>('[data-smart-chip]')?.style.setProperty('flex', '0 1 auto');
				return;
			}
			shrinkFail = Math.max(shrinkFail, shrink);
			shrink += Math.max(1, Math.ceil(over / PX(6.8)));
		};
		frame = requestAnimationFrame(measure);
		// The crossfade swaps the row for a new one (typing -> leave), which has
		// none of the styles above: measure again whenever the line's content changes.
		const watch = line
			? new MutationObserver(() => {
					cancelAnimationFrame(frame);
					tries = 0;
					frame = requestAnimationFrame(measure);
				})
			: undefined;
		watch?.observe(line!, { childList: true, subtree: true });
		return () => {
			watch?.disconnect();
			cancelAnimationFrame(frame);
		};
	});
	function chipParts(from: string, to: string) {
		const at = to.indexOf('@');
		const fit = blockingOffer ? fitSingleEllipsis : fitParts;
		let fitted = fit(diffParts(from, to), chipChars, at < 0 ? to.length : at);
		// Wrapped and still wider than a row: the domain ends in one deliberate „…".
		if (blockingOffer && wrapBlocking) fitted = truncateDomainEnd(fitted, chipChars);
		return fitted.map((p) => ({
			t: p.text,
			changed: p.changed,
			...(p.removed && deleteMark !== 'none' ? { removed: p.removed, removedLook: deleteMark } : {})
		}));
	}
	const chipMessages = $derived(
		transliterating
			? { didYouMean: umlautFrameFits ? umlautBefore.trimEnd() : '', didYouMeanAfter: umlautAfter }
			: typoFrameFits
				? undefined
				: { didYouMean: '' }
	);
	const why = $derived(
		umlautKind
			? asciiOnly
				? m.emailUmlautBlockedWhy
				: m.emailUmlautWhy
			: asciiOnly
				? m.emailAccentBlockedWhy
				: m.emailAccentWhy
	);
	const announceChip = $derived(
		surface === 'correction' && offer
			? transliterating && asciiOnly
				? // Blocking: the visible frame („Nur ohne Umlaute: …"), never a question.
					`${why} ${(umlautKind ? m.emailUmlautBlocked : m.emailAccentBlocked).replace('[addr]', offer.address)}`
				: (transliterating ? `${why} ` : '') + `${sm.didYouMean} ${offer.address}${sm.didYouMeanAfter}`
			: surface === 'starters'
				? m.emailStarters(starters.map((a) => a.slice(a.indexOf('@') + 1)))
				: surface === 'completion' && touchChip
				? touchChip.source === 'remembered'
					? m.emailRemembered(touchChip.full)
					: sm.acceptCompletion(touchChip.full)
				: undefined
	);

	// The shell says nothing about a field nobody has edited yet, but the
	// remembered offer appears on an untouched, empty field: say it once per
	// visit, so a screen-reader user learns the offer is there.
	let offeredThisVisit = false;
	$effect(() => {
		if (surface === 'completion' && rememberedOffer && touchChip && !offeredThisVisit) {
			offeredThisVisit = true;
			field?.say(m.emailRemembered(touchChip.full));
		}
	});

	// ── actions ────────────────────────────────────────────────────────────
	function acceptGhost() {
		const c = completion;
		if (!c || !field) return;
		pasted = false;
		if (c.source === 'remembered' || !raw) field.replace(c.full);
		else field.replace(c.tail, raw.length, raw.length);
	}
	function pick(address: string) {
		field?.replace(address);
	}
	function acceptOffer() {
		if (!offer || !field) return;
		const t = takeSuggestion(raw, offer);
		accepted = t;
		// Only the changed characters roll into place: the address repairs itself.
		field.replace(t.range.text, t.range.start, t.range.end, { roll: true });
		caretToEnd();
	}
	/** After a take the person goes on from the end, never from inside the domain. */
	function caretToEnd() {
		const el = input;
		if (!el || el.ownerDocument.activeElement !== el) return;
		el.setSelectionRange(el.value.length, el.value.length);
		caretAtEnd = true;
	}
	function dismissOffer() {
		if (!offer) return;
		dismissed.add(offer.forDomain);
		answered = raw;
	}
	function undoOffer() {
		const t = accepted;
		if (!t || !field) return;
		const u = undoTaken(t, raw);
		dismissed.add(t.forDomain);
		accepted = null;
		if (!u) return;
		// The undo answers the question: the typed address is what the person meant.
		answered = raw.slice(0, u.start) + u.text + raw.slice(u.end);
		// Going back to what was typed is not taking a suggestion: no bloom and
		// nothing said, but settled at once (the check, not a second of ring).
		field.replace(u.text, u.start, u.end, { roll: true, rest: 'quiet' });
	}
	function onescape() {
		if (ghost || touchChip) {
			pasted = true; // hide it until the next keystroke
			return true;
		}
		return false;
	}

	function handleState(s: SmartFieldState<EmailParts>) {
		raw = field?.getRaw() ?? raw;
		shellHeld = s.softStopped;
		asked = s.asked !== null;
		if (accepted && raw !== accepted.after) accepted = null;
		if (input) caretAtEnd = input.selectionEnd === input.value.length;
		onstate?.(s);
	}

	// ── the platform: pointer, paste, caret, the guard ────────────────────
	let armTimer: ReturnType<typeof setTimeout> | undefined;
	function handleFocus() {
		focused = true;
		clearTimeout(armTimer);
		armTimer = setTimeout(() => (rememberArmed = true), 300);
	}
	function handleLeave() {
		focused = false;
		rememberArmed = false;
		offeredThisVisit = false;
		clearTimeout(armTimer);
		accepted = null;
		// The resting field shows the address from its start, not the end the
		// caret was at.
		if (input) {
			input.scrollLeft = 0;
			// WebKit scrolls the caret into view again after blur.
			const el = input;
			for (const ms of [0, 60, 250, 500])
				setTimeout(() => {
					if (el.ownerDocument.activeElement !== el) el.scrollLeft = 0;
				}, ms);
		}
		onleave?.();
	}
	function handleKeydown(e: KeyboardEvent) {
		if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
			pasted = false;
			rememberArmed = true;
		}
	}

	onMount(() => {
		if (!tldsReady)
			loadIanaTlds().then(
				() => (tldsReady = true),
				// Offline or a failed chunk: the field stays lenient about endings.
				() => {}
			);
		const mq = matchMedia('(pointer: coarse)');
		coarsePointer = mq.matches;
		const onMq = () => (coarsePointer = mq.matches);
		mq.addEventListener('change', onMq);
		return () => {
			mq.removeEventListener('change', onMq);
			clearTimeout(armTimer);
		};
	});
	// The input arrives through SmartField's `bind:input`, after this
	// component's own mount: wire the platform once it is there.
	$effect(() => {
		const el = input;
		if (!el) return;
		const onPaste = () => (pasted = true);
		const onCaret = () => (caretAtEnd = el.selectionEnd === el.value.length);
		el.addEventListener('paste', onPaste);
		el.addEventListener('drop', onPaste);
		el.addEventListener('keyup', onCaret);
		el.addEventListener('pointerup', onCaret);
		el.addEventListener('select', onCaret);
		// An unfocused field shows the address from its start; WebKit re-scrolls
		// to the caret after blur, so the reset also answers its scroll event.
		// A still that acts focused keeps the caret's end in view, as real focus
		// would: resetting it fought SmartField's own scroll and left the shell's
		// edge fade on the wrong side.
		const onScroll = () => {
			if (still?.focused) return;
			if (el.scrollLeft && el.ownerDocument.activeElement !== el) el.scrollLeft = 0;
		};
		el.addEventListener('scroll', onScroll);
		const shell = el.closest<HTMLElement>('[data-slot="smart-shell"]') ?? el;
		const readScale = () =>
			(textScale = (parseFloat(getComputedStyle(el.ownerDocument.documentElement).fontSize) || 16) / 16);
		// The chip stands in the line, which keeps the column where `width` narrows
		// the frame. Until the line is there, the frame stands in for it.
		let line: HTMLElement | null = null;
		const readWidth = (): void => {
			readScale();
			if (!line?.isConnected) {
				if (line) ro?.unobserve(line);
				line = document.querySelector<HTMLElement>(`[data-smart-for="${CSS.escape(id)}"][data-smart-line]`);
				if (line) ro?.observe(line);
			}
			lineWidth = line?.clientWidth || shell.clientWidth;
		};
		const ro: ResizeObserver | null =
			typeof ResizeObserver !== 'undefined' ? new ResizeObserver(readWidth) : null;
		ro?.observe(shell);
		readWidth();
		const form = el.form;
		const g = form ? smartSubmitGuard(form, () => sm) : null;
		// „Übernommen · Rückgängig" lasts until submit.
		const offGuard = g?.subscribe(() => {
			accepted = null;
			spaceGuess = null;
			typedJoin = null;
		});
		return () => {
			el.removeEventListener('paste', onPaste);
			el.removeEventListener('drop', onPaste);
			el.removeEventListener('keyup', onCaret);
			el.removeEventListener('pointerup', onCaret);
			el.removeEventListener('select', onCaret);
			el.removeEventListener('scroll', onScroll);
			ro?.disconnect();
			offGuard?.();
		};
	});
	const hasAt = $derived(raw.includes('@'));
</script>

{#snippet emailSurface()}
	{#if surface === 'undo'}
		<SmartSuggestion
			kind="undo"
			for={id}
			onundo={undoOffer}
			messages={accepted
				? { ...smartMessages, undoName: m.emailUndoName(accepted.before) }
				: smartMessages}
		/>
	{:else if surface === 'starters'}
		<SmartSuggestion
			kind="starters"
			for={id}
			items={starters.map((s) => ({ value: s, label: s.slice(s.indexOf('@')) }))}
			onpick={pick}
			messages={{
				...smartMessages,
				// The name says the whole address that will be set, not the bare domain.
				acceptStarter: (label) => sm.acceptStarter(raw.slice(0, raw.indexOf('@')) + label)
			}}
		/>
	{:else if surface === 'completion' && touchChip}
		<SmartSuggestion
			kind="completion"
			for={id}
			value={touchChip.full}
			parts={touchChip.source === 'remembered' && rememberedLook === 'lead'
				? [{ t: touchChip.full, changed: false }]
				: chipParts(touchChip.full.slice(0, touchChip.full.length - touchChip.tail.length), touchChip.full)}
			lead={touchChip.source === 'remembered' && rememberedLook === 'lead' ? m.emailRememberedLead : undefined}
			onaccept={acceptGhost}
			messages={touchChip.source === 'remembered'
				? { ...smartMessages, acceptCompletion: m.emailRemembered }
				: smartMessages}
		/>
	{:else if surface === 'confirm' && tldQuestion}
		<SmartSuggestion kind="confirm" for={id} value={tldQuestion} onaccept={() => (answered = confirmedTld = raw)} messages={smartMessages} />
	{:else if surface === 'correction' && offer}
		<SmartSuggestion
			kind="correction"
			for={id}
			value={offer.address}
			parts={chipParts(raw, offer.address)}
			leadFit={typoFrame === 'keep' ? 'keep' : 'whole'}
			onaccept={acceptOffer}
			ondismiss={blockingOffer ? undefined : dismissOffer}
			messages={chipMessages ? { ...smartMessages, ...chipMessages } : smartMessages}
		/>
	{/if}
{/snippet}

{#snippet atGlyph()}
	<span class="email-at" data-on={hasAt || undefined}>@</span>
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
	placeholder={placeholder ?? m.emailPlaceholder}
	{describedBy}
	{invalid}
	{hint}
	{label}
	{seededCheck}
	inputmode="email"
	autocomplete={(webauthn && autocompleteToken !== 'off'
		? `${autocompleteToken} webauthn`
		: autocompleteToken) as FullAutoFill}
	autocapitalize="off"
	enterkeyhint={enterkeyhint ?? (autocompleteToken === 'username' ? 'send' : undefined)}
	lead={lead ?? (atLead ? atGlyph : undefined)}
	{ghost}
	onghostaccept={acceptGhost}
	{onescape}
	lineRows={(asciiOnly && narrowPhone) || (blockingOffer && wrapBlocking) ? WRAPPED_ROWS : 1}
	suggestion={surface ? emailSurface : undefined}
	suggestionWhen={surface === 'correction' || surface === 'confirm' ? 'rest' : 'now'}
	suggestionAnnounce={announceChip}
	softStop={softStop ?? autocompleteToken === 'username'}
	chargeOf={emailActionCharge}
	{fieldCharge}
	{refusal}
	{problemLook}
	invalidOnLeave={asciiOnly && asciiTone === 'leave'}
	{timing}
	messages={{ ok: m.emailOk, ...smartMessages }}
	onstate={handleState}
	onfocus={handleFocus}
	onleave={handleLeave}
	onkeydown={handleKeydown}
	class={className ? `email-shell ${className}` : 'email-shell'}
	data-testid={testId}
/>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* A left address longer than the field ends in an ellipsis, never a
		   letter cut in half beside the check; focused, it scrolls as typed.
		   A still that acts focused (data-force-state) reads as focused too. */
		:global(.email-shell .smart-input:not(:focus):not([data-force-state~='focus-visible'] *)) {
			text-overflow: ellipsis;
		}
		.email-at {
			color: var(--smart-ghost);
			transition: color var(--dur-fast) var(--ease-out);
		}
		.email-at[data-on] {
			color: var(--smart-accent, var(--primary-text));
		}
	}

	@layer aurora-states {
		@media (prefers-reduced-motion: reduce) {
			.email-at {
				transition: none;
			}
		}
	}

	@layer aurora.components {
		/* The wrapped chip (chipWrap): a row of its own, the whole address
		   wrapping inside it at any character. */
		/* The chip's own group steps aside, so the „?" and the × share the row
		   under it instead of taking a row each. */
		:global([data-chip-wrap-row]) {
			display: contents;
		}
		:global([data-chip-wrap-row] > :not([data-smart-chip])) {
			margin-inline-start: 0;
		}
		:global([data-smart-chip][data-chip-wrap]) {
			display: block !important;
			flex: 1 1 100% !important;
			max-width: 100%;
			height: auto;
			white-space: normal;
			overflow-wrap: anywhere;
			text-align: start;
		}
		:global([data-smart-chip][data-chip-wrap] > *) {
			display: inline !important;
			white-space: normal;
			overflow-wrap: anywhere;
			text-overflow: clip;
		}
	}
</style>
