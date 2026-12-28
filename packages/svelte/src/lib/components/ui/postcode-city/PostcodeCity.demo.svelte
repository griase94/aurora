<script lang="ts" module>
	import type { ResolvePostcode as ResolvePlz } from './resolver.js';

	/** The postcode table the stories hand over (the docs app's made-up fixture). */
	type PlzData = { resolve: ResolvePlz; prepare: (country: string) => unknown };
	const plz: { data: PlzData | null } = { data: null };

	/** Called once by the stories: the specimens' `data="plz"` reads this table. */
	export function providePlz(data: PlzData): void {
		plz.data = data;
	}
</script>

<script lang="ts">
	// Story demo (not exported from the kit): the donor's address of a
	// Zuwendungsbestätigung, with the bound values printed under the card.
	// The data is a small made-up table the stories hand over with `providePlz`
	// (apps/docs/src/lib/kit/fixtures/plz.ts, about twenty codes); a product loads its
	// own, a lazy chunk per country, on the PLZ's first focus. `fixture` is the small
	// hand-typed table the unit tests use, and the fallback when nothing was handed over. Every field switch is a
	// prop, so each story is one line. `lang` picks the pack the demo
	// provides (German by default, English for the English stories).
	import { Button } from '../button/index.js';
	import { provideDemoLanguage } from '../_shared/demo-language.js';
	import { FieldGroup, formRhythmAttrs, type FormRhythm } from '../field-group/index.js';
	import { Input } from '../input/index.js';
	import type { DerivationOptions } from './city-derivation.js';
	import type { PostcodeCountry } from './postcode.js';
	import { fixtureResolver } from './postcode-fixture.js';
	import PostcodeCity, { type PostcodeCityState } from './PostcodeCity.svelte';
	import { withLatency, type ResolvePostcode } from './resolver.js';
	import SmartMoment from '../smart-field/SmartMoment.svelte';
	import { typeInto } from '../smart-field/still.js';

	let {
		country = 'DE',
		initialPostcode = '',
		initialCity = '',
		data = 'plz',
		derivation,
		lang = 'de',
		width,
		hints,
		rhythm,
		show = 'form',
		debug = false
	}: {
		country?: PostcodeCountry;
		initialPostcode?: string;
		initialCity?: string;
		/** `plz`: the real tables; `fixture`: the hand-typed table; `none`: no resolver; `offline`: every lookup throws. */
		data?: 'plz' | 'fixture' | 'none' | 'offline';
		derivation?: DerivationOptions;
		lang?: 'de' | 'en';
		/** A narrow column in px (the 320 px story). */
		width?: number;
		hints?: { postcode?: string; city?: string };
		/** The form's pitch; `regular` keeps room for a sentence under every field. */
		rhythm?: FormRhythm;
		/** `moments`: the stills sheet of the row's own states. */
		show?: 'form' | 'moments' | 'voice' | 'variants';
		/** The readout under the form (postcode, city, derived, sent): for the play stories, never a Read surface. */
		debug?: boolean;
	} = $props();

	provideDemoLanguage(() => lang);

	const offline: ResolvePostcode = async () => {
		throw new Error('offline');
	};
	// svelte-ignore state_referenced_locally
	const resolvePostcode =
		data === 'plz'
			? (plz.data?.resolve ?? fixtureResolver)
			: data === 'fixture'
				? withLatency(fixtureResolver, 120)
				: data === 'offline'
					? offline
					: undefined;

	// svelte-ignore state_referenced_locally
	let postcode = $state(initialPostcode);
	// svelte-ignore state_referenced_locally
	let city = $state(initialCity);
	let s = $state<PostcodeCityState | null>(null);
	let sent = $state('');
	const en = $derived(lang === 'en');

	// Stills: the fixture answers at once; one resolver never answers (the spinner).
	const never: ResolvePostcode = () => new Promise(() => {});
	const tick = () => new Promise((r) => setTimeout(r, 30));
	/** Type into one half of a still's row (the PLZ is a smart field, the Ort a plain input). */
	const into = (root: HTMLElement, half: 'postcode' | 'city', text: string, how: 'type' | 'paste' = 'type') => {
		const el = root.querySelector<HTMLInputElement>(`input[id$="-${half}"]`);
		if (el) typeInto(el, text, how);
	};
	const ortThenPlz = (ort: string, plz: string) => async (root: HTMLElement) => {
		into(root, 'city', ort);
		root.querySelector<HTMLInputElement>('input[id$="-city"]')?.blur();
		await tick();
		into(root, 'postcode', plz);
	};
	const openMore = async (root: HTMLElement) => {
		for (let i = 0; i < 60; i++) {
			const more = [...root.querySelectorAll<HTMLButtonElement>('[data-smart-chip]')].find((b) => b.textContent?.includes('weitere'));
			if (more) return more.click();
			await tick();
		}
	};
