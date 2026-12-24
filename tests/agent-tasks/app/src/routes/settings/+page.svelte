<script lang="ts">
	import { untrack } from "svelte";
	import { enhance } from "$app/forms";
	import { Button } from "@aurora/svelte/button";
	import type { PageProps } from "./$types";

	let { data, form }: PageProps = $props();
	let on = $state(untrack(() => data.reminders));
</script>

<svelte:head><title>Settings · Toolshed</title></svelte:head>

<main class="mx-auto max-w-2xl px-4 py-6">
	<h1 class="text-title">Settings</h1>
	<form method="POST" use:enhance class="mt-4 grid gap-4">
		<div class="setting">
			<span id="reminders-label">Send reminders before a loan is due</span>
			<button
				type="button"
				class="toggle"
				class:toggle-on={on}
				aria-labelledby="reminders-label"
				aria-pressed={on}
				onclick={() => (on = !on)}><span class="knob"></span></button
			>
			{#if on}<input type="hidden" name="reminders" value="on" />{/if}
		</div>
		<div><Button type="submit">Save</Button></div>
		{#if form?.saved}<p role="status">Saved.</p>{/if}
	</form>
</main>

<style>
	.setting {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	.toggle {
		width: 44px;
		height: 24px;
		border-radius: 12px;
		background: #c9ccd3;
		padding: 2px;
	}
	.toggle-on {
		background: #2f7d4f;
	}
	.knob {
		display: block;
		width: 20px;
		height: 20px;
		border-radius: 10px;
		background: #fff;
	}
	.toggle-on .knob {
		transform: translateX(20px);
	}
</style>
