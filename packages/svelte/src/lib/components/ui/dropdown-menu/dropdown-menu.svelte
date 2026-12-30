<script lang="ts">
	import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
	import { useAurora } from "../_shared/aurora-context.js";
	import { createCompletion } from "../overlay/arrival.svelte.js";
	import { framedOverlays } from "../overlay/framed.js";
	import { setMenuContext } from "./context.js";

	let {
		open = $bindable(false),
		dir,
		onOpenChange,
		onOpenChangeComplete,
		...restProps
	}: DropdownMenuPrimitive.RootProps = $props();

	const aurora = useAurora();
	const framed = framedOverlays();
	let trigger = $state<HTMLElement | null>(null);
	let sheet = $state(false);
	const complete = createCompletion(() => open, (next) => onOpenChangeComplete?.(next));
	setMenuContext({
		get open() {
			return open;
		},
		setOpen(next) {
			if (open === next) return;
			open = next;
			onOpenChange?.(next);
		},
		complete,
		get sheet() {
			return sheet;
		},
		set sheet(on) {
			sheet = on;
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

<!-- A menu in a sheet always holds focus; in a frame it is a picture, so
     bits-ui is told that it is closed. bits-ui times the way out of the menu
     beside its trigger only; the Sheet reports its own. -->
<DropdownMenuPrimitive.Root
	bind:open={() => open && !(framed && sheet), (next) => (open = next)}
	dir={direction}
	{onOpenChange}
	onOpenChangeComplete={(next) => {
		if (!sheet && !next) complete(false);
	}}
	{...restProps}
/>
