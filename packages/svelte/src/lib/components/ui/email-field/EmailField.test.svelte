<script lang="ts">
	// Test harness (not exported from the kit): the sign-in form — EmailField
	// inside a FieldGroup and a charging button, as a product uses it.
	import { Button } from '../button/index.js';
	import { FieldGroup } from '../field-group/index.js';
	import type { SmartFieldState } from '../smart-field/index.js';
	import EmailField, { emailActionCharge } from './EmailField.svelte';
	import type { EmailParts } from './email.js';

	let {
		initial = '',
		remembered = [],
		asciiOnly = false,
		autocompleteToken = 'username',
		rememberedLook,
		tldAnswer,
		asciiTone,
		seededCheck
	}: {
		initial?: string;
		remembered?: string[];
		asciiOnly?: boolean;
		autocompleteToken?: 'email' | 'username';
		rememberedLook?: 'lead' | 'address';
		tldAnswer?: 'leave' | 'confirm';
		asciiTone?: 'now' | 'leave';
		seededCheck?: boolean;
	} = $props();

	// svelte-ignore state_referenced_locally
	let value = $state(initial);
	let s = $state<SmartFieldState<EmailParts> | null>(null);
	let posted = $state('');
	let softStopped = $state(false);
	let held = $state<boolean[]>([]);
	let form = $state<HTMLFormElement>();
</script>

<form
	bind:this={form}
	onsubmit={(e) => {
		e.preventDefault();
		posted = String(new FormData(form).get('email') ?? '');
	}}
>
	<FieldGroup label="E-Mail-Adresse" for="email" hint="Die Adresse, mit der du im Verein bist." required>
		{#snippet children({ describedBy, invalid })}
			<EmailField
				id="email"
				name="email"
				bind:value
				bind:softStopped
				onsoftstop={(h) => (held = [...held, h])}
				{remembered}
				{rememberedLook}
				{tldAnswer}
				{asciiTone}
				{seededCheck}
				{asciiOnly}
				{autocompleteToken}
				required
				{describedBy}
				{invalid}
				onstate={(x) => (s = x)}
			/>
		{/snippet}
	</FieldGroup>
	<Button type="submit" data-testid="go" chargeFor="email">
		{softStopped ? 'Trotzdem senden' : 'Link senden'}
	</Button>
	<button type="button" data-testid="elsewhere">anderswo</button>
	<button type="button" data-testid="restore" onclick={() => (value = initial)}>zurück auf den Stand</button>
</form>
<output data-testid="value">{value}</output>
<output data-testid="verdict">{s?.verdict ?? ''}</output>
<output data-testid="charge">{emailActionCharge(s)}</output>
<output data-testid="line">{s?.line?.voice ?? ''}</output>
<output data-testid="posted">{posted}</output>
<output data-testid="held">{held.join(',')}</output>
