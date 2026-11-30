<script lang="ts">
	import Check from "@lucide/svelte/icons/check";
	import Copy from "@lucide/svelte/icons/copy";
	import { onMount } from "svelte";
	import { announce, ensureAnnouncer } from "../../../../../../packages/svelte/src/lib/a11y/announce";
	import { STRINGS } from "./strings";

	/**
	 * The Handbuch's one Copy button (CodeBlock, PageHeader, Choose).
	 *
	 * The clipboard can refuse: a sandboxed frame, a denied permission, a
	 * browser without the API. Then the button says so and the caller's
	 * `onFail` selects the text, so the reader can copy it by hand instead of
	 * clicking a button that silently did nothing.
	 *
	 * It speaks through the page's ONE polite region (`$lib/a11y/announce`,
	 * the one CopyAnnouncer uses): a region per button left Choose with about
	 * 130 empty live regions.
	 */
	interface Props {
		text: string;
		/** The accessible name, e.g. "Copy the import line". */
		label: string;
		/** Icon only, for a dense list; the label stays the accessible name. */
		compact?: boolean;
		/** Called when the clipboard refused; select the text here. */
		onFail?: () => void;
		class?: string;
	}

	let { text, label, compact = false, onFail, class: className = "" }: Props = $props();

	const T = STRINGS.copy;
	let phase = $state<"idle" | "copied" | "failed">("idle");
	let timer: ReturnType<typeof setTimeout> | undefined;
	let button = $state<HTMLButtonElement | null>(null);

	onMount(ensureAnnouncer);

	async function copy() {
		clearTimeout(timer);
		try {
			if (!navigator.clipboard) throw new Error("no clipboard");
			await navigator.clipboard.writeText(text);
			phase = "copied";
			announce(T.copiedAnnouncement, { from: button });
		} catch {
			phase = "failed";
			announce(T.failedAnnouncement, { from: button });
			onFail?.();
		}
		timer = setTimeout(() => (phase = "idle"), phase === "failed" ? 4000 : 1600);
	}

	$effect(() => () => clearTimeout(timer));
</script>

<button
	bind:this={button}
	type="button"
	aria-label={label}
	class="text-ink-700 hover:bg-secondary focus-visible:ring-ring inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-md text-sm font-medium whitespace-nowrap focus-visible:ring-2 focus-visible:outline-hidden pointer-fine:min-h-9 {compact
		? 'min-w-11 pointer-fine:min-w-9'
		: 'px-3'} {className}"
	onclick={copy}
>
	{#if phase === "copied"}
		<Check class="text-severity-success-text size-4" aria-hidden="true" />
	{:else}
		<Copy class="size-4" aria-hidden="true" />
	{/if}
	{#if !compact || phase === "failed"}
		<span>{phase === "copied" ? T.copied : phase === "failed" ? T.failed : T.copy}</span>
	{/if}
</button>
