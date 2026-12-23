# Pills keep a visible edge under `quiet`

- Under `data-aurora-edges="quiet"` a resting filter or toggle pill keeps an edge of at least
  1.5:1; it had faded to about 1.2:1. `regular` and `strong` look as before. The filter button of a
  list, and the button that opens the navigation of a `PageShell` where it is narrow, wear the
  same edge.
- The pill has a knob of its own, `--au-edges-pill`, and no longer reads `--au-button-edge` or
  `--au-edges-action`. Find: `grep -rnE "au-(edges-action|button-edge|pill-edge)|--pill-edge" src`.
- Do: drop an `--au-pill-edge` the app set only to make this edge visible. Where a
  `data-aurora-edges="custom"` scope sets `--au-edges-action` and holds pills, set
  `--au-edges-pill` too, or they take the value of the scope around it.
- Check: a row of filter pills on the page ground and on a card, in Light and Dark.
