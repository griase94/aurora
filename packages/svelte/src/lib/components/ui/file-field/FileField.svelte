<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLInputAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { FileFieldFile } from "./file.js";
	import type { FileFieldMessages } from "./messages.js";
	import type { FileFieldVariant } from "./variant.js";

	type Native = Omit<
		HTMLInputAttributes,
		| "type"
		| "value"
		| "defaultValue"
		| "checked"
		| "defaultChecked"
		| "files"
		| "multiple"
		| "accept"
		| "capture"
		| "size"
		| "width"
		| "height"
		| "children"
	>;

	/** How the parts of the field stand; `auto` is the variant's own arrangement. */
	export type FileFieldLayout = "auto" | "stack" | "row" | "split" | "stage";

	export type FileFieldProps = WithElementRef<Native, HTMLInputElement> & {
		/** The chosen file; `null` while there is none. Bindable. */
		value?: File | null;
		/** Fires after a person chose, replaced or removed a file, never for a refused one. */
		onValueChange?: (value: File | null) => void;
		/** A file the server already has, shown while no new one is chosen. Bindable: removing it sets `null`. */
		stored?: FileFieldFile | null;
		/** Fires with `null` after a person removed the stored file, and with the file when a form reset brought it back. */
		onStoredChange?: (stored: FileFieldFile | null) => void;
		/**
		 * The name under which the form posts `true` while the stored file is removed and no new one is
		 * chosen. Without it a removed file and a kept one post the same.
		 */
		removedName?: string;
		/** The types the field takes, as the native attribute (`image/*,application/pdf`). A dropped file is held to it too. */
		accept?: string;
		/** The largest file the field takes, in bytes. With `prepare` it holds for the prepared file. */
		maxBytes?: number;
		/** Offers the camera beside the file picker under a finger: `true` or `environment` for the back camera, `user` for the front one. */
		capture?: boolean | "user" | "environment";
		/**
		 * Works on a chosen file before the field takes it (compression, a scan). Report the share done
		 * with `progress(0…1)`; `signal` aborts when the person cancels or chooses another file. A form
		 * waits for it. Throw to refuse the file.
		 */
		prepare?: (file: File, o: { progress: (share: number) => void; signal: AbortSignal }) => Promise<File>;
		/**
		 * How the field asks for a file: `dropzone`, a dashed area with the buttons in it, or `quiet`,
		 * the frame of every field. Default: the app's `fileFieldVariant`, else `dropzone`.
		 */
		variant?: FileFieldVariant;
		/**
		 * How the parts of the empty field stand. `auto` (default): a dropzone is a `stack`, a quiet field a
		 * `split` while it is narrower than 24rem, else a `row`. `stack` has the words over the buttons, `row` is
		 * one line, `split` whole parts to press, `stage` one tall target for a column of its own.
		 */
		layout?: FileFieldLayout;
		/** Marks the field wrong: `aria-invalid`, the critical edge and mark. */
		invalid?: boolean;
		/** Replaces the picture or the type's glyph. Its square follows the layout: 44 px in a row and in a narrow `stack` or `split`, 72 in a wider one, up to 174 in `stage`. */
		preview?: Snippet<[FileFieldFile]>;
		/** A line of its own above the row, inside the frame. A file dropped on it counts too. */
		head?: Snippet;
		/** Overrides the component's own words. */
		messages?: Partial<FileFieldMessages>;
	};
</script>

