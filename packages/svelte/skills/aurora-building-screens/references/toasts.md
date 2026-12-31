# Toasts, and behaviour with a range

## Which tone

`toast` from `@aurora/svelte/toast` (the old `sonner` entry is deprecated):
`toast(msg)`, `toast.info`, `toast.success`, `toast.warn`, `toast.critical`, `toast.loading`,
`toast.promise(p, { loading, success, critical })`, `undoToast(msg, { onUndo })`.

| What happened                                                                                     | Call                                                                                                             | Lifetime                                             |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Something the person did worked ("Saved")                                                         | `toast.success`                                                                                                  | closes itself                                        |
| Neutral news ("3 new entries")                                                                    | `toast` / `toast.info`                                                                                           | closes itself                                        |
| Something worked with a caveat they should know                                                   | `toast.warn`                                                                                                     | closes itself, longer                                |
| A failure the person did not cause and must know about (server down, payment rejected, sync lost) | `toast.critical`                                                                                                 | stays until closed                                   |
| The person's own input was refused (a missing choice, a value out of range, a locked record)      | no toast, not even an extra one: the field's `error`, `FormFooter`'s `nonFieldError`, or a `Callout` in the form | stays where the input is                             |
| A short refusal that has no field (a click on a locked row)                                       | `toast.warn`, or `toast.critical` with `duration: "long"`                                                        | closes itself                                        |
| A destructive action that can be taken back                                                       | `undoToast`                                                                                                      | closes after its undo window                         |
| A toast with an action button                                                                     | any tone with `action: { label, onAction }`                                                                      | stays until closed, unless the call gives a lifetime |

`critical` never closes by itself: use it only for what the person must acknowledge. Feedback
on their own input that stays on screen forever covers the screen's controls.

## Face

`toastFace` once on `AuroraRoot` (or `provideAurora`), above the `Toaster`: `panel` (default:
the raised surface, the tone in a panel at the start), `tint` (the whole toast on its tone's
tint) or `quiet` (the tone only in the icon). Never recolour a toast with app CSS; sizes have
hooks (`--au-toast-panel-size`, `--au-toast-icon-size`, `--au-toast-icon-align`).

## Lifetime

Name a lifetime, do not write a number. (Where the installed `ToastOptions.duration` is still
a plain `number`, keep ONE named constant until the bump.)

- `duration: "short" | "long" | "off" | <ms>` on a call. `short` is 8 s, `long` 12 s, `off`
  stays until closed. A custom number gets a comment saying why.
- `toastLifetimes` once on `AuroraRoot` (or `provideAurora`), above the `Toaster`, sets what
  the names mean and a lifetime per tone for the whole app: `pace: "brisk"` is 5 and 10 s, and
  `toastLifetimes={{ short: 10_000, tone: { critical: "long" } }}` names your own.
- What wins: the call's `duration`; then a toast with an `action` stays until closed; then the
  app's `tone`; then the library's (neutral, info, success `short`; warn `long`; critical `off`).
- Every timer pauses on hover, on keyboard focus in the stack and while the page is hidden.
  Never build a pause or a timer around a toast.
- Shortening a lifetime below the defaults takes reading time away: do it only when the same
  news also stands on the page. An app with a "time to read" preference passes it at run time:
  `aurora.update({ toastLifetimes: { short: 20_000, long: 30_000 } })` on the context the root
  provides (WCAG 2.2.1). It reaches named lifetimes only, so name them (`short`, `long`) rather
  than writing ms on a call or a tone.
- `undoToast`'s window is the app's `short`, never under 8 s and never endless; `duration: "long"` or ms changes
  it, and `off` is not accepted.

This is the library's general rule for any behaviour with a range (a lifetime, a delay, a
density, a threshold): a few named values with good defaults, a custom value accepted,
settable once per app and per use. Take a named value first.

## Placement

One `Toaster` at the app root. It chooses its place by the window: full width at the
bottom on a phone, the logical `bottom-end` corner on a desktop, and `top-end` from a 2240px
window where the page leaves that corner free; the first toast decides for all that stand,
until the next page reaches under it. It clears
AppShell's bottom bar, a docked `SelectionBar`, a `StickyActionBar`, a sticky `FormFooter` (or a
footer with `use:stickyFooter`) and an open dialog or sheet by itself; for another bottom bar
set `--au-toast-inset` on the root to the bar's height instead of moving toasts by hand.

At the top it stands under AppShell's top bar; an app with a top bar of its own sets
`--au-toast-inset-top` to that bar's height. `position` on the `Toaster` names one corner for
every width. A top corner below 2240px lies on the page's main button: leave it unset there.
`anchor` is deprecated: remove it, or write the `position` you want.

## Worked example

```svelte
<script lang="ts">
  import { FormFooter } from "@aurora/svelte/form-footer";
  import { toast } from "@aurora/svelte/toast";

  let refused = $state<{ severity: "critical"; message: string }>();

  async function save(event: SubmitEvent) {
    event.preventDefault();
    refused = undefined;
    const body = new FormData(event.currentTarget as HTMLFormElement);
    const res = await fetch("/api/entries", { method: "POST", body });
    if (res.ok) return toast.success("Saved");
    if (res.status === 409) {
      // the person's own input: it stands in the form, without a toast
      refused = { severity: "critical", message: "An entry with this number exists already." };
      return;
    }
    toast.critical("Saving failed. Your entry is kept; try again.");
  }
</script>

<form onsubmit={save}>
  <!-- the fields -->
  <FormFooter nonFieldError={refused} />
</form>
```
