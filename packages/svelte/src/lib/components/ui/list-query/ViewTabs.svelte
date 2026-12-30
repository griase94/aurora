<script lang="ts" module>
	import type { ListMessages } from './messages.js';
	import type { OverlayMessages } from '../close-button/messages.js';
	import type { ViewDef } from '../../../engines/query/types.js';
	import type { CustomView, ViewScope } from './prefs.js';
	import type { ViewPlacement, ViewSharing } from './knobs.js';

	export interface ViewTabsProps {
		/** Overrides of this instance's words (the list and overlay families). */
		messages?: Partial<ListMessages & OverlayMessages>;
		/** The preset's built-in views. */
		views: readonly ViewDef[];
		/** Views people saved (this browser, or shared once a server store backs them). */
		custom?: readonly CustomView[];
		/** The active view id, or undefined for “All”. */
		active?: string;
		/** The active view's question was edited (facets or sort; a search never). */
		dirty?: boolean;
		/**
		 * “All” carries filters: the strip's “+” offers “As a new view”.
		 * There is no “changed” and no “Discard” on “All” (the ResultLine's
		 * “Reset” is the one reset).
		 */
		saveable?: boolean;
		/** A link per view id ("" for “All”): the tabs are real links. */
		hrefFor: (id: string) => string;
		/** A plain click on a tab (modifier clicks keep the link's own behaviour). */
		onSelect: (id: string | null) => void;
		/** Save the current question: under the active custom view's id, or as a new one. */
		onSave?: (view: CustomView) => void;
		/** Drop the edits and go back to the view's own question. */
		onDiscard?: () => void;
		/** Called with a custom view's id to delete it. */
		onDelete?: (id: string) => void;
		/** The params of the current question, stored with a saved view. */
		currentParams?: () => string;
		/** Where the views stand (tabs above the row, or a menu in it); defaults to {@link VIEW_PLACEMENT}. */
		placement?: ViewPlacement;
		/** Whether a saved view is the person's own or the Verein's; defaults to {@link VIEW_SHARING}. */
		sharing?: ViewSharing;
		/**
		 * The line under the active view: `brand` (default), as under every
		 * other tab, or `selection`, the colour of selected data.
		 * @default "brand"
		 */
		indicator?: 'brand' | 'selection';
		/**
		 * The home tab's name (`ListQueryDef.homeLabel`). Default: the `list` family's
		 * `viewHome` ("All" in English), unless the list opens narrowed (the
		 * Inbox's „Zu prüfen“), so the strip never
		 * says „Alle“ above a queue that is not all.
		 */
		homeLabel?: string;
		/**
		 * Whether the home tab is the question shown, when no view is. A named
		 * home („Zu prüfen“) holds a scope (Offen): under „Abgelehnt“ it would
		 * say what the list is not, so then no tab is selected. „Alle“
		 * stays the home of any question that is no view.
		 */
		homeActive?: boolean;
	}

</script>

