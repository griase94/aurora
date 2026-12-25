<script lang="ts">
	import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
	import { useAurora } from "../_shared/aurora-context.js";
	import { setMenuContext } from "./context.js";

	let { open = $bindable(false), dir, ...restProps }: DropdownMenuPrimitive.RootProps = $props();

	const aurora = useAurora();
	let trigger = $state<HTMLElement | null>(null);
	setMenuContext({
		get open() {
			return open;
		},
		get trigger() {
			return trigger;
		},
		set trigger(el) {
			trigger = el;
		},
		get dir() {
			return direction;
		},
	});

	// The menu hangs outside the page's markup, so it takes the direction with
	// it: its own `dir`, else the trigger's surroundings, else the app's.
	const direction = $derived.by(() => {
		if (dir) return dir;
		// Looked up again at each opening, and kept while the menu fades out.
		void open;
		const own = trigger?.closest("[dir]")?.getAttribute("dir");
		return own === "rtl" || own === "ltr" ? own : aurora.dir;
	});
</script>

<DropdownMenuPrimitive.Root bind:open dir={direction} {...restProps} />
