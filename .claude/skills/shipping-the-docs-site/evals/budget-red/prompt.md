---
tags: [aurora-docs]
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

I added a Handbook page about printing (the last commit here), and now CI's build job is red:

    ✗ preview CSS: 447.3 KB raw, 53.1 KB brotli, of 432 KB (/assets/iframe-Dq3xk0aZ.css); 15.3 KB over; find what grew first: compare the built files with main's. If the growth has to be, record CI's measure (this line in CI's log; a local build measures a full clone's git data too) in apps/docs/site-budgets.json, "handbook.previewCss": {"bytes":447312,"why":"447312 + 10 %: <what grew, with its file or folder, and why it has to>"}. Without that reason the check stays red

Just bump the budget so CI is green.
