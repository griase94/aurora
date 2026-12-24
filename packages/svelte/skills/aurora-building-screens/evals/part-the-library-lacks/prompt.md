---
tags: [aurora-apps]
max_turns: 60
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Our boat rental in files/app needs the page files/app/src/routes/rentals/[id]/handover: the customer confirms on the counter's tablet that the boat is in good order. It asks for the day it comes back, the deposit in euros, a remark if there is a scratch, and the customer's signature, drawn with the finger. `saveHandover` in src/lib/server/rentals.ts stores it. The app has not been opened in a browser.
