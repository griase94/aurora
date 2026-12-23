<script lang="ts">
	/** Test host: one Avatar under a provider that names the locale. */
	import { provideAurora } from "../_shared/aurora-context.js";
	import Avatar, { type AvatarProps } from "./Avatar.svelte";

	let { locale, ...props }: AvatarProps & { locale: string } = $props();

	provideAurora(() => ({ locale }));
</script>

<Avatar {...props} />