<!--
@component
One field for one file. The frame (`data-slot="file-field"`, `class`, `style`, `hidden`) shows what
the field holds; the native file input inside (`data-slot="file-field-input"`, `ref` and the native
attributes) posts the file, lies over the empty field and is what its label, a summary's jump and the
browser's validation reach. Joins the nearest Field.
-->
<script lang="ts">
	import { flushSync, onDestroy, onMount, tick, untrack } from "svelte";
	import { on } from "svelte/events";
	import CameraIcon from "@lucide/svelte/icons/camera";
	import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
	import FileIcon from "@lucide/svelte/icons/file-text";
	import FileUpIcon from "@lucide/svelte/icons/file-up";
	import ImageIcon from "@lucide/svelte/icons/image";
	import LoaderCircleIcon from "@lucide/svelte/icons/loader-circle";
	import RefreshIcon from "@lucide/svelte/icons/refresh-cw";
	import XIcon from "@lucide/svelte/icons/x";
	import { announce } from "../../../a11y/announce.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import FieldLock from "../_shared/FieldLock.svelte";
	import { onFormReset } from "../_shared/form-reset.js";
	import { guardProblem } from "../_shared/guard-problem.svelte.js";
	import { ownRequiredWords } from "../_shared/required-words.js";
	import { cn } from "../../../utils.js";
	import { Button, buttonVariants } from "../button/index.js";
	import { joinField } from "../field/join.js";
	import { IconButton } from "../icon-button/index.js";
	import { accessibleLabelText } from "../smart-field/label-text.js";
	import { closeGap } from "./close-gap.js";
	import { acceptedTypes, accepts, shortName, sizeText, splitName, typeName } from "./file.js";
	import { fileFieldMessages } from "./messages.js";
	import "./file-field.css";

	let {
		ref = $bindable(null),
		value = $bindable(null),
		onValueChange,
		stored = $bindable(null),
		onStoredChange,
		removedName,
		accept,
		maxBytes,
		capture = false,
		prepare,
		variant: variantProp,
		layout: layoutProp = "auto",
		invalid,
		preview,
		head,
		messages,
		class: className,
		style,
		hidden,
		onchange,
		onclick,
		...restProps
	}: FileFieldProps = $props();

	const uid = $props.id();
	const aurora = useAurora();
	const variant = $derived(variantProp ?? aurora.fileFieldVariant ?? "dropzone");
	const layout = $derived(layoutProp === "auto" && variant === "dropzone" ? "stack" : layoutProp);
	/** In a stack a button is as wide as the field: large text wraps in it, under the glyph if it has to, and is never cut. */
	const stacked = $derived(
		layout === "stack"
			? "h-auto min-h-control-sm min-w-0 shrink flex-wrap px-[min(0.75rem,12px)] py-1.5 whitespace-normal [overflow-wrap:anywhere]"
			: undefined,
	);
	const t = useMessages(fileFieldMessages, () => messages);
	const initial = value;
	let root = $state<HTMLDivElement | null>(null);

	/** The submit guard's word, or a refusal, where no field stands around; there the field shows it. */
	const guard = guardProblem(() => root, { alone: true });

	// ── What the field takes, in words ──────────────────────────────────────
	const limit = $derived(maxBytes === undefined ? undefined : sizeText(maxBytes, aurora.locale));
	const types = $derived(
		new Intl.ListFormat(aurora.locale, { type: "disjunction" }).format(acceptedTypes(accept, (kind) => t.kind({ kind }))),
	);
	const allowed = $derived(types || limit ? t.allowed({ types: types || undefined, limit }) : "");

	// ── State ───────────────────────────────────────────────────────────────
	/** The file `prepare` works on. */
	let job = $state.raw<{ file: File; stop: AbortController } | null>(null);
	let share = $state<number>();
	let refusal = $state("");
	let over = $state(false);
	/** The stored file a person removed: a reset brings it back, until the page writes `stored`. */
	let gone = $state.raw<FileFieldFile | null>(null);
	/** The page let go of a file chosen after that removal, as after a save: what it stores next is news. */
	let replaced = false;
	/** What the page handed over while that file was here. A save may store first and let go of the file after it. */
	let withheld: FileFieldFile | null = null;
	/** The page is awake: with a file, the tab stops are the buttons, not the input. */
	let awake = $state(false);

	const flag = (v: unknown) => v === true || v === "true" || v === "";
	/** Beside the word a glyph's square is as high as the word's button. */
	const BESIDE = "@md/file-field:size-control-sm @md/file-field:hit-area";
	const about = `${uid}-about`;
	const problemId = `${uid}-problem`;
	const ownDescribedBy = $derived(
		[restProps["aria-describedby"], about, guard.message !== null && problemId].filter(Boolean).join(" "),
	);
	const field = joinField(() => ({
		...restProps,
		"aria-invalid": invalid ?? restProps["aria-invalid"] ?? (guard.message !== null ? true : undefined),
		"aria-describedby": ownDescribedBy,
	}));
	const bad = $derived(
		field ? field.invalid : (invalid ?? flag(restProps["aria-invalid"])) || guard.message !== null,
	);
	const off = $derived(field ? field.disabled : flag(restProps.disabled));
	const locked = $derived(field ? field.readonly : flag(restProps.readonly));
	/** Read-only cannot be answered, and a stored file is an answer: neither stops a form. */
	const asked = $derived((field ? field.required : flag(restProps.required)) && !locked && !stored);
	/** Off, locked, or inside a native disabled fieldset, which no prop tells. */
	const closed = () => off || locked || !!ref?.matches(":disabled");

	let url = $state<string>();
	/** A picture this browser cannot draw (a HEIC photo): the glyph stands in. */
	let broken = $state<string>();
	$effect(() => {
		if (!value?.type.startsWith("image/")) return;
		const made = (url = URL.createObjectURL(value));
		return () => {
			URL.revokeObjectURL(made);
			url = undefined;
		};
	});

	const held = $derived<FileFieldFile | null>(
		value ? { name: value.name, size: value.size, type: value.type, previewUrl: url } : (stored ?? null),
	);
	const shown = $derived<FileFieldFile | null>(job ? { name: job.file.name } : held);
	/** What the row shows: `empty` invites, `none` is an empty field nobody can fill. */
	const view = $derived(job ? "busy" : held ? "file" : locked ? "none" : "empty");
	const status = $derived(over ? "over" : job ? "busy" : refusal ? "refused" : held ? "filled" : "empty");
	// Around a file the frame is a group with the field's name: the label names only the input.
	const groupIds = $derived(
		restProps["aria-labelledby"] ?? (restProps["aria-label"] ? undefined : field?.labelId),
	);
	const groupName = $derived.by(() => {
		if (groupIds || view === "empty") return undefined;
		const label = ref?.labels?.[0];
		return restProps["aria-label"] ?? ((label && accessibleLabelText(label)) || undefined);
	});
	const describedBy = $derived(field?.attrs?.["aria-describedby"] ?? ownDescribedBy);
	/** The error alone: the group's own words already say what it holds. */
	const errorIds = $derived(bad ? describedBy.split(" ").filter((id) => id !== about).join(" ") : "");
	/** The buttons of a file somebody can still change. */
	const acts = $derived(!!shown && !off && !locked);
	const facts = $derived(
		held
			? [held.size !== undefined && sizeText(held.size, aurora.locale), typeName(held)].filter(Boolean).join(" · ")
			: "",
	);
	const percent = $derived(
		share === undefined ? undefined : new Intl.NumberFormat(aurora.locale, { style: "percent" }).format(share),
	);
	// The browser says the name of a file its input holds, never that of a stored one.
	const description = $derived(
		[!value && held && [held.name, facts].filter(Boolean).join(", "), locked ? t.readonly : allowed]
			.filter(Boolean)
			.join(". "),
	);

	/** The words the group around has for an empty press. They stand in its markup, and may change with the language. */
	let words = $state<string>();
	$effect(() => {
		if (!asked || !ref) return;
		const read = () => (words = ownRequiredWords(ref));
		read();
		const around = ref.closest('[data-slot="field"], [data-slot="field-group"]');
		if (!around) return;
		const watch = new MutationObserver(read);
		watch.observe(around, { attributeFilter: ["data-required-message"] });
		return () => watch.disconnect();
	});
	$effect(() => ref?.setCustomValidity(job ? t.wait : asked && !value ? (words ?? t.required) : ""));

	// ── The input ───────────────────────────────────────────────────────────
	/** Put the field's own file into the input, which is what posts. */
	function put(file: File | null) {
		if (!ref || (ref.files?.[0] ?? null) === file) return;
		if (!file) {
			ref.value = "";
			return;
		}
		const list = new DataTransfer();
		list.items.add(file);
		ref.files = list.files;
	}

	/** An event of our own, for the form's listeners: nothing to read from it. */
	let own = false;
	function tell(...types: ("input" | "change")[]) {
		// The input's validity and the hidden input are right before a listener reads them.
		flushSync();
		own = true;
		for (const type of types) ref?.dispatchEvent(new Event(type, { bubbles: true }));
		own = false;
	}

	/** What the field holds by its own doing. Anything else was written by the page, whose word is newer. */
	const known: { file: File | null; stored: string } = { file: null, stored: "" };
	$effect(() => {
		const file = value ?? null;
		// By content: a page that builds the object anew has not changed it.
		let kept = JSON.stringify(stored ?? null);
		untrack(() => {
			// A file chosen before the page woke up, or kept by the browser over a way back.
			const early = awake ? [] : [...(ref?.files ?? [])];
			if (gone && !file && known.file) {
				replaced = true;
				if (withheld && !stored) {
					stored = withheld;
					kept = JSON.stringify(stored ?? null);
				}
			}
			// The person removed it here, and a page that loads its data again hands it over once more:
			// it stays removed. The very object that was removed is a page that takes the removal back.
			if (awake && gone && !replaced && stored && stored !== gone && kept === JSON.stringify(gone)) {
				withheld = file && stored;
				stored = null;
				if (!stored) kept = "null";
			}
			if (awake && (file !== known.file || kept !== known.stored)) {
				halt();
				settle();
				if (kept !== known.stored) gone = withheld = null;
			}
			awake = true;
			known.file = file;
			known.stored = kept;
			// Read-only: only this script keeps the picker shut.
			if (early.length && !file && !closed())
				// The Field around drops an error about the file before, and listens only once it is awake itself.
				void take(early).then(async (done) => {
					if (!done) return;
					await tick();
					tell("input", "change");
				});
			else put(file);
		});
	});

	$effect(() => {
		void restProps.form;
		const owner = ref?.form;
		if (!owner) return;
		return onFormReset(
			owner,
			() => value,
			(before) => {
				halt();
				settle();
				if (value === before) value = initial;
				if (gone && !stored) {
					stored = gone;
					onStoredChange?.(stored);
				}
				gone = null;
				put(value);
			},
		);
	});

	// ── Taking a file ───────────────────────────────────────────────────────
	/** The sentence in the line of the field around, which clears it on the next change. */
	function say(message: string | null) {
		ref?.dispatchEvent(new CustomEvent("fieldproblem", { bubbles: true, cancelable: true, detail: { message, answers: true } }));
	}
	// The field around listens only once it is awake itself, which is after its children: a file refused
	// on waking up says so again then.
	onMount(() => void tick().then(() => refusal && say(refusal)));

	/** The refusal is answered: its sentence goes. */
	function settle() {
		if (!refusal) return;
		refusal = "";
		say(null);
	}

	function halt() {
		job?.stop.abort();
		job = null;
		share = undefined;
	}
	onDestroy(halt);

	/** A button that goes with its state takes the focus along: the input, which every state has, gets it. */
	async function keepFocus() {
		const doc = root?.ownerDocument;
		if (!doc || !root?.contains(doc.activeElement)) return;
		await tick();
		if (!root?.contains(doc.activeElement)) ref?.focus({ preventScroll: true });
	}

	/** The file held before stays, and the sentence says so. */
	function refuse(sentence: string) {
		refusal = held && !job ? `${sentence} ${t.kept({ name: shortName(held.name) })}` : sentence;
		put(value);
		say(refusal);
		announce(refusal, { from: ref });
	}

	function commit(next: File | null): boolean {
		const before = value;
		settle();
		value = next; // a function binding may refuse: read it back
		known.file = value ?? null;
		put(value);
		if (value === before) return false;
		onValueChange?.(value);
		return true;
	}

	/** Why a file does not fit, by what is known without opening it; "" when it does. */
	function misfit(file: File, sized: boolean): string {
		const name = shortName(file.name);
		if (!file.size) return t.unreadable({ name });
		if (!accepts(file, accept)) return t.wrongType({ name, types });
		if (sized && maxBytes !== undefined && file.size > maxBytes) return t.tooLarge({ name, limit: limit ?? "" });
		return "";
	}

	/** Take one file; true once it is the field's value. */
	async function take(files: File[], folder = false): Promise<boolean> {
		const file = files[0];
		if (!file) return false;
		const name = shortName(file.name);
		const why =
			files.length > 1
				? t.several({ count: files.length })
				: folder
					? t.unreadable({ name })
					: misfit(file, !prepare);
		if (why) {
			refuse(why);
			return false;
		}
		void keepFocus();
		halt();
		let ready = file;
		if (prepare) {
			const mine = { file, stop: new AbortController() };
			refusal = "";
			say(null); // also the guard's sentence: the file it asked for is on its way
			job = mine;
			put(value);
			announce(t.preparing({}), { from: ref });
			let failure: string;
			try {
				ready = await prepare(file, {
					progress: (done) => {
						if (job === mine) share = Math.min(1, Math.max(0, done));
					},
					signal: mine.stop.signal,
				});
				failure = misfit(ready, true);
			} catch (error) {
				failure = t.failed({ name, error });
			}
			if (job !== mine) return false; // cancelled, gone, or another file came
			void keepFocus();
			halt();
			if (failure) {
				refuse(failure);
				return false;
			}
		}
		if (!commit(ready)) return false;
		announce(t.chosen({ name: shortName(ready.name) }), { from: ref });
		return true;
	}

	type Change = Event & { currentTarget: EventTarget & HTMLInputElement };
	function handleChange(e: Change) {
		// The page's own listener hears what the form hears: a file that was taken, or none.
		if (own) return void onchange?.(e);
		const files = [...(e.currentTarget.files ?? [])];
		const before = value;
		const taken = take(files);
		if (value !== before) {
			tell("input"); // the browser's own was held back; its `change` goes on to the form
			onchange?.(e);
			return;
		}
		// Nothing has changed yet, so the form hears of no change: the file was refused, or it is being
		// prepared, or the picker was cancelled in a browser that then empties the input.
		e.stopPropagation();
		if (!files.length) put(value);
		void taken.then((done) => done && tell("input", "change"));
	}

	// On the input itself: Svelte hears `onchange` at the root, after the form has.
	$effect(() => {
		if (ref) return on(ref, "change", (e) => handleChange(e as Change));
	});
	// The browser's `input` comes before anybody has looked at the file: `tell` sends one once it is taken.
	$effect(() => {
		if (ref) return on(ref, "input", (e) => void (own || e.stopPropagation()));
	});

	function cancel() {
		void keepFocus();
		halt();
		refusal = "";
		say(null); // also the sentence of a form that was asked to wait
	}

	function remove() {
		if (value) {
			if (!commit(null)) return;
			withheld = null;
		} else {
			const before = stored ?? null;
			settle();
			stored = null;
			if (stored) return; // the binding refused
			known.stored = "null";
			gone = before;
			replaced = false;
			withheld = null;
			onStoredChange?.(null);
		}
		tell("input", "change");
		ref?.focus({ preventScroll: true });
	}

	/** The camera's own press is on its way through the input. */
	let aiming = false;

	/** The one input, pointed at the camera for this press. Android opens it only for pictures alone. */
	function photo() {
		if (!ref) return;
		const input = ref;
		input.accept = "image/*";
		input.setAttribute("capture", capture === "user" ? "user" : "environment");
		aiming = true;
		input.click();
		aiming = false;
		setTimeout(() => letGo(input));
	}

	/** The input takes any file again. Also before every other press: a quick one overtakes the timer. */
	function letGo(input: HTMLInputElement) {
		if (!input.hasAttribute("capture")) return;
		input.removeAttribute("capture");
		if (accept) input.accept = accept;
		else input.removeAttribute("accept");
	}

	// ── Dropping one ────────────────────────────────────────────────────────
	/** The drag carries files, and the field takes them. */
	function wants(e: DragEvent): boolean {
		if (![...(e.dataTransfer?.types ?? [])].includes("Files")) return false;
		// Also for a closed field: the browser would leave the page for the file.
		e.preventDefault();
		const open = !closed();
		if (e.dataTransfer) e.dataTransfer.dropEffect = open ? "copy" : "none";
		return open;
	}
	let leaving: ReturnType<typeof setTimeout> | undefined;
	function handleDrag(e: DragEvent) {
		clearTimeout(leaving);
		over = wants(e);
	}
	function handleLeave(e: DragEvent & { currentTarget: HTMLElement }) {
		const to = e.relatedTarget as Node | null;
		if (to && e.currentTarget.contains(to)) return;
		const box = e.currentTarget.getBoundingClientRect();
		const inside = e.clientX > box.left && e.clientX < box.right && e.clientY > box.top && e.clientY < box.bottom;
		if (to || !inside) {
			over = false;
			return;
		}
		// Older WebKit names no target between two parts of the frame, and Escape ends a drag the same
		// way. Only a drag that goes on sends another `dragover`, within half a second.
		clearTimeout(leaving);
		leaving = setTimeout(() => (over = false), 600);
	}
	async function handleDrop(e: DragEvent) {
		over = false;
		if (!wants(e) || !e.dataTransfer) return;
		const folder = [...(e.dataTransfer.items ?? [])].some((i) => i.webkitGetAsEntry?.()?.isDirectory);
		if (await take([...e.dataTransfer.files], folder)) tell("input", "change");
	}
