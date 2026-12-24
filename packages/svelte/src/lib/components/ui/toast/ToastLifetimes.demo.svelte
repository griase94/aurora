<!--
	Every toast lifetime, live: the app's `short` and `long`, the lifetime of
	each tone, and a toast with or without an action. The panel sets
	`toastLifetimes` on its own AuroraRoot, as an app does; the rows show what
	each tone resolves to and raise it. The props are the story's controls:
	changing one resets what was picked in the panel.
-->
<script lang="ts" module>
	import type { ToastTone } from "./toast.js";

	/** A tone's app lifetime in the panel; `default` names none, `20s` is a custom one. */
	export type LifetimeChoice = "default" | "off" | "short" | "long" | "20s";
	export const LIFETIME_CHOICES: LifetimeChoice[] = ["default", "off", "short", "long", "20s"];
	export type LifetimesDemoProps = {
		/** Element ids start with it. */
		id: string;
		shortMs?: number;
		longMs?: number;
		withAction?: boolean;
	} & Partial<Record<ToastTone, LifetimeChoice>>;
</script>

<script lang="ts">
	import { AuroraRoot } from "../aurora-root/index.js";
	import { Button } from "../button/index.js";
	import * as Field from "../field/index.js";
	import { Input } from "../input/index.js";
	import { SegmentedControl } from "../segmented-control/index.js";
	import { Select } from "../select/index.js";
	import { Switch } from "../switch/index.js";
	import { toneIcon, toneVar } from "../_shared/tone.js";
	import { resolveToastLifetime, type ToastLifetime, type ToastLifetimes } from "./lifetime.js";
	import { TOAST_LONG_MS, TOAST_PACE, TOAST_SHORT_MS } from "./timing.js";
	import { toast, type ToastDismissReason, type ToastOptions } from "./toast.js";
	import Toaster from "./Toaster.svelte";

	let {
		id,
		shortMs = TOAST_SHORT_MS,
		longMs = TOAST_LONG_MS,
		withAction = false,
		neutral = "default",
		info = "default",
		success = "default",
		warn = "default",
		critical = "default",
	}: LifetimesDemoProps = $props();

	const ROWS: { tone: ToastTone; name: string; message: string; description: string }[] = [
		{ tone: "neutral", name: "Neutral", message: "Draft saved", description: "Only you can see it until you publish." },
		{ tone: "info", name: "Info", message: "The export is running", description: "You get an email when it is ready." },
		{ tone: "success", name: "Success", message: "Payment booked", description: "INV-0042, 69.00" },
		{ tone: "warn", name: "Warn", message: "Receipt missing", description: "Without a receipt the expense cannot be paid out." },
		{ tone: "critical", name: "Critical", message: "The upload failed", description: "The server did not answer. Try again in a minute." },
	];
	const PRESETS = [
		{ value: "calm", label: "Calm, 8 / 12 s", ...TOAST_PACE.calm },
		{ value: "brisk", label: "Brisk, 5 / 10 s", ...TOAST_PACE.brisk },
	] as const;
	const CHOICE_LABEL: Record<LifetimeChoice, string> = {
		default: "Default",
		off: "Off",
		short: "Short",
		long: "Long",
		"20s": "20 s (custom)",
	};
	const REASON: Record<ToastDismissReason, string> = {
		timeout: "Closed by its timer",
		"close-button": "Closed by hand",
		swipe: "Swiped away",
		action: "Closed by its action",
		programmatic: "Closed by “Close all”",
	};

	// Follow the story's controls until the panel changes one.
	let short = $derived(shortMs);
	let long = $derived(longMs);
	let action = $derived(withAction);
	let choices = $derived<Record<ToastTone, LifetimeChoice>>({ neutral, info, success, warn, critical });
	let editing = $state(false);
	let last = $state<Partial<Record<ToastTone, string>>>({});

	const preset = $derived(
		(editing ? undefined : PRESETS.find((p) => p.short === short && p.long === long)?.value) ?? "custom",
	);
	function pickPreset(value: string) {
		const found = PRESETS.find((p) => p.value === value);
		editing = !found;
		if (!found) return;
		short = found.short;
		long = found.long;
	}
	function pick(tone: ToastTone, choice: LifetimeChoice) {
		choices = { ...choices, [tone]: choice };
	}
	function seconds(text: string, set: (ms: number) => void) {
		const value = Number(text);
		if (value > 0) set(Math.round(value * 1000));
	}

	const lifetimes = $derived.by<ToastLifetimes>(() => {
		const tone: Partial<Record<ToastTone, ToastLifetime>> = {};
		for (const row of ROWS) {
			const choice = choices[row.tone];
			if (choice !== "default") tone[row.tone] = choice === "20s" ? 20000 : choice;
		}
		return preset === "custom" ? { short, long, tone } : { pace: preset, tone };
	});
	const resolved = $derived(
		ROWS.map((row) => ({ ...row, ms: resolveToastLifetime(row.tone, { action }, lifetimes) })),
	);
	const longest = $derived(Math.max(12000, ...resolved.map((r) => r.ms).filter(Number.isFinite)));
	const say = (ms: number) => (Number.isFinite(ms) ? `${ms / 1000} s` : "Until closed");

	/** What an app writes for this panel; keys at the library's value are left out. */
	const code = $derived.by(() => {
		const tones = Object.entries(lifetimes.tone ?? {}).map(([tone, value]) => `${tone}: ${JSON.stringify(value)}`);
		const custom = preset === "custom";
		const keys = [
			preset === "brisk" ? 'pace: "brisk"' : "",
			!custom || short === TOAST_SHORT_MS ? "" : `short: ${short}`,
			!custom || long === TOAST_LONG_MS ? "" : `long: ${long}`,
			tones.length ? `tone: { ${tones.join(", ")} }` : "",
		].filter(Boolean);
		return keys.length ? `<AuroraRoot toastLifetimes={{ ${keys.join(", ")} }}>` : "<AuroraRoot>";
	});

	function raise(row: (typeof ROWS)[number]) {
		const start = performance.now();
		const options: ToastOptions = {
			description: row.description,
			onDismiss: ({ reason }) => {
				last[row.tone] = `${REASON[reason]} after ${((performance.now() - start) / 1000).toFixed(1)} s`;
			},
			...(action ? { action: { label: "Open", onAction: () => {} } } : {}),
		};
		if (row.tone === "neutral") toast(row.message, options);
		else toast[row.tone](row.message, options);
	}
	const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
	// One per frame: svelte-sonner measures toasts that mount together short.
	async function raiseAll() {
		for (const row of ROWS) {
			raise(row);
			await nextFrame();
		}
	}
