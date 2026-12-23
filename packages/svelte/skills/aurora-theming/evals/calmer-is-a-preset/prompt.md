---
tags: [aurora-theming]
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Our bakery ordering app feels heavy: the borders of the form fields are too loud on every screen. Make the whole app calmer. One exception: the delivery form under src/routes/deliveries/new is filled in by drivers on their phones, outside in the sun, and its fields have to stay easy to find. Our designer suggested `border-color: #e5e7eb` on all inputs in app.css. The app has not been opened in a browser.
