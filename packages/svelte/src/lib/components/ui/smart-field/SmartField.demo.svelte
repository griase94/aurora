<script lang="ts">
	// Story demo (not exported from the kit): the foundation driven by the two
	// demo masks in demo-masks.ts — a closed member number with a charging
	// button, and an open colour word with ghost, correction chip, undo and
	// soft stop. Every foundation switch is a prop, so each story (and each of
	// the owner's three open questions) is one line.
	import { tick } from 'svelte';
	import { Button } from '../button/index.js';
	import { FieldGroup } from '../field-group/index.js';
	import SmartField, {
		type FieldCharge,
		type RefusalMode,
		type SmartFieldState
	} from './SmartField.svelte';
	import { smartSubmitGuard } from './submit-guard.js';
	import ColourField from './SmartField.colour.demo.svelte';
	import SmartMoment from './SmartMoment.svelte';
	import type { ProblemLook } from './problem-look.js';
	import { memberNoMask, validateMemberNo } from './demo-masks.js';
	import { provideDemoLanguage } from '../_shared/demo-language.js';

	// German product copy: the fields speak the German pack with it.
	provideDemoLanguage(() => 'de');

	let {
		show = 'closed',
		refusal = 'escalate',
		fieldCharge = 'ring',
		chargeMoment = 'in-place',
		problemAtRest = true,
		initial = ''
	}: {
		show?: 'closed' | 'open' | 'states' | 'moments';
		refusal?: RefusalMode;
		fieldCharge?: FieldCharge;
		chargeMoment?: 'in-place' | 'fly';
		problemAtRest?: boolean;
		initial?: string;
	} = $props();

	// ── closed ─────────────────────────────────────────────────────────────
	// svelte-ignore state_referenced_locally
	let member = $state(initial);
	let memberState = $state<SmartFieldState | null>(null);
	let statusEl = $state<HTMLElement | null>(null);
	let checked = $state('');
	const memberCharge = $derived(
		!memberState || memberState.verdict === 'invalid'
			? 0
			: memberState.verdict === 'valid'
				? 1
				: Number.isNaN(memberState.progress)
					? 0
					: memberState.progress
	);
	$effect(() => {
		void memberState;
		tick().then(() => {
			statusEl = document.querySelector<HTMLElement>(
				'[data-smart-for="demo-member"] [data-slot="smart-status"]'
			);
		});
	});

	// ── open ───────────────────────────────────────────────────────────────
	let colour = $state('');
	let form = $state<HTMLFormElement>();
	let softStopped = $state(false);
	let saved = $state('');
	$effect(() => {
		const f = form;
		if (!f) return;
		let off: (() => void) | undefined;
		tick().then(() => {
			const g = smartSubmitGuard(f);
			off = g.subscribe(() => (softStopped = g.softStopped));
		});
		return () => off?.();
	});

	/** Wait for an element a still's field renders on its own time (a chip at rest). */
	async function until(root: HTMLElement, sel: string, ms = 3000): Promise<HTMLElement | null> {
		const end = performance.now() + ms;
		while (performance.now() < end) {
			const el = root.querySelector<HTMLElement>(sel);
			if (el) return el;
			await new Promise((r) => setTimeout(r, 50));
		}
		return null;
	}
	const takeChip = async (root: HTMLElement) => (await until(root, 'button[aria-label^="Ändern in"]'))?.click();
</script>

