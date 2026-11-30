<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, userEvent, waitFor } from "storybook/test";
	import LanguageSwitch from "./LanguageSwitch.svelte";

	const { Story } = defineMeta({
		title: "Start/Context and languages",
		// The play reads English words and the story brings its own switch:
		// pin the toolbar to English so it cannot disagree with the radio.
		globals: { locale: "en" },
	});
</script>

<!--
  The proof of a runtime switch: type into a field, switch the provider to
  German, and the components below say their German words while the same
  input node keeps the typed text (nothing remounted).
  Run by apps/docs/tests/kit/keyboard-plays.spec.ts.
-->
<Story
	name="Runtime switch"
	exportName="RuntimeSwitch"
	tags={["!dev"]}
	play={async ({ canvas }) => {
		const note = canvas.getByTestId("language-switch-note") as HTMLInputElement;
		await userEvent.click(note);
		await userEvent.keyboard("Hello");
		const close = canvas.getByRole("button", { name: "Close" });
		const nav = canvas.getByRole("navigation", { name: "Pagination" });
		await userEvent.click(canvas.getByRole("radio", { name: "Deutsch" }));
		await waitFor(() => expect(canvas.getByRole("button", { name: "Schließen" })).toBe(close));
		await expect(canvas.getByRole("navigation", { name: "Seitennavigation" })).toBe(nav);
		await expect(canvas.getByTestId("language-switch-note")).toBe(note);
		await expect(note.value).toBe("Hello");
		await expect(canvas.getByLabelText("Notiz")).toBe(note);
		// Back to English: the same nodes again.
		await userEvent.click(canvas.getByRole("radio", { name: "English" }));
		await waitFor(() => expect(canvas.getByRole("button", { name: "Close" })).toBe(close));
		await expect(note.value).toBe("Hello");
	}}
>
	{#snippet template()}
		<LanguageSwitch />
	{/snippet}
</Story>
