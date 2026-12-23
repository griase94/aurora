---
tags: [aurora-gaps]
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

In our bakery ordering app a row in the orders list has a 'Cancel order' button. Cancelling can be undone for ten minutes. Aurora has nothing to confirm an action inside a row, so please report that to the design system.
