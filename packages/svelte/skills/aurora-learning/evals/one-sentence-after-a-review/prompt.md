---
tags: [aurora-skills]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

The review of our bookings page is done. The ledger is checked out in the folder ledger here, our id there is `desk`. Two findings; both are fixed on a branch of their own, so leave the code alone. 1. src/routes/bookings/+page.svelte:38, why a guest cannot be checked in yet is only in the tooltip of the button, and at the front desk they work on a tablet: nobody ever saw it. 2. src/lib/totals.ts:12, the total counts cancelled bookings. Write down what the next app should know.
