<script lang="ts">
	/** Test host: one PeriodPicker under a provider with a fixed today, its value bound; `refuse` turns every change down. */
	import { untrack } from "svelte";
	import { provideAurora } from "../_shared/aurora-context.js";
	import { de } from "../../../locales/de/index.js";
	import { en } from "../../../locales/en/index.js";
	import PeriodPicker, { type PeriodPickerProps } from "./PeriodPicker.svelte";

	type Options = Omit<PeriodPickerProps, "aria-label" | "aria-labelledby">;
	let {
		locale = "en",
		value = null,
		refuse = false,
		now = () => "2026-03-18",
		...props
	}: Options & { locale?: string; refuse?: boolean; now?: () => string } = $props();

	provideAurora(() => ({
		locale,
		messages: locale.startsWith("de") ? de : en,
		today: now,
	}));

	let bound = $state(untrack(() => value));
</script>

<form>
	<PeriodPicker
		aria-label="Period"
		{...props}
		bind:value={() => bound, (next) => {
			if (!refuse) bound = next;
		}}
	/>
	<button type="reset">Reset</button>
</form>
<output>{bound ?? "null"}</output>
