<!-- @kit-internal: deprecated alias of the toast Toaster, removed in 0.17; the documented Toaster is ui/toast. -->
<script lang="ts" module>
	import type { ComponentProps } from "svelte";
	import type { ToasterProps as SonnerProps } from "svelte-sonner";
	import type ToasterNext from "../toast/Toaster.svelte";

	type NextProps = ComponentProps<typeof ToasterNext>;

	/**
	 * The props the deprecated Toaster accepts: the new Toaster's, plus
	 * svelte-sonner's own and the old `face="loud"`, which it maps or drops.
	 * @deprecated since 0.16, remove in 0.17: use `ToasterProps` from "@aurora/svelte/toast".
	 */
	export type DeprecatedToasterProps = Omit<NextProps, "face" | "position"> &
		Omit<SonnerProps, keyof NextProps | "face"> & {
			position?: NextProps["position"] | SonnerProps["position"];
			face?: NextProps["face"] | "loud";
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
		"dir",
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

	const LOGICAL = new Set(["bottom-end", "bottom-center", "top-end", "top-center"]);

	/**
	 * The new Toaster's props for the old ones, and the names that were
	 * dropped. `visibleToasts` becomes `limit`, `face="loud"` the shipped
	 * `tint`; a physical `position` (`bottom-right`, …) is dropped.
	 */
	export function mapDeprecatedToasterProps(props: Record<string, unknown>): {
		props: Record<string, unknown>;
		ignored: string[];
		limitFromVisibleToasts: boolean;
		loud: boolean;
	} {
		const out: Record<string, unknown> = {};
		const ignored: string[] = [];
		let limitFromVisibleToasts = false;
		let loud = false;
		for (const [key, value] of Object.entries(props)) {
			if ((IGNORED_SONNER_PROPS as readonly string[]).includes(key)) ignored.push(key);
			else if (key === "visibleToasts") {
				limitFromVisibleToasts = true;
				if (props.limit === undefined) out.limit = value;
			} else if (key === "face" && value === "loud") {
				loud = true;
				out.face = "tint";
			} else if (key === "position" && typeof value === "string" && !LOGICAL.has(value)) ignored.push(key);
			else out[key] = value;
		}
		return { props: out, ignored, limitFromVisibleToasts, loud };
	}
</script>

<!--
@component
@deprecated since 0.16, remove in 0.17: import `Toaster` from "@aurora/svelte/toast".
The old Toaster of `@aurora/svelte/sonner`: the new Toaster, with
svelte-sonner's props mapped (`visibleToasts` to `limit`, `face="loud"` to
`tint`) or dropped, each with a dev warning.
-->
<script lang="ts">
	import { onMount } from "svelte";
	import { DEV } from "esm-env";
	import Toaster from "../toast/Toaster.svelte";
	import { warnOnce } from "./warn.js";

	let { ref = $bindable(null), ...props }: DeprecatedToasterProps = $props();

	const mapped = $derived(mapDeprecatedToasterProps(props));

	if (DEV) {
		onMount(() => warnOnce("Toaster", 'import `Toaster` from "@aurora/svelte/toast".'));
		$effect(() => {
			const { ignored, limitFromVisibleToasts, loud } = mapped;
			if (limitFromVisibleToasts) warnOnce("Toaster visibleToasts", "set `limit` instead.");
			if (loud) warnOnce('Toaster face="loud"', 'drop it; it draws as the shipped `face="tint"`.');
			if (ignored.length > 0)
				warnOnce(
					"Toaster svelte-sonner props",
					`these props are ignored: ${ignored.join(", ")}. Drop them; the Toaster sets its own.`,
				);
		});
	}
</script>

<Toaster bind:ref {...mapped.props} />
