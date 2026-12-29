<script lang="ts">
	// Story demo (not exported from the kit): the GENERAL progress-capable field
	// (owner decision, 08.10). A product writes no Mask: `validate` (and `refuse`) on a
	// SmartField gives the ring, the check, the refusal and the line; the
	// button charges from it by id. Beside it, a plain kit Input with
	// `{@attach refusal(rule)}`: the same refusal for any text control.
	import { Button } from '../button/index.js';
	import { FieldGroup } from '../field-group/index.js';
	import { Input } from '../input/index.js';
	import { SmartField, refusal, type Validation } from './index.js';
	import { provideDemoLanguage } from '../_shared/demo-language.js';

	// German product copy: the fields speak the German pack with it.
	provideDemoLanguage(() => 'de');

	let { fieldCharge = 'ring' }: { fieldCharge?: 'ring' | 'edge' | 'ring+edge' | 'none' } = $props();

	// A six-digit voucher: honest progress per digit, valid at six.
	const validate = (raw: string): Validation =>
		!raw
			? { verdict: 'empty', progress: 0 }
			: raw.length < 6
				? {
						verdict: 'partial',
						progress: raw.length / 6,
						problem: raw.length === 5 ? 'Da fehlt noch eine Ziffer.' : `Da fehlen noch ${6 - raw.length} Ziffern.`
					}
				: { verdict: 'valid', progress: 1, canonical: raw, closed: true, confirmation: 'Gutschein gefunden.' };
	const voucher = (ch: string, raw: string) =>
		!/\d/.test(ch)
			? 'Gutscheincodes haben nur Ziffern.'
			: raw.length >= 6
				? 'Sechs Ziffern, mehr hat kein Code.'
				: null;
	const memberDigits = (ch: string) => (/\d/.test(ch) ? null : 'Hier gehen nur Ziffern.');

	let code = $state('');
	let redeemed = $state('');
	let member = $state('');
</script>

<div class="flex max-w-md flex-col gap-6" lang="de">
	<form
		class="form-rows flex flex-col"
		onsubmit={(e) => {
			e.preventDefault();
			redeemed = code;
		}}
	>
		<FieldGroup label="Gutscheincode" for="gen-code" hint="Sechs Ziffern, steht auf der Karte." required>
			{#snippet children({ describedBy, invalid })}
				<SmartField
					id="gen-code"
					name="code"
					{validate}
					refuse={voucher}
					bind:value={code}
					inputmode="numeric"
					numeric
					required
					{fieldCharge}
					{describedBy}
					{invalid}
				/>
			{/snippet}
		</FieldGroup>
		<Button type="submit" size="cta" class="w-full" chargeFor="gen-code">Einlösen</Button>
		<output data-testid="general-redeemed" class="text-meta text-ink-500">{redeemed}</output>
	</form>

	<FieldGroup label="Mitgliedsnummer (Input)" for="gen-member" hint="Nur Ziffern, wie auf dem Ausweis.">
		{#snippet children({ describedBy })}
			<Input
				id="gen-member"
				bind:value={member}
				inputmode="numeric"
				aria-describedby={describedBy}
				{@attach refusal(memberDigits)}
			/>
		{/snippet}
	</FieldGroup>
</div>

<!-- Fence sentinel for tests/unit/kit-app-css-leak.test.ts (the *.demo.svelte
     fence in src/app.css). This file is its only writer and the app's CSS must
     never contain it: rotate-[37deg] -->
