<script lang="ts">
	/**
	 * The Handbook's live proof of a runtime switch: one provider whose input
	 * is a function of `$state`. Pressing a language re-renders the components
	 * below in place; nothing remounts, so the typed text stays.
	 */
	import { provideAurora } from '@aurora/svelte/context';
	import { de } from '@aurora/svelte/locales/de';
	import { en } from '@aurora/svelte/locales/en';
	import { CloseButton } from '@aurora/svelte/close-button';
	import { Pagination } from '@aurora/svelte/pagination';
	import { CopyField } from '@aurora/svelte/copy-field';
	import { SegmentedControl } from '@aurora/svelte/segmented-control';
	import { Input } from '@aurora/svelte/input';
	import { Label } from '@aurora/svelte/label';

	let language = $state('en');
	let page = $state(2);

	const aurora = provideAurora(() => ({
		locale: language === 'de' ? 'de-DE' : 'en-GB',
		messages: language === 'de' ? de : en
	}));
</script>

<div class="flex flex-col items-start gap-5" data-testid="language-switch">
	<SegmentedControl
		aria-label="Language"
		options={[
			{ value: 'en', label: 'English' },
			{ value: 'de', label: 'Deutsch' }
		]}
		bind:value={language}
	/>
	<!-- The switched part says which language it speaks, so a screen
	     reader changes voice with it. -->
	<div class="flex flex-col items-start gap-5" lang={aurora.locale} dir={aurora.dir}>
		<!-- The app's own words switch with it; the typed text stays, because
		     the input is the same node in both languages. -->
		<div class="flex w-72 max-w-full flex-col gap-1.5">
			<Label for="language-switch-note">{language === 'de' ? 'Notiz' : 'Note'}</Label>
			<Input id="language-switch-note" data-testid="language-switch-note" />
		</div>
		<div class="flex flex-wrap items-center gap-4">
			<CloseButton />
			<CopyField label="IBAN" value="DE89 3704 0044 0532 0130 00" field="iban" />
		</div>
		<Pagination {page} pageSize={25} total={118} onPageChange={(p) => (page = p)} />
	</div>
</div>
