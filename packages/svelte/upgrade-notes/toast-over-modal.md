# A toast keeps clear of the buttons of a dialog and of a pinned bar, and is heard over a dialog

- On a phone a toast covered the button row of an open dialog or sheet until it left. The stack
  now stands on the docked surface, or above its footer where the surface leaves no room; on a
  wide window it stands beside a sheet at the same side. When the surface closes it drops back.
- The same for a page's own act: the stack stands above a StickyActionBar and a sticky FormFooter
  (also a footer of your own with `use:stickyFooter`) while that stands at the window's foot.
- Over an open modal a toast is spoken from inside the modal: VoiceOver ignores the toast list
  there.
- The label of a toast's action wraps inside the toast, and a short text without an icon shares
  its line with the action at 320 px too.
- The gaps between open toasts follow a new width of the window (a phone that is turned), and the
  Toaster takes no gap in a flex row or a grid it stands in.
- `toast.dismiss()` with three or more toasts on show threw an error inside svelte-sonner. They
  now leave one after another, before the next frame.
- Do: drop a `--au-toast-inset` that was set to clear a dialog's footer, a StickyActionBar or a
  FormFooter. An inset you set still wins, for a bar of another kind.
- In a test: while a dialog is open the words of a toast are in the page twice, in the toast and
  in the text spoken from the dialog. Look for them inside `[data-sonner-toast]`.
- Check: raise a toast while a dialog stays open, on a phone.

```json aurora-entry
{
  "changes": [
    {
      "components": ["toast"],
      "look": "changed",
      "was": "A toast raised while a dialog or a sheet was open lay over its buttons.",
      "now": "It stands on the docked surface, beside a side sheet, or above the footer.",
      "keep": {
        "none": "defect",
        "why": "The dialog's act lay under the toast until the toast left."
      },
      "story": "components-feedback-toast--over-modal",
      "design": ["overlays", "status"]
    },
    {
      "components": ["toast"],
      "look": "changed",
      "was": "On a phone a toast lay over the buttons of a StickyActionBar or a sticky FormFooter.",
      "now": "It stands 1rem above the bar.",
      "keep": {
        "none": "defect",
        "why": "The page's act lay under the toast until the toast left."
      },
      "story": "components-feedback-toast--pinned-bar",
      "design": ["overlays", "status"]
    },
    {
      "components": ["toast"],
      "look": "changed",
      "was": "The label of a toast's action ran out of the toast when it was longer than one line.",
      "now": "It wraps inside the toast.",
      "keep": {
        "none": "defect",
        "why": "The end of the label was cut."
      },
      "design": ["status"]
    },
    {
      "components": ["toast"],
      "look": "changed",
      "was": "After the window got another width the open toasts kept their old gaps, and a Toaster in a flex row or a grid pushed its neighbours aside by one gap.",
      "now": "The gaps are even at every width, and the Toaster takes no room.",
      "keep": {
        "none": "defect",
        "why": "Toasts lay on each other or far apart, and an empty element moved the page."
      },
      "story": "components-feedback-toast--faces",
      "design": ["status"]
    },
    {
      "components": ["toast"],
      "look": "changed",
      "was": "In a toast without an icon the action dropped under the text on a narrow phone although both fit, and stood beside a long text on a wide window.",
      "now": "As in every other toast: a short text shares its line with the action, a longer one takes the whole width.",
      "keep": {
        "css": "[data-sonner-toaster][data-face=\"panel\"] [data-sonner-toast][data-styled=\"true\"]:not(:has(> [data-icon])) [data-content] { flex-basis: 11rem; }"
      },
      "story": "components-feedback-toast--playground",
      "design": ["status"]
    },
    {
      "components": ["overlay"],
      "look": "same",
      "why": "The stack of open modals tells who asks when one opens or closes."
    },
    {
      "components": ["sticky-action-bar"],
      "look": "same",
      "why": "A bar pinned at the window's foot tells the toast stack its height."
    }
  ]
}
```
