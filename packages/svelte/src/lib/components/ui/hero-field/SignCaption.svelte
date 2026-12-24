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
	import type { AmountType } from './AmountField.svelte';
	import { signCaptionMessages, signCaptionMessagesEn, type SignCaptionMessages } from './messages.js';
	import { useMessages } from '../_shared/aurora-context.js';

	export type SignCaptionType = Exclude<AmountType, 'neutral'>;

	/**
	 * The caption as plain text, for a description that must keep it
	 * (MoneyField `signSentence`) or a screen that shows the sign another way
	 * and still says it in FieldGroup's `hint`. Pass the sign-caption family in
	 * effect.
	 */
	export function signCaptionText(
		type: SignCaptionType,
		m: SignCaptionMessages = signCaptionMessagesEn
	): string {
		return m.caption({ type, sign: signOf(type) }).join('');
	}
	/** An expense is booked with a minus; income and donations with a plus. */
	const signOf = (type: SignCaptionType): 'minus' | 'plus' => (type === 'ausgabe' ? 'minus' : 'plus');
	const DOT: Record<SignCaptionType, string> = {
		ausgabe: 'bg-money-expense',
		einnahme: 'bg-type-einnahme',
		spende: 'bg-type-spende'
	};
</script>

<script lang="ts">
	let {
		type,
		indicator = 'none',
		messages: ownMessages
	}: {
		/** The booking type the sentence names. */
		type: SignCaptionType;
		/** `dot`: the money role's dot before the kind, set in bold. Default `none`: the sentence alone. */
		indicator?: 'none' | 'dot';
		/** Overrides of this instance's words (the signCaption family). */
		messages?: Partial<SignCaptionMessages>;
	} = $props();
	const t = useMessages(signCaptionMessages, () => ownMessages);
	const parts = $derived(t.caption({ type, sign: signOf(type) }));
</script>

<!-- With `indicator="dot"` the dot stands inside the sentence, before the words it colours. The
     sentence starts flush with „Betrag" like every other field's line, and a sum
     or refusal that takes its place starts at the same x. Hung in the margin
     it read as a stray pixel in a dialog, and in RTL it stood on the wrong side. -->
<span class="block text-meta text-balance text-ink-500" data-slot="sign-caption" data-type={type}>
	{#if indicator === 'dot'}{parts[0]}<b class="font-semibold text-ink-700"><span class="me-1 inline-block size-1.5 rounded-full align-middle {DOT[type]} forced-colors:bg-[CanvasText] forced-colors:forced-color-adjust-none" aria-hidden="true"></span>{parts[1]}</b>{parts[2]}{:else}{parts.join('')}{/if}
</span>
