# Status (2026-12-08): v1 built, not published
- Stage 1 proof passed on every must-pass mark. The copying mark missed (3.0% against 2%) and is stated on the site.
- Delay: 34.3 ms at first (missed), then 23.5, 23.5, 23.7, and 23.5 ms on the v1 build. One Mac; no phone measured.
- Tests: `cd web && npm run lint && npm run types && npm test && sh tools/serve.sh npm run e2e`.
- Independent code review done and its findings fixed.
- Not checked: a real iPhone or Android, Safari, an outside listener, people who play with a switch.
- Next: the user picks the name and approves a public GitHub repo and Vercel project. Neither exists yet.
