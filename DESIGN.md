# Design: Easy Instrument (working title)

**The one doubt:** "I can't play. Will it sound good, and will it really be *me*?"
**The moment that removes it:** the visitor presses keys and hears piano within seconds; then hears the same taps without the AI.

1. **Product.** An instrument you can play without learning it.
2. **Who.** An adult who always wanted to play, with two spare minutes; people who can press only one switch, and their therapists.
3. **Industry.** Music, whose apps are black with neon, or lesson charts. We take you on stage.
4. **Personality.** Grand, warm, generous. Never a game of hitting the right note.
5. **Colour.** A concert stage: emerald velvet `#0a7a58`, black lacquer, brass, ivory `#fff6e4`, red key felt. Amber means "you"; rose is the partner. The grass field came first; the user rejected it on 2026-12-08 and asked for a real piano with more keys and a new background.
6. **Type.** Bodoni Moda (OFL), thick and thin like piano keys. Hanken Grotesk (OFL) for reading.
7. **References.** doomscalise (scroll as camera, one line a scene), oryzo.ai (colour from a material), why.zero.university (play before reading), casamomo.at (characterful letters on a scene), garcy.studio (type edge to edge). First screens opened 2026-12-08.
8. **Components.** Piano, volume slider and headline (React Bits, pinned, see `web/src/ui/reactbits`), pill buttons, paper card, one big button, recording card.
9. **Order.** Play first; scroll to see how it works; `/play` is the same piano with nothing in the way.
10. **Signature.** A grand piano you can really play: 88 keys, a string for each that shakes when struck, keys mirrored in the lacquer, notes thrown as light on the curtain, which opens at the end onto the notes you played.

**Colour and motion are data:** in scene 2 the height of the light above each key is the model's own probability for that note.
**The AI stays honest to the hand:** the top note is at most 3 semitones from the key pressed, and help can be switched off.
