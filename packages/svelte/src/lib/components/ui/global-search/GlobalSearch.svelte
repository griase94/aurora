<script lang="ts" module>
	import type { Component } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { KbdKey } from "../kbd/index.js";
	import type { OverlayBackProps } from "../overlay/index.js";
	import type { GlobalSearchMessages } from "./messages.js";

	/** One thing the search found: a link to its page. */
	export interface GlobalSearchHit {
		/** Its identity within the group. */
		id: string;
		/** Where it leads, base path included. */
		href: string;
		/** Its name, on two lines at most; a longer one ends in dots and is whole in the link's name. */
		title: string;
		/** A second, quieter line: what tells two of the same name apart. */
		description?: string;
		/** An icon before the title, for the kind of thing. */
		icon?: Component<{ class?: string }>;
		/** A short figure at the end edge, already formatted: an amount, a date. */
		figure?: string;
	}

	/** Hits of one kind, under a heading. */
	export interface GlobalSearchGroup {
		/** Its identity. */
		id: string;
		/** What the hits are: "Customers". */
		heading: string;
		/** The hits, best first. */
		items: readonly GlobalSearchHit[];
	}

	/** The pause in typing before the app is asked: `short` 150 ms, `long` 400 ms, or milliseconds. */
	export type GlobalSearchDelay = "short" | "long" | number;

	export type GlobalSearchProps = WithElementRef<Omit<HTMLAttributes<HTMLDivElement>, "children">> &
		OverlayBackProps & {
			/** The text in the field. Bindable. */
			value?: string;
			/** Called with the new text on every keystroke, and with "" when it is cleared. */
			onValueChange?: (value: string) => void;
			/** The search is in use: the cursor is in its field, or the phone's form is open. Bindable. */
			open?: boolean;
			/** Called with the new value when it opens or closes. */
			onOpenChange?: (open: boolean) => void;
			/** What the app found for the text, in the app's order. */
			groups?: readonly GlobalSearchGroup[];
			/** What the person opened last, shown while the field is empty. The app keeps it; `onFollow` says what to keep. */
			recent?: readonly GlobalSearchHit[];
			/**
			 * Asks the app for hits, while the search is open: called with the text after a pause in typing, from
			 * `minLength` letters on. Return a promise that settles once `groups` holds the answer: until then the search
			 * waits, and one that fails shows as a failure. Without a promise, set `loading`.
			 */
			onSearch?: (text: string) => void | Promise<unknown>;
			/** How long that pause is: `short` (default) 150 ms, `long` 400 ms for a slow or costly search, or a number of milliseconds. */
			searchDelay?: GlobalSearchDelay;
			/** The first length that is searched; default 2. */
			minLength?: number;
			/** An answer is on its way. Not needed where `onSearch` returns a promise. */
			loading?: boolean;
			/** The hits shown are being renewed: they stay, and none of them stands ready for Enter. */
			pending?: boolean;
			/** The search failed: `true`, or a sentence that says why. */
			error?: string | true;
			/** Called by the retry button of an `error`; without it there is none. After a promise that failed the button asks `onSearch` again. */
			onRetry?: () => void;
			/** Forgets the recent entries; without it there is no button for that. */
			onRecentClear?: () => void;
			/** A hit or a recent entry was followed, in this tab or a new one. */
			onFollow?: (hit: GlobalSearchHit) => void;
			/** A 44 px button in place of the field, which opens the search over the whole screen: AppShell's `command` slot hands it in on a phone. */
			iconOnly?: boolean;
			/** The name the text is sent under when a form surrounds the search: Enter with no hit to follow then submits it, to a page with every hit. Not with `iconOnly`, whose field stands outside the form. */
			name?: string;
			/** The keys that put the cursor into the field from anywhere on the page; default `["mod", "K"]`. Name a modifier with it. `false` for none. */
			shortcut?: readonly KbdKey[] | false;
			/** The words in the empty field; default the search's name. */
			placeholder?: string;
			/** Overrides of this instance's words. */
			messages?: Partial<GlobalSearchMessages>;
		};

	const DELAYS = { short: 150, long: 400 } as const;
	/** The rows an unanswered search draws. */
	const WAITING_ROWS = [0, 1, 2];

	/** What stands under the field. `wait`: no answer yet, so what stood there stays. */
	type View = "none" | "recent" | "hits" | "loading" | "empty" | "error";
