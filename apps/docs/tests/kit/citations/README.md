# Citation pins

One file per page that cites the kit, named after the page's repository path with `/` written as
`--`. Each file holds the hash of every line range its page cites, so two pull requests conflict
here only when they pin citations of the same page.

`pnpm kit:citations` writes these files (`--pin`, `--fix`, `--repath`); do not edit a hash by hand.
How pins work: `apps/docs/scripts/kit-citations.ts`.
