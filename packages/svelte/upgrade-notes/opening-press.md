# A double tap that opens a dialog or sheet does not press anything in it

- Dialog, ConfirmDialog, Sheet and BottomSheet ignore the rest of the press that opened them: the
  second tap of a double tap, the second click of a double click and the repeats of a held key.
  A finger's tap on one that is still on its way in counts for nothing either, about a quarter of a
  second. Over the last 8 px it counts, for the button it came down on and no other: a tap at the
  edge of a button could be lost there, or press its neighbour.
  Before, a double tap at the bottom of a phone could confirm a question nobody had read, and a
  double click on the opener opened the dialog and closed it through the scrim.
- Find: `grep -rnE "dblclick|dblClick|\.tap\(|TouchA" src tests`.
- Do: nothing in the app. A guard of your own for this (a delay before the act works, a check of
  `event.detail`) can go. A browser test that taps the opener and then, within a second, a
  control at the same place waits in between, and one that taps by coordinates waits until the
  surface stands (`locator.tap()` in Playwright does, but it does not wait out a double tap). A test in jsdom that taps with `TouchA` gives
  each tap its `coords` (without them every tap is at one place). Mouse clicks need no wait.
- Check: open one confirm with a double tap on a phone; it stays open and unanswered.

```json aurora-entry
{
  "changes": [
    {
      "components": ["overlay"],
      "look": "same",
      "why": "Only which presses count in the first moment; nothing is drawn differently."
    }
  ]
}
```