</script>

{#snippet fileName(name: string)}
	{#key name}
		{@const [start, end] = splitName(name)}
		<!-- Cut in the middle: the start gives way, the ending always shows. The two halves stand in the
		     name's own direction, the whole name in the page's. -->
		<span data-slot="file-field-name" {@attach closeGap}
			><span data-slot="file-field-name-line" dir="auto" title={name}
				><span data-slot="file-field-name-start">{start}</span>{#if end}<span>{end}</span>{/if}</span
			></span
		>
	{/key}
{/snippet}

<!-- Where every field has it: at the end, before the buttons that stand there. -->
{#snippet mark()}<span data-slot="file-field-mark"><CircleAlertIcon aria-hidden="true" /></span>{/snippet}

<div
	bind:this={root}
	data-slot="file-field"
	data-state={status}
	data-view={view}
	data-variant={variant}
	data-layout={layout}
	data-invalid={bad ? "" : undefined}
	data-disabled={off ? "" : undefined}
	data-readonly={locked ? "" : undefined}
	data-capture={capture ? "" : undefined}
	data-allowed={allowed ? "" : undefined}
	class={className}
	{style}
	{hidden}
>
	<div
		data-slot="file-field-frame"
		role={view === "empty" ? undefined : "group"}
		aria-label={groupName}
		aria-labelledby={view === "empty" ? undefined : groupIds}
		aria-describedby={view === "empty" ? undefined : errorIds || undefined}
		ondragenter={handleDrag}
		ondragover={handleDrag}
		ondragleave={handleLeave}
		ondrop={handleDrop}
	>
		{#if head}<div data-slot="file-field-head">{@render head()}</div>{/if}
		<div data-slot="file-field-body">
			{#if view === "empty" && capture}
				<!-- Before the page is awake a press on the camera falls through to the input, which works then. -->
				<button type="button" data-slot="file-field-photo" disabled={off} inert={!awake} onclick={photo}>
					<CameraIcon aria-hidden="true" />{t.photo}
				</button>
			{/if}
			<div data-slot="file-field-main">
				<span data-slot="file-field-place">
					{#if view === "busy"}
						<LoaderCircleIcon class="motion-safe:animate-spin" aria-hidden="true" />
					{:else if held && preview}
						{@render preview(held)}
					{:else if held?.previewUrl && held.previewUrl !== broken}
						<img src={held.previewUrl} alt="" onerror={() => (broken = held.previewUrl)} />
					{:else if held?.type?.startsWith("image/") || held?.previewUrl}
						<ImageIcon aria-hidden="true" />
					{:else if held || view === "none"}
						<FileIcon aria-hidden="true" />
					{:else}
						<FileUpIcon aria-hidden="true" />
					{/if}
				</span>
				{#if view === "empty"}
					<!-- For the eye only: the input that lies over it has the field's name and description. -->
					<span data-slot="file-field-words" aria-hidden="true">
						<span data-slot="file-field-prompt">
							<span data-say="choose">{t.choose}</span><span data-say="drop">{t.dropHere}</span><span data-say="none"
								>{t.none}</span
							>
						</span>
						<span data-slot="file-field-or">{t.orDrop}</span>
						{#if allowed}<span data-slot="file-field-allowed">{allowed}</span>{/if}
					</span>
				{:else}
					<span data-slot="file-field-words">
						{#if !shown}
							<span data-slot="file-field-prompt">{t.none}</span>
						{:else if shown.href}
							<a
								data-slot="file-field-link"
								href={shown.href}
								target="_blank"
								rel="noopener"
								aria-label={t.open({ name: shown.name })}>{@render fileName(shown.name)}</a
							>
						{:else}
							{@render fileName(shown.name)}
						{/if}
						{#if job}
							<span data-slot="file-field-facts">{t.preparing({ percent })}</span>
						{:else if facts}
							<span data-slot="file-field-facts">{facts}</span>
						{/if}
					</span>
				{/if}
			</div>
			{#if bad && !acts}{@render mark()}{/if}
			{#if view === "empty"}
				{#if capture}
					<span data-slot="file-field-photo-button">
						<Button type="button" variant="secondary" size="sm" class={stacked} disabled={off} inert={!awake} aria-label={t.photo} onclick={photo}
							><CameraIcon aria-hidden="true" /><span>{t.photo}</span></Button
						>
					</span>
				{/if}
				<span data-slot="file-field-choose-button" aria-hidden="true">
					<!-- A span knows no `:disabled`: the surface a disabled secondary Button has. -->
					<span
						class={cn(
							buttonVariants({ variant: "secondary", size: "sm" }),
							stacked,
							off && "border-(--au-button-secondary-edge-off) bg-(--au-button-secondary-ground-off) bg-none text-ink-500 shadow-none"
						)}><FileUpIcon aria-hidden="true" />{t.choose}</span>
				</span>
			{/if}
			<input
				{...restProps}
				{...field?.attrs}
				bind:this={ref}
				type="file"
				data-slot="file-field-input"
				title={restProps.title ?? ""}
				tabindex={view === "empty" || locked || !awake ? restProps.tabindex : -1}
				{accept}
				required={asked}
				readonly={undefined}
				aria-invalid={bad ? "true" : undefined}
				aria-describedby={describedBy}
				onclickcapture={(e) => {
					if (!aiming) letGo(e.currentTarget);
					restProps.onclickcapture?.(e);
				}}
				onclick={(e) => {
					onclick?.(e);
					if (locked) e.preventDefault();
				}}
			/>
			{#if locked}
				{#if !bad && !off}<span data-slot="file-field-lock"><FieldLock /></span>{/if}
			{:else if acts && shown}
				<span data-slot="file-field-actions">
					{#if bad}{@render mark()}{/if}
					{#if job}
						<IconButton icon={XIcon} class={BESIDE} aria-label={t.cancel({ name: shown.name })} onclick={cancel} />
					{:else}
						<!-- The word where the field has room for it, else the glyph; one button, one name. -->
						<Button
							type="button"
							variant="ghost"
							size="sm"
							class="@max-md/file-field:size-control-md @max-md/file-field:p-0 @max-md/file-field:[&_svg]:size-5 @max-md/file-field:[&_svg]:[stroke-width:1.75]"
							aria-label={t.replace({ name: shown.name })}
							onclick={() => ref?.click()}
							><RefreshIcon class="@md/file-field:hidden" aria-hidden="true" /><span class="hidden @md/file-field:inline"
								>{t.replaceShort}</span
							></Button
						>
						<IconButton icon={XIcon} class={BESIDE} aria-label={t.remove({ name: shown.name })} onclick={remove} />
					{/if}
				</span>
			{/if}
		</div>
		{#if job}
			<div
				data-slot="file-field-progress"
				role="progressbar"
				aria-label={t.preparing({})}
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={share === undefined ? undefined : Math.round(share * 100)}
			>
				<span style:inline-size={share === undefined ? undefined : `${share * 100}%`}></span>
			</div>
		{/if}
		<span id={about} hidden>{description}</span>
	</div>
	{#if removedName && gone && !stored && !value}
		<input type="hidden" name={removedName} value="true" form={restProps.form} disabled={off} />
	{/if}
	<!-- No live region: the guard, or the refusal, has already spoken this sentence. -->
	{#if guard.message !== null}<p id={problemId} data-slot="file-field-problem">{guard.message}</p>{/if}
</div>
