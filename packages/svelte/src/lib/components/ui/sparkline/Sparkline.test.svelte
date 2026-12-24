<script lang="ts">
	/** Test host: a Sparkline over months, under the locale and the messages of a context. */
	import { provideAurora } from "../_shared/aurora-context.js";
	import type { MessagePack } from "../../../locales/types.js";
	import Sparkline, { type SparklineProps } from "./Sparkline.svelte";

	interface Month {
		name: string;
		total: number | null;
	}

	let {
		months,
		locale = "en",
		pack,
		...props
	}: { months: Month[]; locale?: string; pack?: MessagePack } & Partial<
		Pick<SparklineProps<Month>, "size" | "area" | "baseline" | "readout" | "format" | "getKey">
	> = $props();
	provideAurora(() => ({ locale, messages: pack }));
</script>

<Sparkline label="Balance" items={months} getLabel={(m) => m.name} getValue={(m) => m.total} {...props} />
