# Where this stopped (2026-12-08, user asked to stop all work)
Stage 1 proof: NOT passed yet. No site work has started. Do not resume without a new message.

- Training done (8,000 steps). Unseen-composer test run once, first look: `data/proof.json`. Marks 1-5 pass. Mark 6 (copying) misses: 3.0% against 2%; must be fixed or stated.
- Mark 7 (delay): first measurement **34.3 ms p95, misses 30 ms** (n=300). A fix is in `web/src/engine/audio.ts` (`latencyHint: 0` on computers); a probe suggests about 24 ms. The retest was stopped before it gave a result.
- MusicNet archive MD5 matches. Browser/Python parity tests pass. Blind clips in `review/` (nobody has judged them).

Next: build, start on 3936, run `node tools/delay.mjs` three times (silent, under the heavy lock); report both the 34.3 ms and the new number. Over 30 ms again = stop.
