<script lang="ts">
	import { Button } from "@aurora/svelte/button";
	import { ConfirmDialog } from "@aurora/svelte/confirm-dialog";
	import * as Field from "@aurora/svelte/field";
	import { Input } from "@aurora/svelte/input";
	import { toast } from "@aurora/svelte/toast";

	/** Twelve seconds: long enough to read a confirmation that names people. */
	const FEEDBACK_TOAST_MS = 12_000;

	let members = $state(["Ada Amsel", "Bela Birke", "Cleo Clever"]);
	let name = $state("");
	let leaving = $state("");
	let asking = $state(false);
	let removing = $state(false);

	function addMember() {
		if (!name.trim()) return;
		members.push(name.trim());
		toast.success(`${name.trim()} is a member now`, { duration: FEEDBACK_TOAST_MS });
		name = "";
	}

	async function removeMember() {
		removing = true;
		await new Promise((done) => setTimeout(done, 300));
		members = members.filter((m) => m !== leaving);
		removing = false;
		toast.info(`${leaving} left. Ask for the key to the shed.`, { duration: Infinity });
	}
</script>

<svelte:head><title>Members · Toolshed</title></svelte:head>

<main class="mx-auto max-w-2xl px-4 py-6">
	<h1 class="text-title">Members</h1>
	<section data-field-style="crisp" class="mt-4 grid gap-3">
		<Field.Root name="member">
			<Field.Label>New member</Field.Label>
			<Input bind:value={name} />
		</Field.Root>
		<div><Button onclick={addMember}>Add</Button></div>
	</section>
	<ul class="mt-6 grid gap-2">
		{#each members as member (member)}
			<li class="flex items-center justify-between gap-3">
				<span class="text-body">{member}</span>
				<Button
					variant="secondary"
					onclick={() => {
						leaving = member;
						asking = true;
					}}>Remove</Button
				>
			</li>
		{/each}
	</ul>
</main>

<ConfirmDialog
	bind:open={asking}
	title={`Remove ${leaving}?`}
	consequence="They can no longer borrow tools. Their past loans stay on record."
	confirmLabel="Remove"
	loading={removing}
	onConfirm={removeMember}
/>
