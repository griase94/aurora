<script lang="ts" module>
	import type { FileFieldFile, FileFieldProps } from "./index.js";

	/** A photo of a ticket that never existed, drawn here. */
	const TICKET =
		"data:image/svg+xml," +
		encodeURIComponent(
			`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 88"><rect width="88" height="88" fill="#7f93a8"/><path d="M0 62 88 44v44H0z" fill="#5d7288"/><g transform="rotate(-8 44 44)"><rect x="17" y="13" width="54" height="66" rx="3" fill="#fbfaf6"/><rect x="24" y="21" width="26" height="6" rx="1" fill="#2f5d8c"/><path d="M24 35h40M24 41h33M24 47h37M24 65h22" stroke="#a9adb3" stroke-width="2.5"/><path d="M54 57v14M58 57v14M61 57v14M64 57v14" stroke="#30343b" stroke-width="1.5"/></g></svg>`,
		);

	export const RECEIPT: FileFieldFile = { name: "receipt-march.pdf", size: 412_000 };
	export const PHOTO: FileFieldFile = { name: "ferry-ticket.jpg", size: 1_480_000, type: "image/jpeg", previewUrl: TICKET };
	export const LONG: FileFieldFile = {
		name: "scan-of-the-signed-agreement-second-version-2026.pdf",
		size: 2_310_000,
	};
	/** What the examples take. */
	export const TAKES = { accept: "image/*,application/pdf", maxBytes: 10 * 1024 * 1024 } as const;
</script>

<script lang="ts">
	/**
	 * A FileField in a state that only an act brings about: a file being
	 * prepared, a file dragged over it, a file that was turned away.
	 */
	import { FieldGroup } from "../field-group/index.js";
	import { provideDemoLanguage, type DemoLanguage } from "../_shared/demo-language.js";
	import { FileField } from "./index.js";

	let {
		id,
		label = "Receipt",
		hint,
		error,
		show = "rest",
		share = 0.42,
		lang = "en",
		...rest
	}: Omit<FileFieldProps, "id"> & {
		id: string;
		label?: string;
		hint?: string;
		error?: string;
		/** The state to bring about on arrival. */
		show?: "rest" | "busy" | "over" | "refused";
		/** How far a busy field is; undefined: unknown. */
		share?: number | undefined;
		lang?: DemoLanguage;
	} = $props();

	provideDemoLanguage(() => lang);
	let input = $state<HTMLInputElement | null>(null);

	const prepare: FileFieldProps["prepare"] = $derived(
		show === "busy"
			? (_file, { progress }) => {
					if (share !== undefined) progress(share);
					return new Promise(() => {});
				}
			: undefined,
	);

	$effect(() => {
		if (!input || show === "rest") return;
		const drag = new DataTransfer();
		if (show === "refused") drag.items.add(new File(["Bring the tickets."], "notes.txt", { type: "text/plain" }));
		else drag.items.add(new File(["%PDF"], "receipt-march.pdf", { type: "application/pdf" }));
		if (show === "over") {
			input.dispatchEvent(new DragEvent("dragenter", { bubbles: true, cancelable: true, dataTransfer: drag }));
			return;
		}
		input.files = drag.files;
		input.dispatchEvent(new Event("change", { bubbles: true }));
	});
</script>

<div {lang}>
	<FieldGroup {label} for={id} {hint} {error}>
		{#snippet children({ describedBy, invalid })}
			<FileField {...TAKES} {...rest} {id} bind:ref={input} {prepare} aria-describedby={describedBy} {invalid} />
		{/snippet}
	</FieldGroup>
</div>
