<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";

	const { Story } = defineMeta({ title: "Foundations/Typography" });

	/**
	 * The type roles of app.css @theme, largest first. The sample wears the
	 * role's utility and the caption is read back from the rendered element,
	 * so this page cannot disagree with the tokens.
	 */
	const ROLES = [
		{ cls: "text-figure-xl font-semibold tabular-nums", role: "figure-xl", use: "The one hero figure of a screen", sample: "12.480,00 €" },
		{ cls: "text-figure font-semibold tabular-nums", role: "figure", use: "The amount of a detail page", sample: "1.234,56 €" },
		{ cls: "text-figure-s font-semibold tabular-nums", role: "figure-s", use: "KPI figures", sample: "−48,60 €" },
		{ cls: "text-display font-semibold", role: "display", use: "Page titles", sample: "Mitglieder" },
		{ cls: "text-title font-semibold", role: "title", use: "Page section heads", sample: "Beiträge 2026" },
		{ cls: "text-title-s font-semibold", role: "title-s", use: "Card and section titles", sample: "Offene Auslagen" },
		{ cls: "text-lead", role: "lead", use: "Running text, row titles", sample: "Der Beitrag ist am 1. März fällig." },
		{ cls: "text-body", role: "body", use: "Dense UI text, rows, cells", sample: "Anna Hofbauer · Fördermitglied" },
		{ cls: "text-meta", ink: "text-ink-500", role: "meta", use: "Row meta, captions, helper text", sample: "zuletzt geändert am 14.10.2026" },
		{ cls: "text-micro", ink: "text-ink-500", role: "micro", use: "Counters, badges, chart ticks (the floor)", sample: "3 offen" },
	];

	/** Write the element's computed size / line height / tracking into the caption. */
	function metrics(caption: HTMLElement, sample: () => HTMLElement | undefined) {
		const read = () => {
			const el = sample();
			if (!el) return;
			const cs = getComputedStyle(el);
			const size = parseFloat(cs.fontSize);
			const lh = parseFloat(cs.lineHeight);
			const ls = parseFloat(cs.letterSpacing);
			caption.textContent =
				`${size}px / ${Number.isFinite(lh) ? (lh / size).toFixed(2) : cs.lineHeight}` +
				(Number.isFinite(ls) && ls !== 0 ? ` / ${(ls / size).toFixed(3)}em` : "") +
				` / ${cs.fontWeight}`;
		};
		requestAnimationFrame(read);
	}
</script>

<Story name="Scale" exportName="Scale" tags={["!dev"]}>
	{#snippet template()}
		<!-- Capped at the row's own width (about 72ch) so a sample and its
		     caption stay one glance apart and the card ends where the rows do. -->
		<ul class="m-0 list-none p-0" style="max-width: 72ch">
			{#each ROLES as row (row.role)}
				{@const ref = { el: undefined as HTMLElement | undefined }}
				<li class="role-row border-hairline grid gap-x-6 gap-y-1 border-b py-3">
					<span bind:this={ref.el} class="{row.cls} {row.ink ?? 'text-ink-900'} min-w-0">{row.sample}</span>
					<span class="flex flex-col gap-0.5 sm:items-end sm:text-right">
						<code class="role-code text-xs">text-{row.role}</code>
						<span class="text-meta text-ink-500 tabular-nums" use:metrics={() => ref.el}></span>
						<span class="text-meta text-ink-500">{row.use}</span>
					</span>
				</li>
			{/each}
		</ul>
	{/snippet}
</Story>

<Story name="Labels and identifiers" exportName="Labels" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid gap-6 sm:grid-cols-3">
			<figure class="m-0 flex flex-col gap-1">
				<span class="text-kpi-label">Saldo 2026</span>
				<span class="text-figure-s text-ink-900 font-semibold tabular-nums">4.812,30 €</span>
				<figcaption class="text-meta text-ink-500 mt-2">
					<code>text-kpi-label</code>: above a figure, or a column head of three words or fewer. Never above a heading.
				</figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-1">
				<span class="text-caps-label">Betrag</span>
				<span class="text-body text-ink-900">Dense group head</span>
				<figcaption class="text-meta text-ink-500 mt-2">
					<code>text-caps-label</code>: the same metrics in ink-500, for dense surfaces.
				</figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-1">
				<span class="text-id text-lead text-ink-900">AUS-2026-0104</span>
				<span class="text-id text-body text-ink-700">RE-2026-0O10</span>
				<span class="text-id text-body text-ink-700">DE89 3704 0044 0532 0130 00</span>
				<span class="text-lead text-ink-500 mt-2 grid grid-cols-2 items-baseline gap-x-4">
					<span class="text-meta">plain Inter</span>
					<span class="text-meta">text-id</span>
					<span>0O Il1 A-10</span>
					<span class="text-id text-ink-900">0O Il1 A-10</span>
				</span>
				<figcaption class="text-meta text-ink-500 mt-2">
					<code>text-id</code>: Inter with tabular figures, the slashed zero, an <span class="text-id">l</span> with a tail and a serifed <span class="text-id">I</span>, so 0/O and I/l/1 never meet. An identifier never breaks, not after a hyphen and not between IBAN groups.
				</figcaption>
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="Numerals" exportName="Numerals" tags={["!dev"]}>
	{#snippet template()}
		<!-- Side by side and close, at lead size, so the column drift reads. -->
		<div class="digits grid max-w-md grid-cols-2 gap-8">
			<div>
				<p class="text-meta text-ink-500 m-0 mb-1">proportional</p>
				<ul class="text-lead text-ink-900 m-0 list-none space-y-0.5 p-0 text-right" style="font-variant-numeric: proportional-nums">
					<li>1.234,56 &euro;</li>
					<li>88,00 &euro;</li>
					<li>1.111,11 &euro;</li>
				</ul>
			</div>
			<div>
				<p class="text-meta text-ink-500 m-0 mb-1">tabular (default)</p>
				<table class="text-lead text-ink-900 w-full">
					<tbody>
						<tr><td class="text-right">1.234,56 &euro;</td></tr>
						<tr><td class="text-right">88,00 &euro;</td></tr>
						<tr><td class="text-right">1.111,11 &euro;</td></tr>
					</tbody>
				</table>
			</div>
		</div>
	{/snippet}
</Story>
<!-- Layout lives in this <style>, not in utilities: the preview only
     generates utilities the APP also uses (app.css's @source exclusions win
     over apps/docs/.storybook/preview.css), so a story-only utility renders nothing. -->
<style>
	.role-code {
		width: fit-content;
	}
	/* Storybook's docs table styling (stripes, borders, cell padding) does not
	   belong in a specimen of digits. */
	.digits :global(:is(table, tr, td)) {
		/* !important: preview.css stripes docs rows at a higher specificity */
		background: transparent !important;
		border: 0;
		padding: 0;
		margin: 0;
		color: inherit !important;
	}
	.digits :global(td) {
		padding-block: 0.0625rem;
	}
	@media (width >= 40rem) {
		.role-row {
			grid-template-columns: minmax(0, 1fr) 15rem;
		}
	}
</style>