<script lang="ts">
	/**
	 * ViewTabs: named views, the main shortcut for rare board users („Beitrag
	 * offen 2026“, „Zu prüfen“). view-tabs decides where they live:
	 *
	 * - `B` tabs above the query row (default): „Alle · Zu prüfen · … ·
	 *   + Ansicht“, a scrolling strip with an edge fade on a phone. The active
	 *   rule has the brand colour of every tab; `indicator="selection"` draws it in the selection hue.
	 * - `A` a menu „Ansichten ▾“ (FilterBar's shape).
	 * - `C` the views as the first chip row.
	 *
	 * Every view is a real link (`?ansicht=<id>`): middle-click opens it in a
	 * tab, and a plain click goes through `onSelect`, one history entry. Once
	 * the question of the active view is edited, the strip says „„Zu prüfen“
	 * geändert“ and offers [Speichern] (own views) [Als neue Ansicht]
	 * [Verwerfen]; unsaved edits never leak into the stored view. Below 48rem
	 * of its own width those fold into one „geändert ▾“ button, so the group
	 * never squeezes the tabs or wraps onto a line of its own. „Alle“ is never
	 * „geändert“: with filters its „+“ simply reads „Als neue Ansicht“.
	 *
	 * The hairline runs under the whole bar, actions included, at one length
	 * in every state.
	 *
	 * The view id `all` is reserved for the „Alle“ tab (`isViewId`).
	 */
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Users from '@lucide/svelte/icons/users';
	import * as Popover from '../popover/index.js';
	import { Button } from '../button/index.js';
	import { FieldGroup } from '../field-group/index.js';
	import { Input } from '../input/index.js';
	import Tabs from '../tabs/Tabs.svelte';
	import { ownTabLinks } from '../tabs/tab-items.js';
	import FilterChips from '../FilterChips.svelte';
	import { PILL_CAP, PILL_HULL, PILL_OFF } from '../pill-class.js';
	import { cn } from '../../../utils.js';
	import { ALL_VIEW_ID } from '../../../engines/query/codec.js';
	import { VIEW_PLACEMENT, VIEW_SHARING } from './knobs.js';
	import { viewIdFor } from './prefs.js';
	import { useMessages } from '../_shared/aurora-context.js';
	import { overlayMessages } from '../close-button/messages.js';
	import { listMessages } from './messages.js';
	import { handOffFocus, ignoreHeldEnter } from '../_shared/hand-off-focus.js';
	import { useNarrowBy } from '../_shared/narrow-by.js';
	import { tick, untrack } from 'svelte';

	let {
		views,
		custom = [],
		active,
		dirty = false,
		saveable = false,
		hrefFor,
		onSelect,
		onSave,
		onDiscard,
		onDelete,
		currentParams = () => '',
		placement = VIEW_PLACEMENT,
		sharing = VIEW_SHARING,
		indicator = 'brand',
		homeLabel: homeLabelProp,
		homeActive = true,
		messages: ownMessages,
	}: ViewTabsProps = $props();
	const t = useMessages(listMessages, () => ownMessages);
	const overlay = useMessages(overlayMessages, () => ownMessages);
	/**
	 * The phone form, as the list head or the query row around it asks for it (`narrowBy`),
	 * else by the window: the views ask their own box, not the row's container.
	 */
	const narrowBy = useNarrowBy(() => undefined, 'window');
	const askWindow = $derived(narrowBy() !== 'self');
	const askSelf = $derived(narrowBy() !== 'window');
	const homeLabel = $derived(homeLabelProp ?? t.viewHome);

	const ALL = ALL_VIEW_ID;
	const all = $derived([
		{ id: ALL, label: homeLabel, scope: undefined as ViewScope | undefined },
		...views.map((v) => ({ id: v.id, label: v.label, scope: undefined as ViewScope | undefined })),
		...custom.map((v) => ({ id: v.id, label: v.label, scope: v.scope as ViewScope | undefined }))
	]);
	/** No tab: the question is neither a view nor the named home. */
	const NO_TAB = '\u0000none';
	const activeId = $derived(active ?? (homeActive ? ALL : NO_TAB));
	const activeLabel = $derived(
		all.find((v) => v.id === activeId)?.label ?? (activeId === NO_TAB ? t.viewNone : homeLabel)
	);
	const activeCustom = $derived(custom.find((v) => v.id === activeId));

	function onClickCapture(e: MouseEvent) {
		const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-tab-id]');
		if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		const id = a.dataset.tabId!;
		onSelect(id === ALL ? null : id);
	}

	/**
	 * Save, discard and delete go with what they act on: focus goes to the
	 * active tab, or to what stands for it in the forms without tabs.
	 */
	let rootEl = $state<HTMLElement | null>(null);
	let changedEl = $state<HTMLButtonElement | null>(null);
	let addEl = $state<HTMLButtonElement | null>(null);
	const activeTab = () =>
		rootEl?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"], [data-testid="list-query-view-menu"], [aria-checked="true"]');
	const toActiveTab = handOffFocus(activeTab);
	/** A popover that only closes gives focus back to its own button. */
	const fromMenu = handOffFocus(() => (changedEl?.isConnected ? false : activeTab()));
	/**
	 * A saved form too, unless the save took the button with it. The button is
	 * read as the form opens: at rest another „+“ stands in for it at once.
	 */
	const fromForm = (form: HTMLElement) => {
		const opener = untrack(() => (menuPane === 'save' ? changedEl : addEl));
		return handOffFocus(() => (opener?.isConnected ? false : activeTab()))(form);
	};

	// ── save ───────────────────────────────────────────────────────────────
	let saveOpen = $state(false);
	/** The narrow „geändert ▾“ popover: its actions, or the save form in place. */
	let menuOpen = $state(false);
	let menuPane = $state<'actions' | 'save'>('actions');
	$effect(() => {
		if (!menuOpen) menuPane = 'actions';
	});
	/** Menu A's popover closes once a view is picked. */
	let pickerOpen = $state(false);
	let name = $state('');
	let scope = $state<ViewScope>('personal');
	let nameError = $state<string | undefined>(undefined);
	const uid = $props.id();
	$effect(() => {
		if (saveOpen || menuPane === 'save') {
			name = '';
			nameError = undefined;
			scope = sharing === 'b' ? 'shared' : 'personal';
		}
	});

	function saveNew() {
		const label = name.trim();
		if (!label) {
			nameError = t.viewNameMissing;
			return;
		}
		const taken = all.map((v) => v.id);
		onSave?.({ id: viewIdFor(label, taken), label, params: currentParams(), scope });
		saveOpen = false;
		menuOpen = false;
	}

	/** Deleting a saved view asks once, in place: the second press deletes. */
	let confirmDelete = $state(false);
	$effect(() => {
		void activeId;
		confirmDelete = false;
	});
	function deleteActive() {
		if (!activeCustom || !onDelete) return;
		if (!confirmDelete) {
			confirmDelete = true;
			return;
		}
		confirmDelete = false;
		onDelete(activeCustom.id);
	}

	function saveOver() {
		if (!activeCustom) return;
		onSave?.({ ...activeCustom, params: currentParams() });
	}

	/** What changed in the strip, for a screen reader (the words change in place). */
	const statusText = $derived(
		confirmDelete && activeCustom
			? t.viewDeleteSaid(activeCustom.label)
			: dirty
				? `${t.viewChanged[0]}${activeLabel}${t.viewChanged[1]}`
				: ''
	);

	/** Views are links, so they stay on the deprecated `tabs`: `items` has no links. */
	const tabs = $derived(
		ownTabLinks(
			all.map((v) => ({
				id: v.id,
				label: v.scope === 'shared' && sharing === 'c' ? t.viewShared(v.label) : v.label,
				href: hrefFor(v.id === ALL ? '' : v.id),
				'data-testid': `list-query-view-${v.id}`
			}))
		)
	);