<!-- German product copy: the demo provides the German pack, and lang="de"
     marks the language for screen readers. -->
{#snippet memberField(id: string, o: { label?: string; charge?: FieldCharge; look?: ProblemLook; size?: 'default' | 'hero'; refusal?: RefusalMode } = {})}
	<FieldGroup label={o.label ?? 'Mitgliedsnummer'} for={id} hint="Acht Ziffern, wie auf dem Ausweis." required>
		{#snippet children({ describedBy, invalid })}
			<SmartField
				{id}
				mask={memberNoMask}
				validate={validateMemberNo}
				lead="M-"
				inputmode="numeric"
				numeric
				required
				size={o.size ?? 'default'}
				fieldCharge={o.charge ?? 'ring'}
				problemLook={o.look}
				refusal={o.refusal ?? 'escalate'}
				{describedBy}
				{invalid}
			/>
		{/snippet}
	</FieldGroup>
{/snippet}

<!-- The sheets (moments and states) share one composition: two columns of
     22.5rem stills from 1024 px up, never a lone phone column on a wide page. -->
<div class={['flex flex-col gap-3', show === 'closed' || show === 'open' ? 'max-w-md' : 'max-w-5xl']} lang="de">

	{#if show === 'closed'}
		<form
			class="form-rows flex flex-col"
			onsubmit={(e) => {
				e.preventDefault();
				checked = member;
			}}
		>
			<FieldGroup label="Mitgliedsnummer" for="demo-member" hint="Acht Ziffern, wie auf dem Ausweis." required>
				{#snippet children({ describedBy, invalid })}
					<SmartField
						id="demo-member"
						name="member"
						mask={memberNoMask}
						validate={validateMemberNo}
						bind:value={member}
						lead="M-"
						inputmode="numeric"
						numeric
						required
						{refusal}
						{fieldCharge}
						timing={{ problemAtRest }}
						{describedBy}
						{invalid}
						onstate={(s) => (memberState = s)}
					/>
				{/snippet}
			</FieldGroup>
			<Button type="submit" size="cta" class="w-full" charge={memberCharge} {chargeMoment} chargeFrom={statusEl}
				>Ausweis prüfen</Button
			>
			<output data-testid="demo-submitted" class="text-meta text-ink-500">{checked ? `Gesendet: ${checked}` : ''}</output>
		</form>
	{:else if show === 'open'}
		<form
			bind:this={form}
			class="form-rows flex flex-col"
			onsubmit={(e) => {
				e.preventDefault();
				saved = colour;
			}}
		>
			<ColourField bind:value={colour} {refusal} {fieldCharge} {problemAtRest} />
			<Button type="submit" size="cta" class="w-full">{softStopped ? 'Trotzdem speichern' : 'Speichern'}</Button>
			<output data-testid="demo-saved" class="text-meta text-ink-500">{saved}</output>
		</form>
	{:else if show === 'moments'}
		<!-- Stills: each field acts focused (or left) and holds its moment, so the
		     page shows what a person sees while typing without running a play. -->
		<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,22.5rem),22.5rem))] justify-start gap-x-8 gap-y-6">
			<SmartMoment title="Typing: the ring fills" how="Typed 2026, four of eight digits." type="2026">
				{@render memberField('m-ring')}
			</SmartMoment>
			<SmartMoment title="A refused key, mid-pop" how="Typed 2026, then a. The lead tints, the line says why." type="2026a">
				{@render memberField('m-refuse')}
			</SmartMoment>
			<SmartMoment title="Complete: the check" how="All eight digits; the ring bloomed into the check." type="20260718" frozen={false}>
				{@render memberField('m-check')}
			</SmartMoment>
			<SmartMoment title="Complete but wrong, at rest" how="20260717 and a pause: a failed check digit is definitive." type="20260717" frozen={false}>
				{@render memberField('m-wrong')}
			</SmartMoment>
			<SmartMoment title="Left too early" how="Typed 202607, then Tab: the red look (shipped)." type="202607" leave>
				{@render memberField('m-leave')}
			</SmartMoment>
			<SmartMoment title="Left too early, amber look" how="The same under the amber look." type="202607" leave>
				{@render memberField('m-leave-a', { look: 'amber' })}
			</SmartMoment>
			<SmartMoment title="Ghost and its key" how="Typed Tü: → or End takes “rkis”." type="Tü" target="#m-ghost">
				<ColourField id="m-ghost" />
			</SmartMoment>
			<SmartMoment title="A question: the chip and the quiet ?" how="Typed Gürn and paused." type="Gürn" frozen={false} target="#m-chip">
				<ColourField id="m-chip" />
			</SmartMoment>
			<SmartMoment title="Taken: the undo line" how="The chip taken; Rückgängig brings Gürn back." type="Gürn" frozen={false} target="#m-undo" then={takeChip}>
				<ColourField id="m-undo" />
			</SmartMoment>
			<SmartMoment title="Charge on the edge" how="fieldCharge=&quot;edge&quot;, typed 2026." type="2026">
				{@render memberField('m-edge', { charge: 'edge' })}
			</SmartMoment>
			<SmartMoment title="Ring and edge together" how="fieldCharge=&quot;ring+edge&quot;, typed 202607." type="202607">
				{@render memberField('m-both', { charge: 'ring+edge' })}
			</SmartMoment>
			<SmartMoment title="Hero, typing" how="size=&quot;hero&quot;, typed 2026 07." type="202607">
				{@render memberField('m-hero', { size: 'hero' })}
			</SmartMoment>
			<SmartMoment title="Refusal, tint only" how="refusal=&quot;tint&quot;, typed 2026a: the lead tints, no glyph." type="2026a">
				{@render memberField('m-tint', { refusal: 'tint' })}
			</SmartMoment>
			<SmartMoment title="Refusal, pop" how="refusal=&quot;pop&quot;, typed 2026a: the glyph pops, no tint on the affix, a repeat never wiggles." type="2026a">
				{@render memberField('m-pop', { refusal: 'pop' })}
			</SmartMoment>
		</div>
		<div class="mt-8 grid gap-3" data-testid="demo-charge-strip">
			<p class="text-meta text-ink-500 m-0">The bound Button, held at its charge; chargeFor gives it the field's value.</p>
			<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-x-6 gap-y-4">
				{#each [{ c: 0, t: 'Empty: nothing to send yet' }, { c: 0.5, t: 'Half: four of eight digits' }, { c: 1, t: 'Full: the value is right' }] as step (step.c)}
					<figure class="m-0 grid gap-2">
						<Button type="button" size="cta" class="w-full" charge={step.c} chargeQuiet>Ausweis prüfen</Button>
						<figcaption class="text-meta text-ink-500">{step.t}</figcaption>
					</figure>
				{/each}
				<!-- The look the empty one must never be mistaken for. -->
				<figure class="m-0 grid gap-2">
					<Button type="button" size="cta" class="w-full" disabled>Ausweis prüfen</Button>
					<figcaption class="text-meta text-ink-500">Disabled, for comparison</figcaption>
				</figure>
			</div>
		</div>
	{:else}
		<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,22.5rem),22.5rem))] justify-start gap-x-8 gap-y-6">
			<SmartMoment title="Disabled" focused={false}>
				<FieldGroup label="Mitgliedsnummer" for="demo-s1">
					{#snippet children({ describedBy })}
						<SmartField id="demo-s1" mask={memberNoMask} validate={validateMemberNo} value="20260718" lead="M-" disabled numeric {describedBy} />
					{/snippet}
				</FieldGroup>
			</SmartMoment>
			<SmartMoment title="Read-only" how="No check; what the value says stays as information." focused={false}>
				<FieldGroup label="Mitgliedsnummer" for="demo-s2">
					{#snippet children({ describedBy })}
						<SmartField id="demo-s2" mask={memberNoMask} validate={validateMemberNo} value="20260718" lead="M-" readonly numeric {describedBy} />
					{/snippet}
				</FieldGroup>
			</SmartMoment>
			<SmartMoment title="Rejected by the server" focused={false}>
				<FieldGroup label="Mitgliedsnummer" for="demo-s3" error="Diese Nummer ist gekündigt.">
					{#snippet children({ describedBy, invalid })}
						<SmartField id="demo-s3" mask={memberNoMask} validate={validateMemberNo} value="20260718" lead="M-" numeric {describedBy} {invalid} />
					{/snippet}
				</FieldGroup>
			</SmartMoment>
			<SmartMoment title="Checking" how="The spinner after 300 ms; nothing is confirmed yet." focused={false}>
				<FieldGroup label="Mitgliedsnummer" for="demo-s4">
					{#snippet children({ describedBy })}
						<SmartField id="demo-s4" mask={memberNoMask} validate={validateMemberNo} value="20260718" lead="M-" resolving check={false} numeric {describedBy} />
					{/snippet}
				</FieldGroup>
			</SmartMoment>
			<SmartMoment title="Prefilled, incomplete" how="Never touched: it waits for leave or a submit." focused={false}>
				<FieldGroup label="Mitgliedsnummer" for="demo-s5" hint="Acht Ziffern, wie auf dem Ausweis.">
					{#snippet children({ describedBy, invalid })}
						<SmartField id="demo-s5" mask={memberNoMask} validate={validateMemberNo} value="202607" lead="M-" numeric {describedBy} {invalid} />
					{/snippet}
				</FieldGroup>
			</SmartMoment>
			<SmartMoment title="Hero" how="size=&quot;hero&quot;: one value, at text-title." focused={false}>
				<FieldGroup label="Mitgliedsnummer" for="demo-s6">
					{#snippet children({ describedBy, invalid })}
						<SmartField id="demo-s6" size="hero" mask={memberNoMask} validate={validateMemberNo} value="20260718" lead="M-" numeric {describedBy} {invalid} />
					{/snippet}
				</FieldGroup>
			</SmartMoment>
		</div>
	{/if}
</div>
