<!-- @kit-internal: a story helper, not a kit component (Atlas's register skips it). -->
<!-- A form whose button waits for its one field, and the other filled acts while they wait: one look of `data-aurora-gated`. -->
<script lang="ts">
	import { CARD_SURFACE } from "../card-class.js";
	import { FieldGroup } from "../field-group/index.js";
	import { GATED_ACTION_ROW, GateReason } from "../gate-line/index.js";
	import { Input } from "../input/index.js";
	import { Button } from "./index.js";

	let { look }: { look: "tint" | "outline" } = $props();

	const uid = $props.id();
	let purpose = $state("");
	const ready = $derived(purpose.trim().length > 0);
</script>

<section data-aurora-gated={look} class="grid content-start gap-5 bg-card p-4 sm:p-6 {CARD_SURFACE}">
	<h3 class="m-0 text-body font-semibold"><code>{look}</code></h3>
	<form class="grid gap-4" onsubmit={(e) => e.preventDefault()}>
		<FieldGroup label="Wofür war das?" for="{uid}-purpose">
			<Input id="{uid}-purpose" bind:value={purpose} autocomplete="off" placeholder="z. B. Getränke" />
		</FieldGroup>
		<div class={GATED_ACTION_ROW}>
			<Button type="submit" gated={!ready} aria-describedby={ready ? undefined : `${uid}-why`}>Ausgabe einreichen</Button>
			{#if !ready}<GateReason id="{uid}-why">Schreib erst dazu, wofür es war.</GateReason>{/if}
		</div>
	</form>
	<div class="grid gap-3">
		<div class="flex flex-wrap items-center gap-3">
			<Button tone="success" gated aria-describedby="{uid}-none">Als bezahlt markieren</Button>
			<Button tone="critical" gated aria-describedby="{uid}-none">Mitglied löschen</Button>
			<Button style="--au-button-fill: var(--au-info-fill)" gated aria-describedby="{uid}-none">Umbuchen</Button>
			<Button variant="secondary" gated aria-describedby="{uid}-none">Speichern</Button>
		</div>
		<GateReason id="{uid}-none">Wähl erst ein Mitglied aus.</GateReason>
	</div>
</section>
