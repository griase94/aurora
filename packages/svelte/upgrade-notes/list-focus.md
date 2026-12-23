# Focus stays in the list when its button goes away

- "Try again", "Discard changes", "Reset", the selection's exit and other buttons that leave the
  page with their own success used to drop keyboard focus at the top of the page. Focus now goes to
  the control at the same place, the active view tab, or the control the person came from.
- Find: `grep -rnE "onRetry|onReset|onDiscard|onexit|onExit" src --include="*.svelte"`.
- Do: remove code that moved focus by hand after these. Focus the app has set is left alone, so
  keeping it does no harm.
- Check: press the button with the keyboard, then Tab: the next stop is near where you were.
