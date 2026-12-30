# An email address in a facts table breaks after its "@"

- In `FactsTable`, a value with `variant: "email"` that needs two lines breaks after the "@", and its domain goes to the next line whole. It used to break before the last dot that fitted, which could leave ".org" alone on a line. Only a domain wider than the line still breaks, before a dot.
- An address reads from left to right in a right-to-left page too.
- The app's code needs no change. A unit test can: the address stands in two elements now, and Testing Library's `getByText` compares the text of one element at a time, so `getByText("ada@example.org")` finds nothing any more, and a regular expression finds only the part it matches. The text of the whole value is unchanged, and so is a row with `block: true`. A snapshot of the markup changes. Playwright's `getByText` reads across elements and still finds the address.
- Find: `grep -rnE '(get|query|find)(All)?ByText\([^)]*@' src tests`, and `grep -rnE 'variant: .email.' src` for the rows whose tests may hand over the address in a variable.
- Do: give the row a `testId` and compare the value, `expect(screen.getByTestId("email").textContent?.trim()).toBe("ada@example.org")`. Without one, `screen.getByText((_, el) => el?.getAttribute("data-variant") === "email" && el.textContent?.trim() === "ada@example.org")` finds the same element.
- Check: a test that expects an address to be absent (`queryByText(address)` is `null`) passes now whether it is there or not. Change it the same way.

```json aurora-entry
{
  "changes": [
    {
      "components": ["facts-table"],
      "look": "changed",
      "was": "An address that needed two lines could break inside its domain and leave its ending alone on a line.",
      "now": "It breaks after the \"@\", and the domain stays whole where it fits on a line.",
      "keep": {
        "none": "defect",
        "why": "The break stood inside the domain although the domain fits on a line of its own."
      }
    }
  ]
}
```
