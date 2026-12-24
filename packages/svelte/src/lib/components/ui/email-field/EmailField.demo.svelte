<script lang="ts">
	// Story and lab demo (not exported from the kit): the EmailField in the two
	// Verein forms it was designed for — the magic-link sign-in (username,
	// soft stop, the button that charges with the address) and the contact step
	// of an Auslage (status mails, asciiOnly like the reference app's server) —
	// plus a states sheet. Every field switch is a prop, so each story is one
	// line.
	import MailCheck from '@lucide/svelte/icons/mail-check';
	import { tick } from 'svelte';
	import { Button } from '../button/index.js';
	import { FieldGroup } from '../field-group/index.js';
	import { Input } from '../input/index.js';
	import type { FieldCharge } from '../smart-field/index.js';
	import EmailField from './EmailField.svelte';
	import SmartMoment from '../smart-field/SmartMoment.svelte';
	import { provideDemoLanguage } from '../_shared/demo-language.js';

	/** Wait for something a still's field renders on its own time (a chip at rest). */
	async function until(root: HTMLElement, sel: string, ms = 4000): Promise<HTMLElement | null> {
		const end = performance.now() + ms;
		while (performance.now() < end) {
			const el = root.querySelector<HTMLElement>(sel);
			if (el) return el;
			await new Promise((r) => setTimeout(r, 50));
		}
		return null;
	}
	const takeChip = async (root: HTMLElement) => (await until(root, 'button[data-smart-chip]'))?.click();
	const submit = async (root: HTMLElement) => {
		await until(root, 'button[data-smart-chip]');
		root.querySelector('form')?.requestSubmit();
	};
	let stopped = $state(false);

	let {
		show = 'signin',
		remembered = [],
		asciiOnly = false,
		atLead = false,
		touchCompletion = 'starters+completion',
		fieldCharge = 'ring',
		chargeMoment = 'spring',
		initial = '',
		lang = 'de'
	}: {
		show?: 'signin' | 'auslage' | 'states' | 'moments' | 'english';
		remembered?: string[];
		asciiOnly?: boolean;
		atLead?: boolean;
		touchCompletion?: 'off' | 'starters' | 'starters+completion';
		fieldCharge?: FieldCharge;
		chargeMoment?: 'spring' | 'bloom' | 'fly';
		initial?: string;
		lang?: 'de' | 'en';
	} = $props();

	// The fields speak the demo's language: German unless `lang` says English.
	provideDemoLanguage(() => lang);
	const en = $derived(lang === 'en');

	// ── sign-in ────────────────────────────────────────────────────────────
	// svelte-ignore state_referenced_locally
	let email = $state(initial);
	/** The field says when its soft stop held the submit (until the next edit). */
	let softStopped = $state(false);
	let sent = $state<string | null>(null);

	// ── Auslage ────────────────────────────────────────────────────────────
	let name = $state('');
	// svelte-ignore state_referenced_locally
	let contact = $state(initial);
	let saved = $state<string | null>(null);

	function sendLink(e: SubmitEvent) {
		e.preventDefault();
		// The form posts the ASCII payload (max@xn--mller-kva.de); the page echoes
		// what the person sees in the field (max@müller.de).
		const shown = (e.currentTarget as HTMLFormElement).querySelector<HTMLInputElement>('#signin-email')?.value;
		sent = (shown ?? String(new FormData(e.currentTarget as HTMLFormElement).get('email') ?? '')).trim();
	}
	async function change() {
		sent = null;
		await tick();
		document.getElementById('signin-email')?.focus();
	}
</script>

