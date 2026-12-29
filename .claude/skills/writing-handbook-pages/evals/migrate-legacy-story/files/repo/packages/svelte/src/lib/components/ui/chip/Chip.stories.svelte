<script lang="ts">
	import { Meta, Story } from "@storybook/addon-svelte-csf";
	import TagIcon from "@lucide/svelte/icons/tag";
	import { Chip } from "./index.js";
</script>

<Meta
	title="Chip"
	component={Chip}
	args={{ tone: "neutral" }}
	argTypes={{ tone: { control: "inline-radio", options: ["neutral", "brand"] } }}
/>

<Story name="Default" let:args autodocs>
	<p class="flex items-center gap-2 text-meta">
		<TagIcon class="size-4" aria-hidden="true" />
		<span>Category</span>
		<Chip {...args}>Vegetables</Chip>
	</p>
</Story>