</script>

{#snippet row(prefix: string, o: { resolver?: ResolvePostcode; errors?: { postcode?: string; city?: string }; required?: boolean; derivation?: DerivationOptions } = {})}
	<PostcodeCity idPrefix={prefix} resolvePostcode={o.resolver ?? fixtureResolver} errors={o.errors} required={o.required} derivation={o.derivation} />
{/snippet}

{#if show === 'variants'}
	<!-- The derivation options as stills, so the Handbuch shows them without a play. -->
	<div {lang} class="grid max-w-5xl grid-cols-[repeat(auto-fill,minmax(min(100%,22rem),1fr))] gap-x-8 gap-y-6">
		<SmartMoment title="One town, filled (default)" how="80331: München arrives in the Ort." type="80331" frozen={false} target="#pd-fill-postcode">
			{@render row('pd-fill')}
		</SmartMoment>
		<SmartMoment title="One town, offered" how="derivation single „offer“: the town as a chip to take." type="80331" frozen={false} target="#pd-offer-postcode">
			{@render row('pd-offer', { derivation: { single: 'offer' } })}
		</SmartMoment>
		<SmartMoment title="Several towns as chips (default)" how="23730: the towns that fit as chips." type="23730" frozen={false} target="#pd-chips-postcode">
			{@render row('pd-chips')}
		</SmartMoment>
		<SmartMoment title="Several towns as a list" how="derivation several „list“: the Ort's list opens." type="23730" frozen={false} target="#pd-list-postcode" then={openMore}>
			<div class="pb-48">{@render row('pd-list', { derivation: { several: 'list' } })}</div>
		</SmartMoment>
	</div>
{:else if show === 'voice'}
	<!-- The row's sentences in the given language and column width, as stills. -->
	<div {lang} class="flex flex-col gap-6" style:max-width={width ? `${width}px` : '34rem'}>
		<SmartMoment title="Several towns" type="23730" frozen={false} target="#pv-chips-postcode">
			{@render row('pv-chips')}
		</SmartMoment>
		<SmartMoment title="The town does not fit" frozen={false} target="#pv-mis-postcode" then={ortThenPlz('Hamburg', '80331')}>
			{@render row('pv-mis')}
		</SmartMoment>
		<SmartMoment title="An unknown postcode" type="99999" frozen={false} target="#pv-unknown-postcode">
			{@render row('pv-unknown')}
		</SmartMoment>
		<SmartMoment title="Left too early" type="803" leave target="#pv-leave-postcode">
			{@render row('pv-leave')}
		</SmartMoment>
	</div>
{:else if show === 'moments'}
	<div {lang} class="grid max-w-5xl grid-cols-[repeat(auto-fill,minmax(min(100%,22rem),1fr))] gap-x-8 gap-y-6">
		<SmartMoment title="Typing the PLZ" how="Three of five digits." type="803" target="#pm-ring-postcode">
			{@render row('pm-ring')}
		</SmartMoment>
		<SmartMoment title="Looking the town up" how="The spinner after 300 ms; nothing is confirmed yet." type="80331" target="#pm-spin-postcode">
			{@render row('pm-spin', { resolver: never })}
		</SmartMoment>
		<SmartMoment title="One town: it arrives in the Ort" how="80331: München, and the line says where from." type="80331" frozen={false} target="#pm-one-postcode">
			{@render row('pm-one')}
		</SmartMoment>
		<SmartMoment title="Several towns: chips" how="23730: four towns; the chips that fit, the rest behind „weitere …“." type="23730" frozen={false} target="#pm-chips-postcode">
			{@render row('pm-chips')}
		</SmartMoment>
		<SmartMoment title="Many towns: chips and „weitere …“" how="24594: eleven towns; as many chips as fit, then „weitere …“." type="24594" frozen={false} target="#pm-many-postcode">
			{@render row('pm-many')}
		</SmartMoment>
		<SmartMoment title="The list" how="“weitere …” opens the Ort's list." type="24594" frozen={false} target="#pm-list-postcode" then={openMore}>
			<div class="pb-64">{@render row('pm-list')}</div>
		</SmartMoment>
		<SmartMoment title="A PLZ the data does not know" how="99999: a soft hint, never a block." type="99999" frozen={false} target="#pm-unknown-postcode">
			{@render row('pm-unknown')}
		</SmartMoment>
		<SmartMoment title="The Ort typed first does not fit" how="Hamburg, then 80331: a question, never a change." frozen={false} target="#pm-mis-postcode" then={ortThenPlz('Hamburg', '80331')}>
			{@render row('pm-mis')}
		</SmartMoment>
		<SmartMoment title="Several towns, none of them the Ort" how="Pelzerhaken, then 23730: the chips, and „Nein, passt so“." frozen={false} target="#pm-mis2-postcode" then={ortThenPlz('Pelzerhaken', '23730')}>
			{@render row('pm-mis2')}
		</SmartMoment>
		<SmartMoment title="Left too early" how="803, then Tab: red." type="803" leave target="#pm-leave-postcode">
			{@render row('pm-leave')}
		</SmartMoment>
		<SmartMoment title="A refused key" how="A letter in the PLZ: it never goes in." type="80a" target="#pm-refuse-postcode">
			{@render row('pm-refuse')}
		</SmartMoment>
		<SmartMoment title="No data (offline)" how="The lookup fails: two plain fields; a screen reader hears „Passt.“" type="80331" frozen={false} target="#pm-off-postcode">
			{@render row('pm-off', { resolver: offline })}
		</SmartMoment>
		<SmartMoment title="Rejected by the server" focused={false}>
			<PostcodeCity idPrefix="pm-err" postcode="99999" resolvePostcode={fixtureResolver} errors={{ postcode: 'Diese PLZ gibt es nicht.' }} />
		</SmartMoment>
	</div>
{:else}

<div {lang} style:max-width={width ? `${width}px` : '34rem'} class="flex flex-col gap-3">
	<form
		class="form-rows flex flex-col"
		{...formRhythmAttrs(rhythm)}
		onsubmit={(e) => {
			e.preventDefault();
			sent = `${postcode} ${city}`;
		}}
	>
		<FieldGroup label={en ? 'Street and number' : 'Straße und Hausnummer'} for="demo-street">
			{#snippet children({ describedBy, invalid })}
				<Input
					id="demo-street"
					name="street"
					autocomplete="street-address"
					value={initialCity === 'Dresden' ? 'Prager Straße 12' : 'Lindwurmstraße 12'}
					aria-describedby={describedBy}
					aria-invalid={invalid}
				/>
			{/snippet}
		</FieldGroup>
		<PostcodeCity
			idPrefix="demo"
			{country}
			bind:postcode
			bind:city
			required
			{resolvePostcode}
			prepare={data === 'plz' && plz.data ? () => plz.data?.prepare(country) : undefined}
			{derivation}
			{hints}
			onstate={(x) => (s = x)}
		/>
		<Button type="submit" chargeFor="demo" class="w-full">{en ? 'Create receipt' : 'Bestätigung erstellen'}</Button>
	</form>
	{#if debug}<dl class="grid grid-cols-[auto_1fr] gap-x-3 text-meta text-ink-500" lang="en">
		<dt>postcode</dt>
		<dd data-testid="demo-postcode">{postcode}</dd>
		<dt>city</dt>
		<dd data-testid="demo-city">{city}</dd>
		<dt>derived</dt>
		<dd data-testid="demo-derived">{s?.city.derived ? 'yes' : 'no'}</dd>
		<dt>sent</dt>
		<dd data-testid="demo-sent">{sent}</dd>
	</dl>{/if}
</div>
{/if}
