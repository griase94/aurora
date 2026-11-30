<!--
	@component
	IbanText — an IBAN to read (a member's Stammdaten, a list row), set the way
	IbanField sets the value it holds: the paper format's groups of four, the
	text-id figures (0/O and 1/I/l never pass for each other), and the field's
	own group gap (−0.12em, decided), so a value reads the same typed and shown
	(the readout's word spaces were wider than the field's).

	It breaks only BETWEEN groups, never inside one: the member rail cut
	„…0130 0" at 390 and ran past its card at every width with one unbroken run.
-->
<script lang="ts">
	import { cn } from '../../../utils.js';
	import { formatIban } from './iban.js';

	let { value, class: className }: { value: string; class?: string } = $props();

	const groups = $derived(formatIban(value).split(' ').filter(Boolean));
</script>

<span class={cn('text-id iban-text', className)} data-slot="iban-text"
	>{#each groups as group, i (i)}{i > 0 ? ' ' : ''}<span class="whitespace-nowrap">{group}</span
		>{/each}</span
>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.iban-text {
			word-spacing: -0.12em;
			font-variant-numeric: tabular-nums;
		}
	}
</style>
