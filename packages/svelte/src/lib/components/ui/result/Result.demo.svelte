<script lang="ts">
	// An invented form that gives way to its result, and comes back for the next one.
	import { onDestroy, tick } from "svelte";
	import { CARD_PAD, CARD_SURFACE } from "../card-class.js";
	import { Button } from "../button/index.js";
	import { FieldGroup } from "../field-group/index.js";
	import { Input } from "../input/index.js";
	import { Result } from "./index.js";

	const uid = $props.id();
	let sending = $state(false);
	let sent = $state(false);
	let first = $state<HTMLInputElement | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(timer));

	function send(event: SubmitEvent) {
		event.preventDefault();
		if (sending) return;
		sending = true;
		timer = setTimeout(() => {
			sending = false;
			sent = true;
		}, 700);
	}

	async function another() {
		sent = false;
		await tick();
		first?.focus();
	}
</script>

<div class="{CARD_SURFACE} {CARD_PAD} mx-auto w-full max-w-md">
	{#if sent}
		<Result title="Expense submitted" headingLevel={3} focusTitle class="py-6">
			We’ll check it this week and write to you.
			{#snippet actions()}
				<Button>Back to expenses</Button>
				<Button variant="ghost" onclick={another}>Submit another</Button>
			{/snippet}
		</Result>
	{:else}
		<form onsubmit={send} class="flex flex-col gap-5">
			<h3 class="m-0 text-title-s font-semibold text-ink-900">Submit an expense</h3>
			<FieldGroup label="What was it for?" for="{uid}-for">
				{#snippet children({ describedBy, invalid })}
					<Input bind:ref={first} id="{uid}-for" value="Paint for the stage" aria-describedby={describedBy} aria-invalid={invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Paid to" for="{uid}-to">
				{#snippet children({ describedBy, invalid })}
					<Input id="{uid}-to" value="Harbour Paints" aria-describedby={describedBy} aria-invalid={invalid} />
				{/snippet}
			</FieldGroup>
			<Button type="submit" pending={sending}>Submit</Button>
		</form>
	{/if}
</div>
