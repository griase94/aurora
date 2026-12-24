<!--
	@component
	IbanText — an IBAN to read (a member's Stammdaten, a list row), set the way
	IbanField sets the value it holds: the paper format's groups of four, the
	text-id figures (0/O and 1/I/l never pass for each other), and a word space
	between the groups. Where the field has `tightGroups`, give it here too, so
	a value reads the same typed and shown.

	It breaks only BETWEEN groups, never inside one: the member rail cut
	„…0130 0" at 390 and ran past its card at every width with one unbroken run.
-->
<script lang="ts">
	import { cn } from '../../../utils.js';
	import { formatIban } from './iban.js';

	let {
		value,
		tightGroups = false,
		class: className
	}: {
		value: string;
		/** The space between the groups a little tighter (−0.12em), as IbanField's. Default `false`. */
		tightGroups?: boolean;
		class?: string;
	} = $props();

	const groups = $derived(formatIban(value).split(' ').filter(Boolean));
</script>

<span class={cn('text-id iban-text', tightGroups && 'iban-text-tight', className)} data-slot="iban-text"
	>{#each groups as group, i (i)}{i > 0 ? ' ' : ''}<span class="whitespace-nowrap">{group}</span
		>{/each}</span
>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.iban-text {
			font-variant-numeric: tabular-nums;
		}
		.iban-text-tight {
			word-spacing: -0.12em;
		}
	}
</style>
