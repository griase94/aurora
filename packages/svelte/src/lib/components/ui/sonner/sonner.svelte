<!-- @kit-internal: deprecated alias of the toast Toaster, removed in 0.18; the documented Toaster is ui/toast. -->
<script lang="ts" module>
	import type { ComponentProps } from "svelte";
	import type ToasterNext from "../toast/Toaster.svelte";

	type NextProps = ComponentProps<typeof ToasterNext>;

	/**
	 * The props the deprecated Toaster accepts: the new Toaster's, plus the
	 * old ones it maps (`visibleToasts`, a physical `position`, `face="loud"`)
	 * and any other svelte-sonner prop, which it drops.
	 * @deprecated Use `ToasterProps` from "@aurora/svelte/toast".
	 */
	export type DeprecatedToasterProps = Omit<NextProps, "face" | "position"> & {
		/** Becomes `limit`. */
		visibleToasts?: number;
		/** A logical corner, or a physical one mapped to its logical corner. */
		position?: string;
		dir?: NextProps["dir"];
		face?: NextProps["face"] | "loud";
		clearTabBar?: NextProps["clearTabBar"];
		/** svelte-sonner's other props (`IGNORED_SONNER_PROPS`): dropped. */
		[key: string]: unknown;
	};

	/** svelte-sonner's Toaster props the new Toaster has no use for: dropped, never on the DOM. */
	export const IGNORED_SONNER_PROPS = [
		"invert",
		"theme",
		"hotkey",
		"richColors",
		"expand",
		"duration",
		"gap",
		"closeButton",
		"toastOptions",
		"offset",
		"mobileOffset",
		"pauseWhenPageIsHidden",
		"swipeDirections",
		"containerAriaLabel",
		"closeButtonAriaLabel",
		"successIcon",
		"infoIcon",
		"warningIcon",
		"errorIcon",
		"loadingIcon",
		"closeIcon",
	] as const;

	/**
	 * svelte-sonner's physical corners and the logical corner each becomes.
	 * The new Toaster has no start corner: a left corner moves to the end
	 * (with a dev warning); a right corner is the end in a left-to-right page.
	 */
	export const PHYSICAL_POSITIONS = {
		"top-right": "top-end",
		"bottom-right": "bottom-end",
		"top-left": "top-end",
		"bottom-left": "bottom-end",
	} as const satisfies Record<string, NextProps["position"]>;

	const LOGICAL = new Set(["bottom-end", "bottom-center", "top-end", "top-center"]);

	/**
	 * The new Toaster's props for the old ones, and the names that were
	 * dropped. `visibleToasts` becomes `limit`, `face="loud"` becomes
	 * `tint`, a physical `position` its logical corner (a left one is listed
	 * in `movedPosition`); `dir` goes on the Toaster's root element.
	 */
	export function mapDeprecatedToasterProps(props: Record<string, unknown>): {
		props: Record<string, unknown>;
		ignored: string[];
		limitFromVisibleToasts: boolean;
		loud: boolean;
		movedPosition?: string;
	} {
		const out: Record<string, unknown> = {};
		const ignored: string[] = [];
		let limitFromVisibleToasts = false;
		let loud = false;
		let movedPosition: string | undefined;
		for (const [key, value] of Object.entries(props)) {
			if ((IGNORED_SONNER_PROPS as readonly string[]).includes(key)) ignored.push(key);
			else if (key === "visibleToasts") {
				limitFromVisibleToasts = true;
				if (props.limit === undefined) out.limit = value;
			} else if (key === "face" && value === "loud") {
				loud = true;
				out.face = "tint";
			} else if (key === "position" && typeof value === "string" && Object.hasOwn(PHYSICAL_POSITIONS, value)) {
				out.position = PHYSICAL_POSITIONS[value as keyof typeof PHYSICAL_POSITIONS];
				if (value.endsWith("-left")) movedPosition = value;
			} else if (key === "position" && typeof value === "string" && !LOGICAL.has(value)) ignored.push(key);
			else out[key] = value;
		}
		return { props: out, ignored, limitFromVisibleToasts, loud, ...(movedPosition ? { movedPosition } : {}) };
	}
</script>

<!--
@component
@deprecated Import `Toaster` from "@aurora/svelte/toast".
The old Toaster of `@aurora/svelte/sonner`: the new Toaster, with
svelte-sonner's props mapped (`visibleToasts` to `limit`, `face="loud"` to
`tint`, a physical `position` to its logical corner, `dir` onto the root) or
dropped, each with a dev warning. Without a `face` it draws `tint`, the look
this entry always had.
-->
<script lang="ts">
	import { onMount } from "svelte";
	import { DEV } from "esm-env";
	import Toaster from "../toast/Toaster.svelte";
	import { useAurora } from "../_shared/aurora-context.js";
	import { warnOnce } from "./warn.js";

	let { ref = $bindable(null), ...props }: DeprecatedToasterProps = $props();

	const mapped = $derived(mapDeprecatedToasterProps(props));
	// The look this entry always had, unless the Toaster or the app names a face.
	const aurora = useAurora();
	const face = $derived((mapped.props["face"] as NextProps["face"]) ?? aurora.toastFace ?? "tint");

	if (DEV) {
		onMount(() => warnOnce("Toaster", 'import `Toaster` from "@aurora/svelte/toast".'));
		$effect(() => {
			const { ignored, limitFromVisibleToasts, loud, movedPosition } = mapped;
			if (limitFromVisibleToasts) warnOnce("Toaster visibleToasts", "set `limit` instead.");
			if (movedPosition)
				warnOnce(
					`Toaster position="${movedPosition}"`,
					`the Toaster has no start corner, so it draws at "${PHYSICAL_POSITIONS[movedPosition as keyof typeof PHYSICAL_POSITIONS]}". Set a logical \`position\`.`,
				);
			if (loud) warnOnce('Toaster face="loud"', 'it draws as `face="tint"`; name that, or drop it for the default face.');
			if (ignored.length > 0)
				warnOnce(
					"Toaster svelte-sonner props",
					`these props are ignored: ${ignored.join(", ")}. Drop them; the Toaster sets its own.`,
				);
		});
	}
</script>

<Toaster bind:ref {...mapped.props} {face} />
