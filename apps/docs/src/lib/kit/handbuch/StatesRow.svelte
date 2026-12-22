<script lang="ts">
	import { STRINGS } from "./strings";
	import { currentCitation } from "./generated";
	import CodeText from "./CodeText.svelte";
	import type { Snippet } from "svelte";

	/**
	 * The seven states chapter 05 asks for, in the order a reader expects.
	 *
	 * The KEYS are the values pages pass (`states={["ruhe", "fokus"]}`) and a
	 * story's specimen switches on (`state === "gesperrt"`), so they stay as
	 * they are. Only the labels a reader sees are English, in STRINGS.states.
	 */
	export type StateKey =
		| "ruhe"
		| "hover"
		| "fokus"
		| "gedrueckt"
		| "gesperrt"
		| "laeuft"
		| "ungueltig"
		/** Both at once, the red border inside, the outline outside. */
		| "fokus-ungueltig"
		/** A value you can select and copy but not change (`readonly`). */
		| "lesen"
		/**
		 * The done state right after a copy (CopyField's check and „Kopiert“).
		 * A component state held through a prop, never forced: no FORCE entry.
		 */
		| "kopiert";

	const LABEL: Record<StateKey, string> = STRINGS.states.labels;

	/**
	 * Which `data-force-state` value paints each state. The variants that make
	 * these work are declared in apps/docs/.storybook/preview.css and exist ONLY in the
	 * preview — no component carries a `forceHover` prop for the site's benefit.
	 */
	const FORCE: Partial<Record<StateKey, string>> = {
		hover: "hover",
		fokus: "focus-visible",
		"fokus-ungueltig": "focus-visible",
		gedrueckt: "active",
	};

	interface Props {
		/** The states this component actually has. */
		states: StateKey[];
		/** One specimen, given the state so it can pass `disabled`/`loading`. */
		specimen: Snippet<[StateKey]>;
		/**
		 * The rule that governs these states. A sentence (it ends in a full
		 * stop) or a string with backticks is prose, set in the text face, with
		 * only the backticked names as code (`HERO_WRAP_ERROR`). Anything else
		 * is one code quote, as before: a class chain or an expression lifted
		 * from source. Monospace is for code, never for a whole sentence.
		 */
		rule?: string;
		/** Where the rule was quoted from. */
		ruleSource?: string;
		/**
		 * The caption above its specimen. For fields that reserve a line under
		 * themselves (the smart fields): below it, the caption sat nearer the
		 * next specimen than its own and read as that one's label.
		 */
		captionFirst?: boolean;
	}

	let { states, specimen, rule, ruleSource, captionFirst = false }: Props = $props();

	// Odd parts sat between backticks.
	const ruleParts = $derived(
		rule && (rule.includes("`") || /[.!?…]["“”»)]?$/.test(rule.trim())) ? rule.split("`") : null
	);
</script>

<div class="flex flex-wrap items-start gap-4">
	{#each states as state (state)}
		<!-- min-w-0 and max-w-full: a specimen with its own scroll track (Tabs)
		     scrolls inside the figure instead of widening the page at 390. -->
		<figure class="m-0 flex min-w-0 max-w-full flex-col items-start gap-1">
			{#if captionFirst}<figcaption class="text-ink-500 text-xs">{LABEL[state]}</figcaption>{/if}
			<div class="max-w-full" data-force-state={FORCE[state] ?? undefined}>
				{@render specimen(state)}
			</div>
			{#if !captionFirst}<figcaption class="text-ink-500 text-xs">{LABEL[state]}</figcaption>{/if}
		</figure>
	{/each}
</div>

{#if rule}
	<p class="text-ink-700 mt-3 max-w-[60ch] text-sm text-pretty">
		{#if ruleParts}{#each ruleParts as part, i (i)}{#if i % 2}<code class="text-xs"><CodeText text={part} /></code>{:else}{part}{/if}{/each}{:else}<code class="text-xs">{rule}</code>{/if}
		{#if ruleSource}<span class="text-ink-500 text-xs"> — {currentCitation(ruleSource)}</span>{/if}
	</p>
{/if}
