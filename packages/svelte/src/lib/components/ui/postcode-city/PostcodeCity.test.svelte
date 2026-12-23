<script lang="ts">
	// Test harness (not exported from the kit): a donor's address as a
	// product uses it, inside a form, with the bound values printed.
	import type { DerivationOptions } from './city-derivation.js';
	import type { PostcodeCountry } from './postcode.js';
	import type { ResolvePostcode } from './resolver.js';
	import PostcodeCity, { type PostcodeCityState } from './PostcodeCity.svelte';

	let {
		resolvePostcode,
		country = 'DE',
		initialPostcode = '',
		initialCity = '',
		derivation,
		autocompleteSection,
		required = false,
		errors,
		prepare,
		enterkeyhint,
		hints,
		seededCheck
	}: {
		resolvePostcode?: ResolvePostcode;
		country?: PostcodeCountry;
		initialPostcode?: string;
		initialCity?: string;
		derivation?: DerivationOptions;
		autocompleteSection?: string;
		required?: boolean;
		errors?: { postcode?: string; city?: string };
		prepare?: () => void;
		enterkeyhint?: { postcode?: 'next' | 'done'; city?: 'next' | 'done' };
		hints?: { postcode?: string; city?: string };
		seededCheck?: boolean;
	} = $props();

	// svelte-ignore state_referenced_locally
	let postcode = $state(initialPostcode);
	// svelte-ignore state_referenced_locally
	let city = $state(initialCity);
	let s = $state<PostcodeCityState | null>(null);
	let posted = $state('');
	let submits = $state(0);
	let form = $state<HTMLFormElement>();
</script>

<form
	bind:this={form}
	onsubmit={(e) => {
		e.preventDefault();
		submits++;
		const data = new FormData(form);
		posted = `${data.get('plz') ?? ''}|${data.get('ort') ?? ''}`;
	}}
>
	<PostcodeCity
		idPrefix="donor"
		postcodeName="plz"
		cityName="ort"
		bind:postcode
		bind:city
		{resolvePostcode}
		{country}
		{derivation}
		{autocompleteSection}
		{required}
		{errors}
		{prepare}
		{enterkeyhint}
		{hints}
		{seededCheck}
		onstate={(x) => (s = x)}
	/>
	<button type="submit">Weiter</button>
	<button
		type="button"
		data-testid="restore"
		onclick={() => {
			postcode = initialPostcode;
			city = initialCity;
		}}>zurück auf den Stand</button
	>
</form>
<output data-testid="postcode">{postcode}</output>
<output data-testid="city">{city}</output>
<output data-testid="verdict">{s?.postcode.verdict ?? ''}</output>
<output data-testid="derived">{s?.city.derived ? 'yes' : 'no'}</output>
<output data-testid="posted">{posted}</output>
<output data-testid="submits">{submits}</output>
