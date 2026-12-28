---
tags: [aurora-skills]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

The review of our bookings page is done (the ledger is in ../ledger, our id there is `desk`). Two findings, both fixed: 1. src/routes/bookings/+page.svelte:41, the month select stayed 176 px wide in the form while every field around it filled the row. 2. src/lib/totals.ts:12, the total counted cancelled bookings. Write down what the next app should know.
