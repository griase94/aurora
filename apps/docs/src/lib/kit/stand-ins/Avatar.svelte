<!--
	A person's initials in a deterministic identity hue: a docs-local stand-in
	for the avatar an application draws beside a name. Always aria-hidden: the
	name beside it is what a screen reader announces. Light is a 100 fill with
	900 initials; Dark the same hue as a deep translucent fill with 100
	initials, so a person keeps their colour in both themes. The map is
	written out because Tailwind only emits classes it can read.
-->
<script lang="ts">
	let {
		first,
		last,
		size = 'sm'
	}: {
		first: string;
		last: string;
		size?: 'sm' | 'md' | 'lg';
	} = $props();

	// Identity hues, not status: the raw palette is sanctioned for this set.
	const HUES = [
		'bg-rose-100 text-rose-900 dark:bg-rose-900/45 dark:text-rose-100',
		'bg-pink-100 text-pink-900 dark:bg-pink-900/45 dark:text-pink-100',
		'bg-fuchsia-100 text-fuchsia-900 dark:bg-fuchsia-900/45 dark:text-fuchsia-100',
		'bg-purple-100 text-purple-900 dark:bg-purple-900/45 dark:text-purple-100',
		'bg-violet-100 text-violet-900 dark:bg-violet-900/45 dark:text-violet-100',
		'bg-indigo-100 text-indigo-900 dark:bg-indigo-900/45 dark:text-indigo-100',
		'bg-sky-100 text-sky-900 dark:bg-sky-900/45 dark:text-sky-100',
		'bg-teal-100 text-teal-900 dark:bg-teal-900/45 dark:text-teal-100',
		'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/45 dark:text-emerald-100',
		'bg-amber-100 text-amber-900 dark:bg-amber-900/45 dark:text-amber-100'
	] as const;

	function hash(s: string): number {
		let h = 0;
		for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
		return Math.abs(h);
	}

	const hue = $derived(HUES[hash(first + last) % HUES.length] ?? HUES[0]);
	const initials = $derived((first.charAt(0) + last.charAt(0)).toUpperCase());

	const sizeClass = {
		sm: 'size-10 rounded-full text-sm font-semibold',
		md: 'size-11 rounded-full text-sm font-semibold',
		lg: 'size-12 rounded-surface text-lead font-bold'
	} as const;
</script>

<div class="flex shrink-0 items-center justify-center {sizeClass[size]} {hue}" aria-hidden="true">
	{initials}
</div>