</script>

<AuroraRoot toastLifetimes={lifetimes}>
	<Toaster limit={5} stacking="responsive" />
	<div class="room @container w-full max-w-3xl text-body text-ink-900">
		<div class="settings grid gap-5">
			<div class="grid content-start gap-2">
				<p class="m-0 font-semibold">Short / long</p>
				<SegmentedControl
					stretch
					aria-label="Short / long"
					options={[...PRESETS.map(({ value, label }) => ({ value, label })), { value: "custom", label: "Custom" }]}
					value={preset}
					onValueChange={pickPreset}
				/>
				{#if preset === "custom"}
					<div class="mt-1 grid grid-cols-2 gap-3">
						<Field.Root for="{id}-short">
							<Field.Label>Short</Field.Label>
							<Input type="number" min="0.5" max="120" step="0.5" value={short / 1000} onValueChange={(v) => seconds(v, (ms) => (short = ms))}>
								{#snippet trailing()}<span class="text-ink-500">s</span>{/snippet}
							</Input>
						</Field.Root>
						<Field.Root for="{id}-long">
							<Field.Label>Long</Field.Label>
							<Input type="number" min="0.5" max="120" step="0.5" value={long / 1000} onValueChange={(v) => seconds(v, (ms) => (long = ms))}>
								{#snippet trailing()}<span class="text-ink-500">s</span>{/snippet}
							</Input>
						</Field.Root>
					</div>
				{/if}
			</div>
			<div class="grid content-start gap-2">
				<p class="m-0 font-semibold">Critical toasts</p>
				<SegmentedControl
					stretch
					aria-label="Critical toasts"
					options={[
						{ value: "off", label: "Off (stay)" },
						{ value: "long", label: "Long" },
					]}
					value={choices.critical === "default" ? "off" : choices.critical}
					onValueChange={(v) => pick("critical", v as LifetimeChoice)}
				/>
			</div>
		</div>

		<div role="table" aria-label="What each tone resolves to" class="mt-6 overflow-hidden rounded-surface border border-hairline bg-card">
			<div role="rowgroup" class="heads">
				<div role="row" class="tone-row grid gap-x-4 px-4 pt-3 text-meta text-ink-500">
					<span role="columnheader">Tone</span>
					<span role="columnheader">The app’s lifetime</span>
					<span role="columnheader">Resolves to</span>
					<span role="columnheader" class="w-16"><span class="sr-only">Try it</span></span>
				</div>
			</div>
			<div role="rowgroup">
				{#each resolved as row (row.tone)}
					{@const Icon = toneIcon[row.tone]}
					<div
						role="row"
						data-lifetime-row={row.tone}
						class="tone-row lined grid items-center gap-x-4 gap-y-3 px-4 py-3"
					>
						<span role="rowheader" class="flex items-center gap-2.5 font-semibold">
							<span
								class="grid size-7 flex-none place-items-center rounded-control"
								style:background={toneVar(row.tone, "tint")}
								style:color={toneVar(row.tone, "onTint")}
							>
								<Icon class="size-4" aria-hidden="true" />
							</span>
							{row.name}
						</span>
						<div role="cell" class="late">
							<Select
								aria-label="{row.name}: the app’s lifetime"
								bind:value={() => choices[row.tone], (v) => pick(row.tone, v)}
							>
								{#each LIFETIME_CHOICES as choice (choice)}
									<option value={choice}>{CHOICE_LABEL[choice]}</option>
								{/each}
							</Select>
						</div>
						<div role="cell" class="min-w-0">
							<span class="font-semibold tabular-nums" data-resolved>{say(row.ms)}</span>
							<span class="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
								<span
									class="bar block h-full rounded-full"
									style:width="{Number.isFinite(row.ms) ? (row.ms / longest) * 100 : 100}%"
									style:background={toneVar(row.tone, "dot")}
								></span>
							</span>
						</div>
						<div role="cell" class="late justify-self-end">
							<Button size="sm" variant="secondary" aria-label="Show the {row.name.toLowerCase()} toast" onclick={() => raise(row)}>Show</Button>
						</div>
						{#if last[row.tone]}
							<div role="cell" class="last col-span-full text-meta text-ink-500 tabular-nums">Last toast: {last[row.tone]}</div>
						{/if}
					</div>
				{/each}
			</div>
		</div>

		<div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
			<Button onclick={raiseAll}>Show all five</Button>
			<Button variant="secondary" onclick={() => toast.dismiss()}>Close all</Button>
			<Switch bind:checked={action}>With an action (stays until closed)</Switch>
		</div>

		<p class="mt-6 mb-2 text-meta text-ink-500">What the app writes</p>
		<pre class="wrap m-0 rounded-control bg-muted p-3 text-meta break-words text-ink-900"><code data-code>{code}</code></pre>
	</div>
</AuroraRoot>

<!-- The demo's one-off layout, here and not as utilities: it would grow the stylesheet of every page of the Handbook. -->
<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* Room under the table for the stack, where it would cover it. */
		.room {
			padding-bottom: 12rem;
		}
		.tone-row {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		}
		.lined:not(:first-child) {
			border-top: 1px solid var(--hairline);
		}
		.late {
			order: 1;
		}
		.last {
			order: 2;
		}
		.bar {
			transition: width var(--dur-base) var(--ease-out);
		}
		.wrap {
			white-space: pre-wrap;
		}
		@container (width < 42rem) {
			.heads {
				position: absolute;
				width: 1px;
				height: 1px;
				overflow: hidden;
				clip-path: inset(50%);
				white-space: nowrap;
			}
		}
		@container (width >= 42rem) {
			.settings {
				grid-template-columns: 3fr 2fr;
			}
			.tone-row {
				grid-template-columns: 8.5rem 10.5rem minmax(0, 1fr) auto;
			}
			.late {
				order: 0;
			}
		}
		@media (width >= 80rem) {
			.room {
				padding-bottom: 0;
			}
		}
		@media (prefers-reduced-motion: reduce) {
			.bar {
				transition: none;
			}
		}
	}
</style>
