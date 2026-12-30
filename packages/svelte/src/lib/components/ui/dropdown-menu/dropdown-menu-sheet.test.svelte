<script lang="ts">
	/** Test host: a menu that may open as a sheet, behind a row's three dots. */
	import { provideAurora } from "../_shared/aurora-context.js";
	import { setFramedOverlays } from "../overlay/framed.js";
	import * as DropdownMenu from "./index.js";
	import type { DropdownMenuPresentation } from "./index.js";

	let {
		presentation,
		name = "Actions for Anna Huber",
		label,
		density = "comfortable",
		dir = "ltr",
		framed = false,
		open = $bindable(false),
		refuse = false,
		onOpenChange,
		onOpenChangeComplete,
		onSelect,
	}: {
		presentation?: DropdownMenuPresentation;
		name?: string;
		label?: string;
		density?: "comfortable" | "kiosk";
		dir?: "ltr" | "rtl";
		framed?: boolean;
		open?: boolean;
		refuse?: boolean;
		onOpenChange?: (open: boolean) => void;
		onOpenChangeComplete?: (open: boolean) => void;
		onSelect?: () => void;
	} = $props();

	provideAurora(() => ({ platform: "other", density, dir }));
	// svelte-ignore state_referenced_locally
	if (framed) setFramedOverlays();

	let on = $state(false);
	let picked = $state("a");
</script>

<input aria-label="Search" />
<DropdownMenu.Root bind:open={() => open, (next) => (open = refuse ? open : next)} {onOpenChange} {onOpenChangeComplete}>
	<DropdownMenu.Trigger aria-label={name} data-testid="trigger">⋮</DropdownMenu.Trigger>
	<DropdownMenu.Content {presentation} aria-label={label} class="w-40" data-testid="menu">
		<DropdownMenu.Item {onSelect}>Edit</DropdownMenu.Item>
		<DropdownMenu.CheckboxItem bind:checked={on}>Pinned</DropdownMenu.CheckboxItem>
		<DropdownMenu.RadioGroup bind:value={picked}>
			<DropdownMenu.RadioItem value="a">Newest</DropdownMenu.RadioItem>
			<DropdownMenu.RadioItem value="b">Largest</DropdownMenu.RadioItem>
		</DropdownMenu.RadioGroup>
	</DropdownMenu.Content>
</DropdownMenu.Root>
<button>After</button>
