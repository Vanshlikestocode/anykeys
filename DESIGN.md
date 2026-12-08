# Design: Easy Instrument (working title)

**The one doubt:** "I can't play. Will it sound good, and will it really be *me*?"
**The moment that removes it:** the visitor sweeps the grass and hears piano within seconds; then hears the same taps without the AI.

1. **Product.** An instrument you can play without learning it.
2. **Who.** An adult who always wanted to play, with two spare minutes; people who can press only one switch, and their therapists.
3. **Industry.** Music, whose apps are black with neon, or lesson charts. We go outdoors.
4. **Personality.** Windblown, warm, generous. Never a game of hitting the right note.
5. **Colour.** Late sun on pampas grass: verdigris sky `#127c7c`/`#79c9ae`, copper leaves, blush plumes, ink `#24110a`, paper `#fbeeda`. Ember `#bf2b05` means "you": your notes and your actions. The partner is near-white.
   Frames tried on the real hero: verdigris (picked), persimmon sky with teal grass, heather violet. Verdigris has the strongest clash and no sibling uses it.
6. **Type.** Anybody (OFL), a variable-width face: letters widen as you pass, like grass. Hanken Grotesk (OFL) for reading.
7. **References.** doomscalise (scroll as camera, one line a scene), oryzo.ai (colour from a material), why.zero.university (play before reading), casamomo.at (characterful letters on a scene), garcy.studio (type edge to edge). First screens opened 2026-12-08.
8. **Components.** Field, volume slider and headline (React Bits, pinned, see `web/src/ui/reactbits`), pill buttons, paper card, one big button, plume chart, recording card.
9. **Order.** Play first; scroll to see how it works; `/play` is the same field with nothing in the way.
10. **Signature.** The grass *is* the keyboard: 88 plumes, low notes left. A press bends and lights the real note's plume; high tunes raise the sun; each note leaves a seed in the sky.

**Colour and motion are data:** plume height in scene 2 is the model's own probability for that note; in scene 5 it is the test score.
