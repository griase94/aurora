<!--
	@component
	SignCaption — the amount's sign caption ("Booked as an expense with a
	minus."), an ordinary hint sentence. `indicator="dot"` adds the money
	role's dot and sets the kind in bold. The words come from the sign-caption
	message family.

	It is the Betrag's HINT, passed as FieldGroup's `hint` snippet (never a
	paragraph beside the field): under the smart line it is the line's resting
	voice, so the Betrag reserves ONE row, its line starts level with the
	date's in a HeroPair, a refusal or an error takes its place, and the
	field's `describedBy` reads the sentence. The sign box in the field is
	decoration; this sentence is what a screen reader hears about the sign
	(the caption had fallen out of the description).

	Six forms drew it by hand (entry and detail, Ausgabe, Einnahme, Spende).
-->
<script lang="ts" module>
	import { directionOf, TYPE_OF, type SignCaptionDirection, type SignCaptionType } from './direction.js';
	import { signCaptionMessages, signCaptionMessagesEn, type SignCaptionMessages } from './messages.js';
	import { useMessages } from '../_shared/aurora-context.js';

	/** What the caption's words are about; `type` for a message pack that still reads the old word. */
	const factsOf = (direction: SignCaptionDirection) => ({
		direction,
		type: TYPE_OF[direction],
		sign: signOf(direction)
	});

	/**
	 * The caption as plain text, for a description that must keep it
	 * (MoneyField `signSentence`) or a screen that shows the sign another way
	 * and still says it in FieldGroup's `hint`. Pass the sign-caption family in
	 * effect. The old words of `type` are accepted too.
	 */
	export function signCaptionText(
		direction: SignCaptionDirection | SignCaptionType,
		m: SignCaptionMessages = signCaptionMessagesEn
	): string {
		return m.caption(factsOf(directionOf(direction))).join('');
	}
	/** An expense is booked with a minus; income and donations with a plus. */
	const signOf = (direction: SignCaptionDirection): 'minus' | 'plus' => (direction === 'out' ? 'minus' : 'plus');
	const DOT: Record<SignCaptionDirection, string> = {
		out: 'bg-money-expense',
		in: 'bg-type-einnahme',
		gift: 'bg-type-spende'
	};

	export type SignCaptionProps = {
		/** `dot`: the money role's dot before the kind, set in bold. Default `none`: the sentence alone. */
		indicator?: 'none' | 'dot';
		/** Overrides of this instance's words (the signCaption family). */
		messages?: Partial<SignCaptionMessages>;
	} & (
		| {
				/** Which way the money goes: `out` is booked with a minus, `in` and `gift` with a plus. */
				direction: SignCaptionDirection;
				/**
				 * The old name of `direction`, which wins where both are set.
				 * @deprecated Use `direction`: `ausgabe` is `out`, `einnahme` is `in`, `spende` is `gift`.
				 */
				type?: SignCaptionType;
		  }
		| {
				/** Which way the money goes: `out` is booked with a minus, `in` and `gift` with a plus. */
				direction?: undefined;
				/**
				 * The old name of `direction`, which wins where both are set.
				 * @deprecated Use `direction`: `ausgabe` is `out`, `einnahme` is `in`, `spende` is `gift`.
				 */
				type: SignCaptionType;
		  }
	);
</script>

<script lang="ts">
	let { direction: directionProp, type, indicator = 'none', messages: ownMessages }: SignCaptionProps = $props();
	// One of the two is always there: the props say so, a destructured pair does not.
	const direction = $derived(directionOf((directionProp ?? type) as SignCaptionDirection | SignCaptionType));
	const t = useMessages(signCaptionMessages, () => ownMessages);
	const parts = $derived(t.caption(factsOf(direction)));
</script>

<!-- With `indicator="dot"` the dot stands inside the sentence, before the words it colours. The
     sentence starts flush with „Betrag" like every other field's line, and a sum
     or refusal that takes its place starts at the same x. Hung in the margin
     it read as a stray pixel in a dialog, and in RTL it stood on the wrong side. -->
<span class="block text-meta text-balance text-ink-500" data-slot="sign-caption" data-direction={direction} data-type={TYPE_OF[direction]}>
	{#if indicator === 'dot'}{parts[0]}<b class="font-semibold text-ink-700"><span class="me-1 inline-block size-1.5 rounded-full align-middle {DOT[direction]} forced-colors:bg-[CanvasText] forced-colors:forced-color-adjust-none" aria-hidden="true"></span>{parts[1]}</b>{parts[2]}{:else}{parts.join('')}{/if}
</span>