</script>

<script lang="ts">
	/**
	 * @component
	 * GlobalSearch: one search over the whole app, for AppShell's `command`
	 * slot. The app finds, this shows: groups of links under a quiet field,
	 * moved through with the arrow keys while the cursor stays in the field
	 * (APG combobox with a listbox popup). With `iconOnly` a button opens the
	 * same search over the screen.
	 */
	import { flushSync, tick, untrack } from "svelte";
	import type { Attachment } from "svelte/attachments";
	import Search from "@lucide/svelte/icons/search";
	import X from "@lucide/svelte/icons/x";
	import { cn } from "../../../utils.js";
	import { announce } from "../../../a11y/announce.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { commonMessages } from "../_shared/common-messages.js";
	import { tabbables } from "../_shared/focus-exit.js";
	import { onFormReset } from "../_shared/form-reset.js";
	import { revealIn } from "../_shared/reveal.js";
	import { ANNOUNCE_DEBOUNCE_MS, BUSY_DELAY_MS } from "../_shared/timing.js";
	import { Button } from "../button/index.js";
	import { IconButton } from "../icon-button/index.js";
	import { Kbd } from "../kbd/index.js";
	import { createOverlayBack, framedOverlays, hideOutside, openModals, pushOpenModal, useOverlayPortal } from "../overlay/index.js";
	import { Skeleton } from "../skeleton/index.js";
	import { globalSearchMessages } from "./messages.js";

	let {
		ref = $bindable(null),
		class: className,
		value = $bindable(""),
		onValueChange,
		open = $bindable(false),
		onOpenChange,
		groups = [],
		recent = [],
		onSearch,
		searchDelay = "short",
		minLength = 2,
		loading = false,
		pending = false,
		error,
		onRetry,
		onRecentClear,
		onFollow,
		iconOnly = false,
		name,
		shortcut = ["mod", "K"],
		placeholder,
		closeOnBack = true,
		historyEntry,
		messages,
		"aria-label": ariaLabel,
		...rest
	}: GlobalSearchProps = $props();

	const uid = $props.id();
	const listId = `${uid}-list`;
	const hintId = `${uid}-hint`;
	const t = useMessages(globalSearchMessages, () => messages);
	const common = useMessages(commonMessages, () => undefined);
	const aurora = useAurora();
	const label = $derived(ariaLabel ?? t.globalSearch);

	let input = $state<HTMLInputElement | null>(null);
	let trigger = $state<HTMLElement | null>(null);
	let layer = $state<HTMLElement | null>(null);
	let scroller = $state<HTMLElement | null>(null);
	let box = $state<HTMLElement | null>(null);
	let focused = $state(false);

	/* ── What the app is asked, and when ── */
	const typed = $derived(value.trim());
	const short = $derived(typed.length < Math.max(1, minLength));
	/** The text the app was asked for last; `null` once the field was emptied. */
	let asked = $state<string | null>(null);
	/** Its promise has not settled. */
	let asking = $state(false);
	let failed = $state(false);
	let turn = 0;
	/** There is no answer yet for the text in the field. */
	const waiting = $derived(!!onSearch && !short && (asked !== typed || asking));
	const busy = $derived(waiting || loading);

	function setText(next: string) {
		const before = value;
		value = next; // a function binding may refuse: read it back
		if (value === before) {
			if (input) input.value = value;
			return;
		}
		activeKey = null;
		onValueChange?.(value);
	}
	function ask(text: string) {
		const mine = ++turn;
		asked = text;
		failed = false;
		asking = false;
		let answer: void | Promise<unknown>;
		try {
			answer = onSearch?.(text);
		} catch (why) {
			failed = true;
			throw why;
		}
		// Not every query is a Promise by class: a remote function's has a `then` of its own.
		if (typeof answer?.then !== "function") return;
		asking = true;
		Promise.resolve(answer).then(
			() => {
				if (mine === turn) asking = false;
			},
			(why) => {
				if (mine !== turn) return; // aborted for a newer one
				asking = false;
				failed = true;
				throw why; // the app's own reporting still hears of it
			},
		);
	}
	// Whoever wrote the text, a person or the app: an open search asks for it after the pause.
	$effect(() => {
		const text = typed;
		if (short) {
			turn++;
			asked = null;
			asking = failed = false;
			return;
		}
		if (!open || asked === text) return;
		const timer = setTimeout(() => ask(text), typeof searchDelay === "number" ? searchDelay : DELAYS[searchDelay]);
		return () => clearTimeout(timer);
	});
	const first = untrack(() => value);
	$effect(() => {
		if (input?.form) return onFormReset(input.form, () => value, () => setText(first));
	});

	/** An answer that takes its time says so; a quick one never flashes. */
	let slow = $state(false);
	$effect(() => {
		// Closed, nobody waits: a text not yet asked for is asked when it opens.
		if (!open || (!busy && !pending)) return;
		const wait = setTimeout(() => (slow = true), BUSY_DELAY_MS);
		return () => {
			clearTimeout(wait);
			slow = false;
		};
	});

	/* ── What stands under the field ── */
	const found = $derived(groups.filter((group) => group.items.length > 0));
	let last = $state<View>("none");
	const now = $derived.by((): View | "wait" => {
		if (short) return typed === "" && recent.length > 0 ? "recent" : "none";
		if ((error || failed) && !waiting) return "error";
		// Hits shown a moment ago stay; leftovers of an older search do not come back.
		if (busy) return slow && !(last === "hits" && found.length > 0) ? "loading" : "wait";
		if (found.length > 0) return "hits";
		if (pending) return slow ? "loading" : "wait";
		return "empty";
	});
	$effect(() => {
		if (now !== "wait") last = now;
	});
	/** Until there is an answer the one before it stays, so the list does not blink with every letter. */
	const view = $derived<View>(now !== "wait" ? now : last === "recent" || (last === "hits" && found.length === 0) ? "none" : last);
	const expanded = $derived(open && view !== "none");
	const listed = $derived(expanded && (view === "hits" || view === "recent"));

	/** One list for the keys, whatever the groups. */
	interface Row {
		key: string;
		id: string;
		hit: GlobalSearchHit;
	}
	const sections = $derived.by(() => {
		let at = 0;
		const row = (scope: string, hit: GlobalSearchHit, id = hit.id): Row => ({ key: `${scope}:${id}`, id: `${uid}-hit-${at++}`, hit });
		if (view === "recent") return [{ id: "recent", heading: t.globalSearchRecent, rows: recent.map((hit, i) => row("recent", hit, recent.findIndex((one) => one.href === hit.href) === i ? hit.href : `${i}:${hit.href}`)) }];
		if (view === "hits") return found.map((group) => ({ id: group.id, heading: group.heading, rows: group.items.map((hit) => row(group.id, hit)) }));
		return [];
	});
	const rows = $derived(sections.flatMap((section) => section.rows));

	/* ── The hit under the keys ── */
	let activeKey = $state<string | null>(null);
	/** Who chose it: the keys draw the ring, a pointer the tint alone. */
	let activeVia = $state<"key" | "pointer">("key");
	/** With hits the first one stands ready for Enter, unless a newer answer takes its time; a recent entry is only ever chosen. */
	const active = $derived.by(() => {
		const at = activeKey === null ? -1 : rows.findIndex((row) => row.key === activeKey);
		return at >= 0 ? at : view === "hits" && !slow ? 0 : -1;
	});
	const chosen = $derived(activeKey !== null && rows[active]?.key === activeKey);
	/** Enter follows it: a choice, or the first hit of an answer to these very words. */
	const ready = $derived(active >= 0 && (chosen || (now === "hits" && !pending)));

	function moveTo(index: number) {
		const row = rows[(index + rows.length) % rows.length];
		if (!row) return;
		activeVia = "key";
		activeKey = row.key;
		const el = document.getElementById(row.id);
		if (scroller && el) revealIn(scroller, el, "y", 40);
	}

	/* ── Open and closed ── */
	function setOpen(next: boolean) {
		if (open === next) return;
		open = next;
		if (open === next) onOpenChange?.(next);
	}
	function close() {
		activeKey = null;
		setOpen(false);
	}
	const layered = $derived(iconOnly && open);
	/** In a docs page's frame the layer is a picture: the page around it stays usable. */
	const framed = framedOverlays();
	/** The button in the bar opens the whole screen, a field only its list: what was open in one form is not carried into the other. */
	let form = untrack(() => iconOnly);
	$effect(() => {
		if (iconOnly === form) return;
		form = iconOnly;
		untrack(close);
	});

	const back = createOverlayBack({
		router: aurora.router,
		// Read once: Back is armed per surface, not per render.
		closeOnBack: untrack(() => closeOnBack),
		historyEntry: untrack(() => historyEntry),
		onDismiss: ({ reason }) => {
			setOpen(false);
			if (open) return false;
			if (reason === "back") {
				// The same end as Cancel.
				setText("");
				activeKey = null;
				void tick().then(() => trigger?.focus());
			}
			return true;
		},
	});
	$effect(() => {
		if (!layered || framed) return;
		untrack(() => back.start());
		return () => back.end();
	});
	$effect(() => () => back.destroy());

	/** In the press itself: a phone raises its keyboard only for a focus it can trace to a finger. */
	function openLayer() {
		flushSync(() => setOpen(true));
		input?.focus();
	}
	function cancel() {
		setText("");
		if (!back.dismiss("cancel")) close();
		flushSync();
		trigger?.focus();
	}

	/* ── A hit is a link ── */
	function follow(e: MouseEvent, hit: GlobalSearchHit) {
		onFollow?.(hit);
		const link = e.currentTarget as HTMLAnchorElement;
		if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		const leave = () => {
			setText("");
			close();
			if (!iconOnly) input?.blur();
		};
		// After the press: a router above still has to read the link.
		if (!layered || !historyEntry) return void setTimeout(leave);
		// The layer's own history entry goes first, then the link leads on from the page's.
		e.preventDefault();
		const copy = link.cloneNode() as HTMLAnchorElement;
		copy.removeAttribute("id");
		copy.hidden = true;
		back.dismiss("cancel");
		leave();
		back.afterBack(() => {
			(ref ?? document.body).append(copy);
			copy.click();
			copy.remove();
		});
	}

	function onInputKeydown(e: KeyboardEvent) {
		// 229: Safari ends a composition with an Enter of its own.
		if (e.isComposing || e.keyCode === 229 || e.defaultPrevented) return;
		if (e.key === "ArrowDown" || e.key === "ArrowUp") {
			if (e.altKey || e.ctrlKey || e.metaKey) return;
			e.preventDefault();
			if (!open) return setOpen(true);
			if (!listed) return;
			const down = e.key === "ArrowDown";
			moveTo(active < 0 ? (down ? 0 : -1) : active + (down ? 1 : -1));
		} else if (e.key === "Enter") {
			const row = listed ? rows[active] : undefined;
			// A form around the field may still take the key.
			if (!row || !ready) return;
			e.preventDefault();
			// The link's own click, so a router and a modifier do what they do on every link.
			document.getElementById(row.id)?.dispatchEvent(
				new MouseEvent("click", { bubbles: true, cancelable: true, view: window, metaKey: e.metaKey, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey }),
			);
		}
	}

	/** Escape, from the field or a button beside the list: the list, then the text, then the field itself. */
	function onRootKeydown(e: KeyboardEvent) {
		if (e.key !== "Escape" || e.isComposing || e.defaultPrevented) return;
		if (layered) {
			e.preventDefault();
			e.stopPropagation();
			return cancel();
		}
		if (expanded) {
			input?.focus();
			close();
		} else if (value) setText("");
		else return input?.blur();
		e.preventDefault();
		e.stopPropagation();
	}
	function onRootFocusOut(e: FocusEvent) {
		if (layered || (e.relatedTarget instanceof Node && ref?.contains(e.relatedTarget))) return;
		// The window lost focus, not the field: it comes back to an open list.
		if (ref?.contains(document.activeElement)) return;
		close();
	}

	/* ── The shortcut ── */
	const MODIFIERS = ["mod", "command", "control", "shift", "alt", "option"];
	function pressed(e: KeyboardEvent, keys: readonly string[]) {
		const apple = aurora.platform === "apple";
		const has = (...names: string[]) => names.some((name) => keys.includes(name));
		const letter = keys.find((key) => !MODIFIERS.includes(key))?.toLowerCase();
		return (
			letter !== undefined &&
			// A layout without that letter still has its key.
			(e.key.toLowerCase() === letter || (/^[a-z]$/.test(letter) && !/^[ -~]$/.test(e.key) && e.code === `Key${letter.toUpperCase()}`)) &&
			e.metaKey === (has("command") || (apple && has("mod"))) &&
			e.ctrlKey === (has("control") || (!apple && has("mod"))) &&
			e.altKey === has("alt", "option") &&
			(e.shiftKey === has("shift") || !/^[a-z0-9]$/.test(letter))
		);
	}
	function onWindowKeydown(e: KeyboardEvent) {
		if (!shortcut || e.defaultPrevented || e.isComposing || e.repeat || !pressed(e, shortcut)) return;
		// A dialog owns its keys, and an editor may have a use of its own for them.
		if (!layered && (openModals().length > 0 || document.querySelector('[aria-modal="true"]'))) return;
		if (e.target instanceof HTMLElement && e.target.isContentEditable) return;
		e.preventDefault();
		if (iconOnly && !open) return openLayer();
		input?.focus();
		input?.select();
		setOpen(true);
	}

	/* ── Said once per answer ── */
	const said = $derived.by(() => {
		if (!open || now === "wait" || busy || pending) return "";
		if (now === "hits") return t.globalSearchHits({ n: rows.length, count: new Intl.NumberFormat(aurora.locale).format(rows.length) });
		if (now === "empty") return t.globalSearchNone({ text: typed });
		if (now === "error") return typeof error === "string" ? error : t.globalSearchFailed;
		return "";
	});
	$effect(() => {
		// The same count for other words is a new answer.
		void groups;
		const text = said;
		if (!text) return;
		const wait = setTimeout(() => announce(text, { from: untrack(() => input) ?? undefined }), ANNOUNCE_DEBOUNCE_MS);
		return () => clearTimeout(wait);
	});

	/* ── Where the list goes: as wide as the field, at least 20rem, from the side that has the room ── */
	let side = $state<"start" | "end">("start");
	$effect(() => {
		if (!expanded || layered || !box) return;
		const field = box;
		const choose = () => {
			const at = field.getBoundingClientRect();
			const rtl = getComputedStyle(field).direction === "rtl";
			const least = 20 * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
			// The root's own box: a page that something widens, or a scrollbar beside it, does not count as room.
			const page = document.documentElement.getBoundingClientRect();
			side = (rtl ? at.right - page.left : page.right - at.left) >= least ? "start" : "end";
		};
		choose();
		// It may stay open while a tablet is turned, or while the bar around it finds its widths.
		const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(choose);
		watch?.observe(field);
		window.addEventListener("resize", choose);
		return () => {
			watch?.disconnect();
			window.removeEventListener("resize", choose);
		};
	});

	/** A press beside the field's own words must not take the cursor out of it. */
	function keepFocus(e: MouseEvent) {
		if (e.target !== input) e.preventDefault();
	}
	function onBoxDown(e: MouseEvent) {
		if (e.target === input || (e.target as Element).closest("button")) return;
		e.preventDefault();
		input?.focus();
	}

	/* ── The phone's layer: over the screen, down to the keyboard ── */
	const target = useOverlayPortal();
	const mount: Attachment<HTMLElement> = (node) => {
		const place = untrack(target);
		if (place && node.parentElement !== place) place.append(node);
		// Moved out of its tree, so it leaves the page by itself when the whole search goes.
		if (framed) return () => node.remove();
		const free = [pushOpenModal(node), hideOutside(node)];
		// Opened by the app, not by the button.
		if (!node.contains(document.activeElement)) node.querySelector("input")?.focus();
		const view = window.visualViewport;
		const fit = () => {
			if (!view) return;
			node.style.blockSize = `${view.height}px`;
			node.style.insetBlockStart = `${view.offsetTop}px`;
		};
		fit();
		view?.addEventListener("resize", fit);
		view?.addEventListener("scroll", fit);
		return () => {
			view?.removeEventListener("resize", fit);
			view?.removeEventListener("scroll", fit);
			for (const undo of free) undo();
			node.remove();
		};
	};
	/** Tab goes round inside: what lies under the layer is out of sight. */
	function onLayerKeydown(e: KeyboardEvent) {
		onRootKeydown(e);
		if (e.key !== "Tab" || !layer || framed) return;
		const stops = tabbables(layer);
		const edge = e.shiftKey ? stops[0] : stops.at(-1);
		if (document.activeElement !== edge && layer.contains(document.activeElement)) return;
		e.preventDefault();
		(e.shiftKey ? stops.at(-1) : stops[0])?.focus();
	}
