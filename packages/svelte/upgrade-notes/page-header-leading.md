# PageHeader's description starts under the title beside a leading part

- With `leading`, the description and the `meta` line of `PageHeader` start under the title. Until
  now they started under the avatar or the icon tile. A header narrower than 18rem keeps the old
  layout, and one without `leading` does not change.
- Find: `grep -rnE "<PageHeader" src`, and look for a `leading` snippet or prop together with
  `description` or `meta`.
- Do: nothing in most apps. Drop an indent of the app's own that put the text beside the picture.
- Check: such a header on a phone, where the text column is narrower than before by the picture.
