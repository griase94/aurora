<script lang="ts">
	import * as Field from "../field/index.js";
	import { Switch } from "./index.js";

	let {
		mode = "bound",
		inField = false,
		refuse = false,
		description,
		onCheckedChange,
	}: {
		mode?: "bound" | "oneway" | "function";
		inField?: boolean;
		refuse?: boolean;
		description?: string;
		onCheckedChange?: (c: boolean) => void;
	} = $props();

	let on = $state(false);
	let pending = $state(false);

	/** The save fails: the caller writes the old value back and ends pending in one tick. */
	export function fail() {
		on = !on;
		pending = false;
	}
	export function start() {
		pending = true;
	}
	export function read() {
		return on;
	}
</script>

{#if inField}
	<Field.Root for="sw" description="Sent on Mondays." error="Turn it on to continue.">
		<Field.Label>Weekly digest</Field.Label>
		<Switch bind:checked={on} {description} />
	</Field.Root>
{:else if mode === "bound"}
	<Switch bind:checked={on} {pending} {description} {onCheckedChange}>Weekly digest</Switch>
{:else if mode === "oneway"}
	<Switch checked={on} {pending} {onCheckedChange}>Weekly digest</Switch>
{:else}
	<Switch bind:checked={() => on, (v) => (on = refuse ? on : v)} {onCheckedChange}>Weekly digest</Switch>
{/if}
