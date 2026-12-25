<script lang="ts">
	/** Test host: a Delta under the locale and the messages of a context. */
	import { provideAurora } from "../_shared/aurora-context.js";
	import type { MessagePack } from "../../../locales/types.js";
	import Delta, { type DeltaProps } from "./Delta.svelte";

	let { locale = "en", pack, delta }: { locale?: string; pack?: MessagePack; delta: DeltaProps } = $props();
	provideAurora(() => ({ locale, messages: pack }));
</script>

<Delta {...delta} />
