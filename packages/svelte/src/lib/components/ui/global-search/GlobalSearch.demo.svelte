<script lang="ts" module>
	/** What the sample shows once it stands: the live search, or one state of it held still. */
	export type DemoState = "live" | "recent" | "hits" | "loading" | "pending" | "none" | "error";
</script>

<script lang="ts">
	// An invented field-service app: its customers, jobs and invoices are searched in memory,
	// after a pause that stands for the server.
	import { untrack } from "svelte";
	import BriefcaseBusiness from "@lucide/svelte/icons/briefcase-business";
	import Receipt from "@lucide/svelte/icons/receipt-euro";
	import UserRound from "@lucide/svelte/icons/user-round";
	import { GlobalSearch, type GlobalSearchGroup, type GlobalSearchHit, type GlobalSearchProps } from "./index.js";

	let { state: shown = "live", ...props }: GlobalSearchProps & { state?: DemoState } = $props();

	const CUSTOMERS: GlobalSearchHit[] = [
		{ id: "c1", href: "/customers/berger", title: "Berger Heating", description: "Harbour Road 12, Millbrook", icon: UserRound },
		{ id: "c2", href: "/customers/bergmann", title: "Bergmann & Sons", description: "Mill Lane 4, Ashford", icon: UserRound },
		{ id: "c3", href: "/customers/north-dairy", title: "North Dairy", description: "Station Street 30, Millbrook", icon: UserRound },
	];
	const JOBS: GlobalSearchHit[] = [
		{ id: "j1", href: "/jobs/1042", title: "Boiler service", description: "Berger Heating, job 1042", icon: BriefcaseBusiness, figure: "12 May" },
		{ id: "j2", href: "/jobs/1047", title: "Replace the circulation pump in the north wing", description: "Bergmann & Sons, job 1047", icon: BriefcaseBusiness, figure: "14 May" },
		{ id: "j3", href: "/jobs/1051", title: "Cooling unit, yearly check", description: "North Dairy, job 1051", icon: BriefcaseBusiness, figure: "20 May" },
	];
	const INVOICES: GlobalSearchHit[] = [
		{ id: "i1", href: "/invoices/2026-118", title: "Invoice 2026-118", description: "Berger Heating, paid", icon: Receipt, figure: "€1,284.50" },
		{ id: "i2", href: "/invoices/2026-121", title: "Invoice 2026-121", description: "Bergmann & Sons, open", icon: Receipt, figure: "€412.00" },
	];
	const RECENT = [CUSTOMERS[2]!, JOBS[0]!, INVOICES[1]!];

	function find(text: string): GlobalSearchGroup[] {
		const words = text.toLowerCase();
		const only = (items: GlobalSearchHit[]) => items.filter((hit) => `${hit.title} ${hit.description}`.toLowerCase().includes(words));
		return [
			{ id: "customers", heading: "Customers", items: only(CUSTOMERS) },
			{ id: "jobs", heading: "Jobs", items: only(JOBS) },
			{ id: "invoices", heading: "Invoices", items: only(INVOICES) },
		];
	}

	const held = untrack(() => shown);
	const live = held === "live";
	const filled = held === "hits" || held === "pending";
	let value = $state(live || held === "recent" ? "" : held === "none" ? "zebra" : "berg");
	let open = $state(!live);
	let groups = $state(filled ? find("berg") : []);
	let recent = $state(RECENT);
	let loading = $state(held === "loading");
	let answer: ReturnType<typeof setTimeout> | undefined;

	function search(text: string) {
		clearTimeout(answer);
		loading = true;
		answer = setTimeout(() => {
			groups = find(text);
			loading = false;
		}, 250);
	}
	$effect(() => () => clearTimeout(answer));
	// The search closes when its place turns narrow or wide; a state held still opens again.
	const keepOpen = { get: () => open, set: (next: boolean) => (open = next || !live) };
</script>

<!-- The sample's links stay on the page; on a phone they stand outside this part of the tree. -->
<svelte:window
	onclick={(e) => {
		if (!e.metaKey && !e.ctrlKey && (e.target as Element).closest?.('[data-slot="global-search-hit"]')) e.preventDefault();
	}}
/>

<GlobalSearch
	bind:value
	bind:open={keepOpen.get, keepOpen.set}
	{groups}
	{recent}
	{loading}
	pending={held === "pending"}
	error={held === "error" ? true : undefined}
	onRetry={held === "error" ? () => {} : undefined}
	onSearch={live || filled ? search : undefined}
	onRecentClear={() => (recent = [])}
	onFollow={(hit) => (recent = [hit, ...recent.filter((one) => one.id !== hit.id)].slice(0, 5))}
	placeholder="Search customers, jobs, invoices"
	{...props}
/>
