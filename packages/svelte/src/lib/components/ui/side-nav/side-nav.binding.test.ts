import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { tick } from "svelte";
import Host from "./side-nav.test.svelte";
import { ITEMS } from "./side-nav.test.fixtures.js";

const at = (path: string) => new URL(path, "https://app.example.test");

afterEach(() => cleanup());

describe("SideNav in the DOM", () => {
  it("binds openGroups and reports each change", async () => {
    const { container, getByTestId } = render(Host, {
      props: { items: ITEMS, url: at("/") },
    });
    const people = container.querySelector<HTMLButtonElement>('[aria-controls$="-children-people"]')!;
    expect(people.getAttribute("aria-expanded")).toBe("false");
    await fireEvent.click(people);
    await tick();
    expect(people.getAttribute("aria-expanded")).toBe("true");
    expect(getByTestId("bound").textContent).toBe("people");
    const jobs = container.querySelector<HTMLButtonElement>('[aria-label="Show Jobs pages"]')!;
    await fireEvent.click(jobs);
    await tick();
    expect(getByTestId("bound").textContent).toBe("people,jobs");
    await fireEvent.click(people);
    await tick();
    expect(getByTestId("bound").textContent).toBe("jobs");
    expect(people.getAttribute("aria-expanded")).toBe("false");
  });

  it("lets the user close the group that holds the current item", async () => {
    const { container } = render(Host, { props: { items: ITEMS, url: at("/jobs/open") } });
    const jobs = container.querySelector<HTMLButtonElement>('[aria-label="Show Jobs pages"]')!;
    expect(jobs.getAttribute("aria-expanded")).toBe("true");
    await fireEvent.click(jobs);
    await tick();
    expect(jobs.getAttribute("aria-expanded")).toBe("false");
  });
});