</script>

{#snippet saveForm()}
	<form
		{@attach fromForm}
		class="flex flex-col gap-3"
		onsubmit={(e) => {
			e.preventDefault();
			saveNew();
		}}
	>
		<p class="text-body font-semibold text-ink-900" id="{uid}-save-title">{t.viewSaveTitle}</p>
		<FieldGroup label={t.viewName} for="{uid}-name" error={nameError}>
			{#snippet children({ describedBy, invalid })}
				<Input
					id="{uid}-name"
					bind:value={name}
					maxlength={60}
					placeholder={t.viewNamePlaceholder}
					aria-invalid={invalid}
					aria-describedby={describedBy}
					data-testid="list-query-view-name"
				/>
			{/snippet}
		</FieldGroup>
		{#if sharing === 'c'}
			<fieldset class="flex flex-col gap-1">
				<legend class="mb-1 text-body font-medium text-ink-700">{t.viewWhoSees}</legend>
				<label class="flex min-h-11 items-center gap-2 text-body text-ink-900 pointer-fine:min-h-10">
					<input type="radio" name="{uid}-scope" value="personal" bind:group={scope} class="size-4 accent-primary" />
					{t.viewOnlyMe}
				</label>
				<label class="flex min-h-11 items-center gap-2 text-body text-ink-900 pointer-fine:min-h-10">
					<input type="radio" name="{uid}-scope" value="shared" bind:group={scope} class="size-4 accent-primary" />
					{t.viewAdmins}
				</label>
			</fieldset>
		{:else}
			<p class="flex items-start gap-2 text-meta text-ink-500">
				{#if sharing === 'b'}
					<Users class="mt-px size-3.5 shrink-0" aria-hidden="true" strokeWidth={2} />
					{t.viewSharedNote}
				{:else}
					{t.viewLocalNote}
				{/if}
			</p>
		{/if}
		<div class="flex justify-end gap-2">
			<Button
				variant="ghost"
				size="sm"
				type="button"
				onclick={() => {
					saveOpen = false;
					menuOpen = false;
				}}>{overlay.cancel}</Button
			>
			<Button size="sm" type="submit" data-testid="list-query-view-save">{t.viewSave}</Button>
		</div>
	</form>
{/snippet}

{#snippet addView(compact: boolean)}
	{#if onSave}
		<Popover.Root bind:open={saveOpen}>
			<Popover.Trigger>
				{#snippet child({ props })}
					<button
						{...props}
						bind:this={addEl}
						type="button"
						class={cn(
							'hit-area inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-control px-2 text-body font-medium text-ink-700 hover:bg-muted hover:text-ink-900 focus-visible:focus-ring pointer-fine:min-h-10 pointer-fine:min-w-10',
							compact && 'px-1.5'
							// The BOX ends on the content edge, as the sort pill's
							// does. A `-me-2` that put the label there pushed the row
							// 8px past its own box (listenkopf-b „row 1 fits“).
						)}
						data-testid="list-query-view-add"
						aria-label={dirty ? undefined : t.viewAddName(saveable)}
					>
						<Plus class="size-4" aria-hidden="true" strokeWidth={2} />
						<!-- At rest a phone shows the „+“ alone at the strip's end
						     (named for what it saves); a changed view spells its
						     offer out at every width. -->
						<span class={cn(!dirty && [askSelf && '@max-[34rem]/vt:sr-only', askWindow && 'max-md:sr-only'])}>{t.viewAdd(dirty || saveable)}</span>
					</button>
				{/snippet}
			</Popover.Trigger>
			<Popover.Content presentation="anchored" role="dialog" aria-labelledby="{uid}-save-title" class="w-[min(22rem,calc(100vw-2rem))] max-w-none">
				{@render saveForm()}
			</Popover.Content>
		</Popover.Root>
	{/if}
{/snippet}

{#snippet deleteView()}
	{#if activeCustom && onDelete}
		<!-- Below 48rem of its own width „Löschen“ is a bin glyph (its name
		     says what it deletes), so the strip keeps the room to show the
		     active view whole (a long name was cut at 390). The confirm
		     step spells itself out at every width. -->
		<Button
			variant="ghost"
			size="sm"
			class={cn(!confirmDelete && '@max-3xl/vt:size-11 @max-3xl/vt:px-0 pointer-fine:@max-3xl/vt:size-10')}
			onclick={deleteActive}
			onblur={() => (confirmDelete = false)}
			aria-label={confirmDelete ? undefined : t.viewDeleteName(activeCustom.label)}
			data-testid="list-query-view-delete"
			{@attach toActiveTab}
		>
			{#if confirmDelete}
				<span class="@3xl/vt:hidden">{t.viewDeleteShort}</span><span class="hidden @3xl/vt:inline">{t.viewDeleteLong(activeCustom.label)}</span>
			{:else}
				<Trash2 class="size-4 @3xl/vt:hidden" aria-hidden="true" strokeWidth={2} /><span class="hidden @3xl/vt:inline">{t.viewDelete}</span>
			{/if}
		</Button>
	{/if}
{/snippet}

{#snippet dirtyBar()}
	{#if dirty}
		<!-- Wide: the statement and its three offers in the bar. The last
		     ghost button's label ends on the content edge, as „+ Ansicht“ does
		     at rest, so the bar's right edge does not move between states. -->
		<div
			{@attach toActiveTab}
			class="hidden min-h-11 shrink-0 items-center gap-x-1 pointer-fine:min-h-10 @3xl/vt:flex"
			data-testid="list-query-view-dirty"
		>
			<span class="pe-1 text-body text-ink-500"
				>{t.viewChanged[0]}<span class="font-medium text-ink-700">{activeLabel}</span>{t.viewChanged[1]}</span
			>
			{#if activeCustom && onSave}
				<Button variant="ghost" size="sm" onclick={saveOver} data-testid="list-query-view-update">{t.viewSave}</Button>
			{/if}
			{@render addView(true)}
			{#if onDiscard}
				<Button variant="ghost" size="sm" onclick={onDiscard} data-testid="list-query-view-discard"
					>{t.viewDiscard}</Button
				>
			{/if}
		</div>
		<!-- Narrow: one „geändert ▾“ that holds the same offers. -->
		<div class="flex shrink-0 items-center @3xl/vt:hidden" {@attach toActiveTab}>
			<Popover.Root bind:open={menuOpen}>
				<Popover.Trigger>
					{#snippet child({ props })}
						<button
							{...props}
							bind:this={changedEl}
							type="button"
							class="hit-area inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2 text-body font-medium text-ink-700 hover:bg-muted hover:text-ink-900 focus-visible:focus-ring pointer-fine:min-h-10"
							aria-label={t.viewChangedMenu(activeLabel)}
							data-testid="list-query-view-dirty-menu"
						>
							<span class="size-1.5 rounded-full bg-selection forced-colors:bg-[CanvasText]" aria-hidden="true"></span>
							{t.viewChangedShort}
							<ChevronDown class="size-3.5" aria-hidden="true" strokeWidth={2} />
						</button>
					{/snippet}
				</Popover.Trigger>
				<Popover.Content
					presentation="anchored"
					role="dialog"
					aria-label={t.viewChangedDialog(activeLabel)}
					align="end"
					class={cn('max-w-none', menuPane === 'save' ? 'w-[min(22rem,calc(100vw-2rem))]' : 'w-60 p-[calc(0.25rem+1px)]')}
				>
					{#if menuPane === 'save'}
						{@render saveForm()}
					{:else}
						<div class="flex flex-col" {@attach fromMenu}>
							{#if activeCustom && onSave}
								<button
									type="button"
									class="flex min-h-11 items-center rounded-inner px-3 text-start text-body text-ink-900 hover:bg-muted focus-visible:focus-ring-inset pointer-fine:min-h-10"
									onclick={() => {
										saveOver();
										menuOpen = false;
									}}
									data-testid="list-query-view-update-menu">{t.viewSaveChanges}</button
								>
							{/if}
							{#if onSave}
								<button
									type="button"
									class="flex min-h-11 items-center rounded-inner px-3 text-start text-body text-ink-900 hover:bg-muted focus-visible:focus-ring-inset pointer-fine:min-h-10"
									onclick={async () => {
										menuPane = 'save';
										await tick();
										document.getElementById(`${uid}-name`)?.focus(); ignoreHeldEnter();
									}}
									data-testid="list-query-view-add-menu">{t.viewSaveAsNewMenu}</button
								>
							{/if}
							{#if onDiscard}
								<button
									type="button"
									class="flex min-h-11 items-center rounded-inner px-3 text-start text-body text-ink-900 hover:bg-muted focus-visible:focus-ring-inset pointer-fine:min-h-10"
									onclick={() => {
										menuOpen = false;
										onDiscard?.();
									}}
									data-testid="list-query-view-discard-menu">{t.viewDiscardChanges}</button
								>
							{/if}
						</div>
					{/if}
				</Popover.Content>
			</Popover.Root>
		</div>
	{/if}
{/snippet}

{#if placement === 'B'}
	<!-- One bar, one rule: the hairline is the bar's, so it runs under the
	     tabs and the actions alike and has the same length in every state. -->
	<div class="@container/vt min-w-0" data-slot="view-tabs" data-placement="B" bind:this={rootEl}>
		<div
			class={['flex min-w-0 items-end gap-x-3 border-b border-border/60', askSelf && '@max-[34rem]/vt:gap-x-1', askWindow && 'max-md:gap-x-1']}
			onclickcapture={onClickCapture}
		>
			<!-- 40px under a mouse and 44px under a finger, in every density: the
			     height of the actions beside the tabs. -->
			<!-- The strip's own box is the container its labels measure against
			     (`@container`), so a long view name truncates only where the
			     strip, not the bar, runs out of room. -->
			<Tabs tabs={tabs} value={activeId} aria-label={t.viewsLabel} {indicator} line={false} class="@container min-w-0 flex-1 [--au-control-h-md:2.5rem] pointer-coarse:[--au-control-h-md:2.75rem]" />
			{#if dirty}
				{@render dirtyBar()}
			{:else}
				<!-- On the tabs' own track (items-end, no lift of its own): the
				     action labels share the tab labels' line, as the „geändert“
				     bar does (a 2px `pb-0.5` lifted them off it). -->
				<div class="flex shrink-0 items-center gap-1">{@render addView(false)}{@render deleteView()}</div>
			{/if}
		</div>
	</div>
{:else if placement === 'A'}
	<div class="@container/vt flex min-w-0 flex-wrap items-center gap-x-2" data-slot="view-tabs" data-placement="A" bind:this={rootEl}>
		<Popover.Root bind:open={pickerOpen}>
			<Popover.Trigger>
				{#snippet child({ props })}
					<button {...props} type="button" class={PILL_HULL} data-testid="list-query-view-menu">
						<span class={cn(PILL_CAP, PILL_OFF, 'pe-2.5')}>
							<span class="font-normal text-ink-500">{t.viewPrefix}</span>
							<span class="max-w-[24ch] truncate">{activeLabel}</span>
							<ChevronDown class="size-3.5" aria-hidden="true" strokeWidth={2} />
						</span>
					</button>
				{/snippet}
			</Popover.Trigger>
			<Popover.Content presentation="anchored" class="w-64 p-[calc(0.25rem+1px)]" aria-label={t.viewsLabel}>
				<ul class="flex flex-col">
					<!-- eslint-disable svelte/no-navigation-without-resolve -- a view's href is the page's own query URL (hrefFor) -->
					{#each all as v (v.id)}
						<li>
							<a
								href={hrefFor(v.id === ALL ? '' : v.id)}
								data-tab-id={v.id}
								aria-current={v.id === activeId ? 'true' : undefined}
								class="flex min-h-11 items-center gap-2 rounded-inner px-2 text-body text-ink-900 hover:bg-muted focus-visible:focus-ring-inset pointer-fine:min-h-10"
								data-testid="list-query-view-{v.id}"
								onclick={(e) => {
									onClickCapture(e);
									if (e.defaultPrevented) pickerOpen = false;
								}}
							>
								<Check class={cn('size-4 shrink-0 text-selection', v.id !== activeId && 'invisible')} aria-hidden="true" strokeWidth={2.25} />
								<span class="min-w-0 flex-1 truncate">{v.label}</span>
								{#if v.scope === 'shared' && sharing !== 'a'}
									<Users class="size-3.5 shrink-0 text-ink-500" aria-label={t.viewForEveryone} strokeWidth={2} />
								{/if}
							</a>
						</li>
					{/each}
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</ul>
			</Popover.Content>
		</Popover.Root>
		{#if dirty}{@render dirtyBar()}{:else}{@render addView(false)}{@render deleteView()}{/if}
	</div>
{:else}
	<!-- „+ Ansicht“ ends the chip line it belongs to, as it ends B's tab
	     bar: on a line of its own it cost C a whole band that B and A do not
	     pay, so a side-by-side comparison was not fair. A phone's chips
	     scroll in the room left of it; in the wide form they take what they need,
	     and when they wrap it stays on their FIRST line (hull to hull, 44
	     and 40px alike), never centred between two. -->
	<div class={[
			'@container/vt flex min-w-0 items-start gap-x-2 [&>:first-child]:min-w-0 [&>:first-child]:flex-[1_1_0%]',
			askWindow ? 'md:[&>:first-child]:flex-[0_1_auto]' : '@min-[34rem]/vt:[&>:first-child]:flex-[0_1_auto]',
			askWindow && askSelf && '@max-[34rem]/vt:[&>:first-child]:flex-[1_1_0%]'
		]} data-slot="view-tabs" data-placement="C" bind:this={rootEl}>
		<FilterChips
			options={all.map((v) => ({ value: v.id === ALL ? '' : v.id, label: v.label }))}
			active={active ?? ''}
			onSelect={(v) => onSelect(v || null)}
			ariaLabel={t.viewsLabel}
			testIdPrefix="list-query-view"
			allowFive
		/>
		{#if dirty}{@render dirtyBar()}{:else if onSave}<div class="shrink-0">{@render addView(false)}</div>{/if}
	</div>
{/if}

<p class="sr-only" role="status" data-testid="list-query-view-status">{statusText}</p>