</script>

<svelte:window
	onkeydown={onWindowKeydown}
	onpointerdown={(e) => {
		// A list the app opened has no focus to lose.
		if (expanded && !layered && e.target instanceof Node && !ref?.contains(e.target)) close();
	}}
/>

{#snippet field()}
	<!-- The box is the target of a press; the keyboard's is the input. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		bind:this={box}
		data-slot="global-search-field"
		data-filled={value ? "" : undefined}
		onmousedown={onBoxDown}
		class="flex h-control-md w-full min-w-0 cursor-text items-center gap-2 rounded-control bg-(--au-global-search-well,color-mix(in_oklab,var(--au-ink-1)_6%,transparent)) ps-3 pe-1 text-(--au-ink-1) transition-colors duration-(--dur-fast) hover:bg-(--au-global-search-well-hover,color-mix(in_oklab,var(--au-ink-1)_9%,transparent)) has-[input:focus-visible]:focus-ring forced-colors:border forced-colors:border-[CanvasText]"
	>
		<Search class="size-4 shrink-0 text-(--au-ink-2)" aria-hidden="true" />
		<input
			bind:this={input}
			type="search"
			role="combobox"
			aria-label={label}
			aria-describedby={shortcut ? hintId : undefined}
			aria-autocomplete="list"
			aria-haspopup="listbox"
			aria-expanded={listed}
			aria-controls={listed ? listId : undefined}
			aria-activedescendant={listed && ready ? rows[active]?.id : undefined}
			aria-busy={slow ? "true" : undefined}
			autocomplete="off"
			autocapitalize="off"
			autocorrect="off"
			spellcheck="false"
			enterkeyhint="go"
			{name}
			{value}
			placeholder={placeholder ?? label}
			data-slot="global-search-input"
			class="h-full min-w-[3ch] flex-1 truncate bg-transparent text-base focus-visible:[outline:none] placeholder:text-(--au-ink-2) pointer-fine:text-body [&::-webkit-search-cancel-button]:hidden"
			style:outline-style|important="none"
			oninput={(e) => {
				setText(e.currentTarget.value);
				setOpen(true);
			}}
			onkeydown={onInputKeydown}
			onclick={() => setOpen(true)}
			onfocus={() => {
				focused = true;
				setOpen(true);
			}}
			onblur={() => (focused = false)}
		/>
		{#if slow && view !== "loading"}
			<span data-slot="global-search-busy" class="mx-1 size-1.5 shrink-0 animate-pulse rounded-full bg-(--au-ink-2) motion-reduce:animate-none" aria-hidden="true"></span>
		{/if}
		{#if value}
			<button
				type="button"
				data-slot="global-search-clear"
				aria-label={t.globalSearchClear}
				class="hit-area grid size-control-sm shrink-0 cursor-pointer place-items-center rounded-control text-(--au-ink-2) hover:text-(--au-ink-1) focus-visible:focus-ring-inset"
				onmousedown={keepFocus}
				onclick={() => {
					setText("");
					input?.focus();
				}}
			>
				<X class="size-4" aria-hidden="true" />
			</button>
		{/if}
		{#if shortcut}
			<!-- It names the keys for the field's description too, so it is only ever out of sight. -->
			<span id={hintId} class={cn("shrink-0 pe-1", (value || focused || layered) && "sr-only", "pointer-coarse:sr-only")}>
				<span class="sr-only">{t.globalSearchShortcut} </span><!-- Named, so the cap keeps no room for the other keyboard: a shift here moves nothing. -->
				<Kbd keys={[...shortcut]} platform={aurora.platform} size="sm" />
			</span>
		{/if}
	</div>
{/snippet}

{#snippet results()}
	{#if view === "recent" && onRecentClear}
		<div class="flex items-center justify-between gap-2 ps-3 pe-1">
			<span aria-hidden="true" class="text-caps-label">{t.globalSearchRecent}</span>
			<Button
				variant="ghost"
				size="sm"
				data-slot="global-search-forget"
				class="font-normal text-(--au-ink-2)"
				onclick={() => {
					onRecentClear?.();
					input?.focus();
				}}>{t.globalSearchForget}</Button
			>
		</div>
	{/if}
	{#if view === "recent" || view === "hits"}
		<div
			id={listId}
			role="listbox"
			aria-label={label}
			data-slot="global-search-list"
			class="flex flex-col gap-2"
		>
			{#each sections as section, at (section.id)}
				<div role="group" aria-labelledby="{uid}-group-{at}" data-slot="global-search-group" class="flex flex-col">
					<div
						id="{uid}-group-{at}"
						role="presentation"
						data-slot="global-search-heading"
						class={cn("px-3 pt-2 pb-1 text-caps-label", view === "recent" && onRecentClear && "sr-only")}
					>
						{section.heading}
					</div>
					{#each section.rows as row (row.key)}
						{@const index = rows.indexOf(row)}
						{@const on = index === active}
						{@const Icon = row.hit.icon}
						<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included -->
						<!-- The keys reach it through the field (aria-activedescendant). -->
						<a
							id={row.id}
							role="option"
							aria-selected={on && ready}
							tabindex="-1"
							href={row.hit.href}
							data-slot="global-search-hit"
							data-active={on ? (chosen ? activeVia : "ready") : undefined}
							class="group flex min-h-option items-center gap-3 rounded-inner px-3 py-1.5 text-body text-(--au-ink-1) no-underline select-none data-[active=key]:focus-ring-inset data-active:bg-(--au-selected-tint) forced-colors:data-active:forced-color-adjust-none forced-colors:data-active:bg-[Highlight] forced-colors:data-active:text-[HighlightText]"
							onclickcapture={(e) => follow(e, row.hit)}
							onauxclick={(e) => e.button === 1 && onFollow?.(row.hit)}
							onmousemove={() => {
								activeVia = "pointer";
								activeKey = row.key;
							}}
						>
							{#if Icon}<span class="contents text-(--au-ink-2) group-data-active:text-(--au-selected-text) forced-colors:group-data-active:text-[HighlightText]" aria-hidden="true"><Icon class="size-4 shrink-0" /></span>{/if}
							<span class="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
								<span class="flex min-w-0 flex-1 basis-40 flex-col">
									<span class="line-clamp-2 font-medium wrap-anywhere hyphens-auto [hyphenate-limit-chars:10_4_4]">{row.hit.title}</span>
									{#if row.hit.description}
										<span class="truncate text-meta text-(--au-ink-2) forced-colors:group-data-active:text-[HighlightText]">{row.hit.description}</span>
									{/if}
								</span>
								{#if row.hit.figure}<span data-slot="global-search-figure" class="shrink-0 tabular-nums">{row.hit.figure}</span>{/if}
							</span>
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{/each}
				</div>
			{/each}
		</div>
	{:else if view === "loading"}
		<div data-slot="global-search-loading" class="flex flex-col gap-4 px-3 py-3" aria-hidden="true">
			{#each WAITING_ROWS as n (n)}
				<!-- The shape of a hit, so nothing moves in when they come. -->
				<div class="flex items-center gap-3">
					<span class="size-4 shrink-0 rounded-full bg-(--skeleton) forced-colors:border forced-colors:border-[GrayText]"></span>
					<Skeleton label={null} lines={2} class="flex-1" />
				</div>
			{/each}
		</div>
	{:else if view === "empty"}
		<p data-slot="global-search-none" class="m-0 px-3 py-3 text-body wrap-anywhere text-(--au-ink-2)">{t.globalSearchNone({ text: typed })}</p>
	{:else if view === "error"}
		<div data-slot="global-search-error" class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 ps-3 pe-1 py-1.5">
			<p class="m-0 min-w-0 flex-1 basis-40 text-body text-(--au-ink-1)">{typeof error === "string" ? error : t.globalSearchFailed}</p>
			{#if onRetry || failed}
				<Button
					variant="ghost"
					size="sm"
					onclick={() => {
						if (failed) ask(typed);
						else onRetry?.();
						input?.focus();
					}}>{common.retry}</Button
				>
			{/if}
		</div>
	{/if}
{/snippet}

<div
	{...rest}
	bind:this={ref}
	role={iconOnly ? undefined : "search"}
	aria-label={iconOnly ? undefined : label}
	data-slot="global-search"
	data-state={open ? "open" : "closed"}
	class={cn("relative min-w-0", iconOnly ? "shrink-0" : "w-full", className)}
	onkeydown={(e) => {
		rest.onkeydown?.(e);
		if (!layered) onRootKeydown(e);
	}}
	onfocusout={(e) => {
		rest.onfocusout?.(e);
		onRootFocusOut(e);
	}}
>
	{#if iconOnly}
		<IconButton bind:ref={trigger} icon={Search} aria-label={label} aria-haspopup="dialog" aria-expanded={open} onclick={openLayer} />
	{:else}
		{@render field()}
		{#if expanded}
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div
				bind:this={scroller}
				data-slot="global-search-panel"
				data-aurora-plane="overlay"
				data-side={side}
				tabindex="-1"
				onmousedown={keepFocus}
				class="absolute top-[calc(100%+0.375rem)] z-(--au-overlay-layer) max-h-[min(34rem,100dvh_-_var(--au-app-shell-inset-top,3.5rem)_-_1rem)] w-max max-w-[calc(100vw-2rem)] min-w-[max(100%,min(20rem,100vw-2rem))] overflow-y-auto overscroll-contain rounded-surface bg-popover p-1 shadow-elev-3 [contain:inline-size] data-[side=end]:end-0 data-[side=start]:start-0 forced-colors:border forced-colors:border-[CanvasText]"
			>
				{@render results()}
			</div>
		{/if}
	{/if}
</div>

{#if layered}
	<div
		bind:this={layer}
		{@attach mount}
		role="dialog"
		aria-modal="true"
		aria-label={label}
		tabindex="-1"
		data-slot="global-search-layer"
		data-framed={framed ? "" : undefined}
		class="fixed inset-x-0 top-0 z-(--au-overlay-layer) flex h-dvh max-h-full flex-col bg-(--au-surface) text-(--au-ink-1)"
		onkeydown={onLayerKeydown}
	>
		<div role="search" aria-label={label} data-slot="global-search-bar" class="flex shrink-0 items-center gap-1 ps-4 pe-1 pt-[calc(0.375rem+env(safe-area-inset-top,0px))] pb-1.5">
			{@render field()}
			<Button variant="ghost" data-slot="global-search-cancel" onclick={cancel}>{t.globalSearchCancel}</Button>
		</div>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			bind:this={scroller}
			data-slot="global-search-panel"
			onmousedown={keepFocus}
			class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))]"
		>
			{@render results()}
		</div>
	</div>
{/if}

<style>
	/* The layer order comes first: without it this file could fix it wrong. */
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* The page under the phone's search stands still. */
		:global(html:has([data-slot="global-search-layer"]:not([data-framed]))) {
			overflow: hidden;
		}
	}
</style>
