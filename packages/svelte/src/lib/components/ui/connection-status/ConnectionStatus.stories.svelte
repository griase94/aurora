<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import ConnectionStatus from "./ConnectionStatus.svelte";
	import type { KitParameters } from "$kit/kit-parameters";

	const kit: KitParameters = {
		status: "unverified",
		purpose: "Say, compactly and without alarm, that the browser is offline, and say once that it is back.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/connection-status/ConnectionStatus.svelte",
		anatomy: [{ n: 1, label: "Pill (popover trigger)", selector: '[data-slot="connection-status"]' }],
		keymap: [],
		canon: [{ size: "pill", classes: "h-7 rounded-full px-2.5 text-body font-medium hit-area; focus-visible:focus-ring", guard: "ConnectionStatus.test.ts" }],
		tokens: ["--sev-warn-tint", "--sev-warn-edge", "--sev-warn-on-tint", "--sev-warn-accent", "--positive-tint", "--sev-success-edge", "--sev-success-on-tint", "--dur-base", "--dur-fast", "--ease-out-expo"],
		related: ["Components/Feedback/Toast", "Components/Feedback/Callout"],
		guards: ["packages/svelte/src/lib/components/ui/connection-status/ConnectionStatus.test.ts"],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Status & identity/ConnectionStatus",
		component: ConnectionStatus,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			online: { control: "boolean", description: "Controlled override. Omit it and the pill follows navigator.onLine (online/offline events)." },
			label: { control: "text", description: "The pill's text while offline." },
			message: { control: "text", description: "The popover sentence while offline." },
			reconnectMessage: { control: "text", description: "Shown for 2000 ms when the connection returns." },
		},
		args: { online: false },
	});
</script>

<script lang="ts">
	let net = $state(true);
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<ConnectionStatus {...args} />
	{/snippet}
</Story>

<!-- Offline: a page that loads offline shows the pill at once. Click or press
     Enter on it for the full sentence. -->
<Story name="Offline" exportName="Offline">
	{#snippet template()}
		<div class="flex h-14 max-w-md items-center gap-3 rounded-lg bg-card px-3 shadow-(--shadow-card-edge)">
			<span class="min-w-0 flex-1 truncate text-base font-semibold">Auslagen</span>
			<ConnectionStatus online={false} />
		</div>
	{/snippet}
</Story>

<!-- States: under a pointer the edge deepens and the fill stays, so the text
     keeps its contrast. The accessibility check reads the hovered pill here. -->
<Story name="States" exportName="States">
	{#snippet template()}
		<div class="flex flex-wrap gap-x-6 gap-y-4">
			{#each [["Rest", undefined], ["Hover", "hover"], ["Focus", "focus-visible"]] as const as [label, force] (label)}
				<figure class="m-0 flex flex-col items-start gap-1.5">
					<div data-force-state={force}><ConnectionStatus online={false} /></div>
					<figcaption class="text-meta text-ink-500">{label}</figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- Reconnect: toggle the simulated network. Going offline settles for 1s
     (flaps never show); coming back shows „Wieder online“ for 2s, then nothing. -->
<Story name="Reconnect" exportName="Reconnect">
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-3">
			<div class="flex h-14 items-center gap-3 rounded-lg bg-card px-3 shadow-(--shadow-card-edge)">
				<span class="min-w-0 flex-1 truncate text-base font-semibold">Auslagen</span>
				<ConnectionStatus online={net} />
			</div>
			<label class="flex items-center gap-2 text-sm text-ink-700">
				<input type="checkbox" bind:checked={net} class="size-4" />
				Simulated network online
			</label>
		</div>
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		<div class="w-48 max-w-full" lang="de">
			<ConnectionStatus online={false} label="Keine Verbindung zum Vereinsserver" />
		</div>
		<!-- A long title gives way, the pill never does. -->
		<div class="mt-4 flex w-80 max-w-full items-center gap-3" lang="de" data-testid="header">
			<span class="truncate text-base font-semibold">Zuwendungsbestätigungen für das laufende Jahr</span>
			<ConnectionStatus online={false} label="Offline" />
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar">
			<ConnectionStatus online={false} label="غير متصل" message="ستُحفظ تغييراتك عند عودة الاتصال." />
		</div>
	{/snippet}
</Story>