{#snippet ef(id: string, o: { ascii?: boolean; pointer?: 'fine' | 'coarse'; remembered?: string[]; hint?: string; label?: string } = {})}
	<FieldGroup label={o.label ?? 'E-Mail-Adresse'} for={id} hint={o.hint ?? 'Die Adresse, mit der du im Verein bist.'} required>
		{#snippet children({ describedBy, invalid })}
			<EmailField
				{id}
				asciiOnly={o.ascii}
				pointer={o.pointer ?? 'fine'}
				remembered={o.remembered ?? []}
				required
				{describedBy}
				{invalid}
			/>
		{/snippet}
	</FieldGroup>
{/snippet}

<div class={['flex w-full flex-col gap-3', show === 'moments' || show === 'states' ? 'max-w-7xl' : 'max-w-md']} {lang}>
	{#if show === 'signin'}
		{#if sent}
			<div class="flex flex-col gap-3 text-body text-ink-700" data-testid="sent">
				<p class="flex items-start gap-2">
					<MailCheck class="mt-0.5 size-4 flex-none text-(--sev-success-text)" aria-hidden="true" />
					<span>
						{en ? 'The link is on its way to' : 'Der Link ist unterwegs an'}
						<!-- A break after the @ first, inside the domain only as a last resort. -->
						<strong class="font-semibold [overflow-wrap:anywhere] text-ink-900"
							>{sent.split('@')[0]}{#if sent.includes('@')}@<wbr />{sent.slice(sent.indexOf('@') + 1)}{/if}</strong
						>.
						{en ? 'It works for 15\u00a0minutes.' : 'Er gilt 15\u00a0Minuten.'}
					</span>
				</p>
				<p>
					{en ? 'Wrong address?' : 'Falsche Adresse?'}
					<button type="button" class="hit-area font-medium text-primary-text underline underline-offset-2" onclick={change}
						>{en ? 'Change it' : 'Ändern'}</button
					>
				</p>
			</div>
		{:else}
			<form class="form-rows flex flex-col" onsubmit={sendLink}>
				<FieldGroup
					label={en ? 'Email address' : 'E-Mail-Adresse'}
					for="signin-email"
					hint={en ? 'The one you use with the club.' : 'Die Adresse, mit der du im Verein bist.'}
					required
				>
					{#snippet children({ describedBy, invalid })}
						<EmailField
							id="signin-email"
							name="email"
							bind:value={email}
							bind:softStopped
							autocompleteToken="username"
							{remembered}
							{asciiOnly}
							{atLead}
							{touchCompletion}
							{fieldCharge}
							required
							{describedBy}
							{invalid}
						/>
					{/snippet}
				</FieldGroup>
				<Button
					type="submit"
					size="cta"
					class="w-full"
					chargeFor="signin-email"
					{chargeMoment}
					data-testid="send"
				>
					{softStopped ? (en ? 'Send anyway' : 'Trotzdem senden') : en ? 'Send link' : 'Link senden'}
				</Button>
			</form>
		{/if}
	{:else if show === 'auslage'}
		<form
			class="form-rows flex flex-col"
			onsubmit={(e) => {
				e.preventDefault();
				saved = String(new FormData(e.currentTarget).get('email') ?? '');
			}}
		>
			<FieldGroup label="Dein Name" for="aus-name" required>
				{#snippet children({ describedBy, invalid })}
					<Input
						id="aus-name"
						name="name"
						bind:value={name}
						autocomplete="name"
						placeholder="Julia Berger"
						aria-describedby={describedBy}
						aria-invalid={invalid}
						required
					/>
				{/snippet}
			</FieldGroup>
			<FieldGroup
				label="E-Mail-Adresse"
				for="aus-email"
				hint="Dahin schicken wir dir jeden Schritt deiner Auslage."
				required
			>
				{#snippet children({ describedBy, invalid })}
					<EmailField
						id="aus-email"
						name="email"
						bind:value={contact}
						{remembered}
						{asciiOnly}
						{atLead}
						{touchCompletion}
						{fieldCharge}
						enterkeyhint="next"
						required
						{describedBy}
						{invalid}
					/>
				{/snippet}
			</FieldGroup>
			<Button type="submit" size="cta" class="w-full" chargeFor="aus-email" {chargeMoment}>
				Weiter
			</Button>
			{#if saved}<p class="text-meta text-ink-500" data-testid="saved">Gespeichert: {saved}</p>{/if}
		</form>
	{:else if show === 'english'}
		<!-- The English pack in the states that say something: a typo, and an address left without its @. -->
		<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-x-8 gap-y-6">
			<SmartMoment title="A typo: the chip asks" how="julia.berger@gmial.con and a pause." type="julia.berger@gmial.con" frozen={false}>
				{@render ef('en-typo', { label: 'Email address', hint: 'The one you use with the club.' })}
			</SmartMoment>
			<SmartMoment title="Left without the @" how="Typed julia.berger, then Tab." type="julia.berger" leave>
				{@render ef('en-noat', { label: 'Email address', hint: 'The one you use with the club.' })}
			</SmartMoment>
		</div>
	{:else if show === 'moments'}
		<!-- Stills: each field acts focused (or was left) and holds its moment. -->
		<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-x-8 gap-y-6">
			<SmartMoment title="Typing: the ring fills" how="Typed julia.berger, no @ yet." type="julia.berger">
				{@render ef('em-ring')}
			</SmartMoment>
			<SmartMoment title="Ghost and its key" how="Typed julia.berger@gma: → or End takes “il.com”." type="julia.berger@gma">
				{@render ef('em-ghost')}
			</SmartMoment>
			<SmartMoment title="Complete: the check" how="A known provider and a pause." type="julia.berger@web.de" frozen={false}>
				{@render ef('em-check')}
			</SmartMoment>
			<SmartMoment title="A typo: the chip asks" how="julia.berger@gmial.con and a pause." type="julia.berger@gmial.con" frozen={false}>
				{@render ef('em-typo')}
			</SmartMoment>
			<SmartMoment title="Taken: the undo line" how="The chip taken." type="julia.berger@gmial.con" frozen={false} then={takeChip}>
				{@render ef('em-undo')}
			</SmartMoment>
			<SmartMoment title="A refused key" how="A second @ after julia@web: it never goes in, the line says why." type="julia@web@">
				{@render ef('em-refuse')}
			</SmartMoment>
			<SmartMoment title="A comma becomes a dot" how="Typed julia@web, after the @." type="julia@web,">
				{@render ef('em-comma')}
			</SmartMoment>
			<SmartMoment title="Left without the @" how="Typed julia.berger, then Tab: red." type="julia.berger" leave>
				{@render ef('em-noat')}
			</SmartMoment>
			<SmartMoment title="An unknown ending, left" how="julia@web.zzq: a question, never a block." type="julia@web.zzq" leave>
				{@render ef('em-tld')}
			</SmartMoment>
			<SmartMoment title="Umlaut, the server takes ASCII only" how="asciiOnly, jürgen@web.de and a pause." type="jürgen@web.de" frozen={false}>
				{@render ef('em-ascii', { ascii: true })}
			</SmartMoment>
			<SmartMoment title="Touch: starters after the @" how="A finger, typed julia@." type="julia@">
				{@render ef('em-starters', { pointer: 'coarse' })}
			</SmartMoment>
			<SmartMoment title="Touch: the completion chip" how="A finger, typed julia.berger@gma." type="julia.berger@gma">
				{@render ef('em-tchip', { pointer: 'coarse' })}
			</SmartMoment>
			<SmartMoment title="Touch: the typo chip" how="A finger, julia.berger@gmial.con and a pause." type="julia.berger@gmial.con" frozen={false}>
				{@render ef('em-ttypo', { pointer: 'coarse' })}
			</SmartMoment>
			<SmartMoment title="A remembered address" how="Focus in an empty field; the device knows one address." frozen={false}>
				{@render ef('em-remember', { remembered: ['julia.berger@web.de'] })}
			</SmartMoment>
			<SmartMoment title="The soft stop" how="A typo, then Link senden: the action says “Trotzdem senden”." type="julia.berger@gmial.con" frozen={false} then={submit}>
				<form class="form-rows flex flex-col" onsubmit={(e) => e.preventDefault()}>
					<FieldGroup label="E-Mail-Adresse" for="em-stop" required>
						{#snippet children({ describedBy, invalid })}
							<EmailField id="em-stop" name="email" pointer="fine" softStop bind:softStopped={stopped} required {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
					<!-- The still forces the focus look on everything inside it; tabindex=-1
					     opts the action out (preview.css), so only the field wears the ring,
					     as live, where focus stays in the field. -->
					<div tabindex="-1">
						<Button type="submit" size="cta" class="w-full" chargeFor="em-stop">{stopped ? 'Trotzdem senden' : 'Link senden'}</Button>
					</div>
				</form>
			</SmartMoment>
		</div>
	{:else}
		<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] items-start gap-x-8 gap-y-4">
			<FieldGroup label="Vorbelegt (Autofill)" for="st-filled" hint="Aus deinem Profil.">
				{#snippet children({ describedBy, invalid })}
					<EmailField id="st-filled" value="julia.berger@web.de" {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Mit Tippfehler vorbelegt" for="st-typo">
				{#snippet children({ describedBy, invalid })}
					<EmailField id="st-typo" value="julia.berger@gmial.com" {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Umlaut vor dem @" for="st-umlaut">
				{#snippet children({ describedBy, invalid })}
					<EmailField id="st-umlaut" value="jürgen@web.de" {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Umlaut, Server nur ASCII" for="st-ascii">
				{#snippet children({ describedBy, invalid })}
					<EmailField id="st-ascii" value="jürgen@web.de" asciiOnly {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Vom Server abgelehnt" for="st-error" error="Diese Adresse ist schon bei einem anderen Mitglied hinterlegt.">
				{#snippet children({ describedBy, invalid })}
					<EmailField id="st-error" value="kasse@example.org" {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Gesperrt" for="st-disabled">
				{#snippet children({ describedBy })}
					<EmailField id="st-disabled" value="julia.berger@web.de" disabled {describedBy} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Nur lesen" for="st-readonly" hint="Ändern im Profil.">
				{#snippet children({ describedBy })}
					<EmailField id="st-readonly" value="julia.berger@web.de" readonly {describedBy} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Mit @ vorne" for="st-lead" hint="Das @ leuchtet, sobald es getippt ist.">
				{#snippet children({ describedBy, invalid })}
					<EmailField id="st-lead" atLead {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<div data-aurora-density="compact" class="flex flex-col gap-1.5">
				<label for="st-compact" class="text-meta font-medium text-ink-500">Ohne FieldGroup, dicht (compact)</label>
				<EmailField id="st-compact" label="E-Mail" hint="Die Zeile gehört hier dem Feld selbst." />
			</div>
			<FieldGroup label="Groß (hero)" for="st-hero" hint="Eine Adresse, sonst nichts auf der Seite.">
				{#snippet children({ describedBy, invalid })}
					<EmailField id="st-hero" size="hero" {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Groß, mit Tippfehler" for="st-hero-typo">
				{#snippet children({ describedBy, invalid })}
					<EmailField id="st-hero-typo" size="hero" value="julia.berger@gmial.com" {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
		</div>
	{/if}
</div>
