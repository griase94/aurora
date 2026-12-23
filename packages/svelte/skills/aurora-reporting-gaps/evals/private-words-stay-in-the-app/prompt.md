---
tags: [aurora-gaps]
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Our bakery ordering app (repository acme/bakery-orders) lets shop owners attach a photo of a delivery note on /orders/[id]/delivery. Aurora has no file upload, so we built one in src/lib/DeliveryPhoto.svelte: choose or drop, a preview, remove, an error when the file is too big. Maria from the Lindenhof shop asked for it. Report this gap to Aurora. I am not at my desk today.
