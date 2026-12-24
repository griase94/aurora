# A gap can be filed after a second reader's review, where a person allows it

- `aurora-reporting-gaps` files a draft on the person's yes for the text they saw. That stays the default. An app whose person would rather look at filed issues afterwards sets `{ "filing": "reviewed" }` in `.aurora/settings.json`: then `aurora-skills gap file <slug> --verified '<how it was seen on the newest release>' --reviewed '<what the second reader found>' --shown <hash>` files a text that somebody other than its writer has read. The privacy check, the page and the stranger's read are the same as before, and the command refuses when the repository has an issue with the same title.
- Decide: nothing to do to keep asking. To change it, a person writes the file; an agent does not switch it on by itself.
- Check: `pnpm exec aurora-skills gap status` says for a presented gap whether it waits for the person's answer or for a second reader.
