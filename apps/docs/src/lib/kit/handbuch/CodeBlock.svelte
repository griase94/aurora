<script lang="ts">
	import CopyButton from "./CopyButton.svelte";
	import ScrollRegion from "./ScrollRegion.svelte";
	import { STRINGS } from "./strings";

	/**
	 * A copy-paste code block: the code in a keyboard-scrollable region and one
	 * Copy button. Storybook's own Source block re-highlights through React and
	 * cannot sit inside a Svelte story, so the Handbuch sets its skeletons here,
	 * in the kit's own type and colours.
	 */
	interface Props {
		code: string;
		/** Names the region and the copy button, e.g. "List page skeleton". */
		label: string;
		/** Language hint for the reader, e.g. "svelte". */
		lang?: string;
		/** A visible caption beside the language, e.g. "Build a form: skeleton". */
		caption?: string;
		/** Cap the height; the region then scrolls both ways. */
		maxHeight?: string;
	}

	let { code, label, lang = "svelte", caption, maxHeight }: Props = $props();

	const T = STRINGS.codeBlock;
	let pre = $state<HTMLElement>();

	/** The clipboard refused: select the code so the keyboard can copy it. */
	function selectCode() {
		if (!pre) return;
		const range = document.createRange();
		range.selectNodeContents(pre);
		const sel = window.getSelection();
		sel?.removeAllRanges();
		sel?.addRange(range);
	}
</script>

<figure class="border-hairline bg-secondary/60 m-0 min-w-0 overflow-hidden rounded-lg border">
	<figcaption
		class="border-hairline text-ink-500 flex min-h-11 flex-wrap items-center justify-between gap-x-3 border-b py-1 pr-1 pl-3 text-xs pointer-fine:min-h-10"
	>
		<span class="min-w-0"
			>{#if caption}<span class="text-ink-700 font-medium">{caption}</span><span aria-hidden="true" class="mx-1.5"
					>·</span
				>{/if}<span class="font-mono">{lang}</span></span
		>
		<CopyButton text={code} label={T.copyLabel(label)} onFail={selectCode} />
	</figcaption>
	<ScrollRegion label={label} class="overflow-y-auto" style={maxHeight ? `max-height: ${maxHeight}` : undefined}>
		<pre bind:this={pre} class="text-ink-900 m-0 w-max min-w-full p-4 font-mono text-[13px] leading-relaxed"><code
				>{code}</code
			></pre>
	</ScrollRegion>
</figure>
