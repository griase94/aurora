<script lang="ts">
	import Check from "@lucide/svelte/icons/check";
	import X from "@lucide/svelte/icons/x";
	import CodeBlock from "../handbuch/CodeBlock.svelte";
	import InlineText from "../handbuch/InlineText.svelte";
	import ScrollRegion from "../handbuch/ScrollRegion.svelte";
	import { apiCharter } from "../handbuch/data/api";
	import { STRINGS } from "../handbuch/strings";
	import { charterBlocks } from "./charter-blocks";

	/**
	 * Start/API charter. Nothing here is typed by hand: `pnpm kit:gen` runs
	 * `kit-api --dataset`, which reads packages/svelte/CHARTER.md (the rules,
	 * their prose and their Do/Don't code) and checks every public component
	 * against it (the numbers). `numbers` renders the compliance table,
	 * `rules` the charter itself.
	 */
	let { view }: { view: "numbers" | "rules" | "reference" } = $props();

	const T = STRINGS.apiCharter;
	const data = apiCharter;
	const byRule = $derived(new Map((data?.rules ?? []).map((r) => [r.id, r])));
	const all = $derived(data?.totals.components ?? 0);
</script>

{#if data === null}
	<p class="text-ink-500 text-sm">
		{STRINGS.common.notGenerated.before} <code>{STRINGS.common.notGenerated.command}</code>
		{STRINGS.common.notGenerated.after}
	</p>
{:else if view === "reference"}
	<div data-kit-bare class="not-prose flex min-w-0 flex-col gap-4">
		{#each data.reference ?? [] as block, i (i)}
			<CodeBlock code={block.code} lang={block.lang} label={T.reference[i] ?? `${T.reference[1]} (${i + 1})`} maxHeight={i === 0 ? "36rem" : undefined} />
		{/each}
	</div>
{:else if view === "numbers"}
	<div data-kit-bare class="not-prose @container/numbers flex min-w-0 flex-col gap-3">
		<p class="text-ink-700 m-0 text-sm text-pretty" data-testid="api-charter-summary">
			{T.summary(data.totals.components, data.totals.compliant, data.totals.violations)}
		</p>
		<ScrollRegion label={T.table} bare>
			<table class="w-full border-collapse text-left text-sm">
				<caption class="sr-only">{T.table}</caption>
				<thead>
					<tr class="border-hairline text-ink-500 border-b text-xs">
						<th scope="col" class="py-2 pr-3 font-medium">{T.rule}</th>
						<th scope="col" class="py-2 pr-3 font-medium">{T.keep}</th>
						<th scope="col" class="py-2 text-right font-medium">{T.open}</th>
					</tr>
				</thead>
				<tbody>
					{#each data.rules as r (r.id)}
						{@const keep = all - r.components}
						<tr class="border-hairline border-b last:border-b-0">
							<th scope="row" class="py-2 pr-3 align-top font-normal">
								<span class="flex flex-col gap-0.5 @2xl/numbers:flex-row @2xl/numbers:items-baseline @2xl/numbers:gap-3">
									<a class="text-primary-text w-32 shrink-0 font-mono text-xs whitespace-nowrap underline-offset-4 hover:underline" href={`#${r.id.toLowerCase()}`}>{r.id}</a>
									<span class="text-ink-900 text-pretty">{r.title}</span>
								</span>
							</th>
							<td class="py-2 pr-3 align-top">
								<div class="flex items-center gap-2">
									<span class="bg-secondary relative hidden h-1.5 w-20 shrink-0 overflow-hidden rounded-full @lg/numbers:block" aria-hidden="true">
										<span class="bg-primary absolute inset-y-0 left-0 rounded-full forced-colors:bg-[CanvasText]" style:width={`${all ? (keep / all) * 100 : 0}%`}></span>
									</span>
									<span class="text-ink-700 tabular-nums whitespace-nowrap">{T.keeps(keep, all)}</span>
								</div>
							</td>
							<td class="text-ink-700 py-2 text-right align-top tabular-nums">{r.violations}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</ScrollRegion>
	</div>
{:else}
	<div data-kit-bare class="not-prose flex min-w-0 flex-col gap-10">
		{#each data.sections as s (s.id)}
			{@const rule = byRule.get(s.id)}
			<section id={s.id.toLowerCase()} aria-labelledby={`${s.id.toLowerCase()}-title`} class="@container flex min-w-0 scroll-mt-4 flex-col gap-3">
				<div class="flex flex-col gap-1">
					<span class="text-ink-500 font-mono text-xs">{s.id} · {s.checked ? T.checked : T.review}</span>
					<h3 id={`${s.id.toLowerCase()}-title`} class="text-ink-900 m-0 text-base font-semibold text-balance">{s.title}</h3>
				</div>
				{#each charterBlocks(s.text) as b, i (i)}
					{#if b.kind === "p"}
						<p class="text-ink-700 m-0 max-w-[68ch] text-sm leading-relaxed text-pretty"><InlineText text={b.text} /></p>
					{:else if b.kind === "ul"}
						<ul class="text-ink-700 m-0 flex max-w-[68ch] list-disc flex-col gap-1 pl-5 text-sm leading-relaxed">
							{#each b.items as item, j (j)}<li><InlineText text={item} /></li>{/each}
						</ul>
					{:else}
						<ScrollRegion label={`${s.id}: ${s.title}`} bare>
							<table class="w-full min-w-[30rem] border-collapse text-left text-sm">
								<thead>
									<tr class="border-hairline text-ink-500 border-b text-xs">
										{#each b.head as h, j (j)}<th scope="col" class="py-1.5 pr-3 font-medium">{h}</th>{/each}
									</tr>
								</thead>
								<tbody>
									{#each b.rows as row, j (j)}
										<tr class="border-hairline border-b last:border-b-0">
											{#each row as cell, k (k)}<td class="text-ink-700 py-1.5 pr-3 align-top"><InlineText text={cell} /></td>{/each}
										</tr>
									{/each}
								</tbody>
							</table>
						</ScrollRegion>
					{/if}
				{/each}
				{#if s.do || s.dont}
					<div class="flex min-w-0 flex-col gap-3">
						{#if s.do}
							<div class="flex min-w-0 flex-col gap-1.5">
								<span class="text-severity-success-text flex items-center gap-1.5 text-xs font-semibold"><Check class="size-3.5" aria-hidden="true" />{T.good}</span>
								<CodeBlock code={s.do} lang={s.doLang} label={T.code(s.id, T.good)} />
							</div>
						{/if}
						{#if s.dont}
							<div class="flex min-w-0 flex-col gap-1.5">
								<span class="text-severity-critical-text flex items-center gap-1.5 text-xs font-semibold"><X class="size-3.5" aria-hidden="true" />{T.bad}</span>
								<CodeBlock code={s.dont} lang={s.dontLang} label={T.code(s.id, T.bad)} />
							</div>
						{/if}
					</div>
				{/if}
				{#if rule}
					<p class="text-ink-500 m-0 text-xs">{T.breaking(rule.components)}</p>
				{/if}
			</section>
		{/each}
	</div>
{/if}
