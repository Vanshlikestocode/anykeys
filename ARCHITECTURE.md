# Architecture

Everything runs in the visitor's browser. The server only sends static files: no accounts, API keys, database or tracking.

```
hand (mouse, touch, typing, one switch)   ui/usePlay.ts, ui/keys.ts
        |  piano key + force
engine/instrument.ts   timing, duet turns, replay, recording
        |  move (7 kinds), gap since last press, force, key
engine/player.ts       mood, hand limits, chord building
        |  asks for note odds
engine/net.ts          the model: 2-layer GRU, 2.1M weights, int8, 2.15 MB, plain JavaScript
        |  notes
engine/audio.ts  (sound)      scene/grand.ts  (the 3D piano)
```

Decisions:
- **Model runs inside the key press**, not in a worker. One step takes a few milliseconds, and a worker adds delay.
- **The dry sound skips the compressor.** A compressor looks ahead, which adds delay. A soft-clip curve handles loud chords with none.
- **`latencyHint: 0` on computers**, safer "interactive" on phones. This cut delay from 34.3 ms to about 23.5 ms.
- **AI help stays within 3 semitones of the key pressed**, so it is still your playing. Help off plays the exact key.
- **Audio is created only after a tap.** The model is fetched early; the sounds are not.
- **Recordings** come from the instrument's own output, before volume and mute, never the microphone. Up to 20, each 60 seconds, in IndexedDB. A full shelf refuses rather than deleting.
- **No 3D?** The instrument still plays. If the graphics card drops the page, the piano is rebuilt up to three times.
- **Headers:** a content policy allowing only this site; camera and microphone blocked.

Training is in `ml/` (`prepare`, `train`, `evaluate`, `export`). `tests/parity.json` checks the browser engine against Python.
`/lab` is a silent page for measuring delay.
