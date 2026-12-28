import { render, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import EntryList from "../../src/lib/EntryList.svelte";

it("says that nothing matches the search", async () => {
  render(EntryList, { props: { entries: [{ id: "1", title: "Rake" }] } });
  await userEvent.type(screen.getByRole("searchbox"), "spade");
  expect(screen.getByRole("status")).toHaveTextContent("No matching entries");
});
