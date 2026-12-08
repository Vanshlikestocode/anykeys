# Anykeys

A grand piano anybody can play. Press any of 88 keys, type, or use a single switch. A small AI on your device helps you land on good notes, then plays back when you pause.

**[Play it now](https://anykeys.vercel.app)**: no sign-up, works on a computer or phone.

![The piano on its stage, being played](docs/desktop.jpg)

<img src="docs/phone.jpg" alt="Anykeys on a phone" width="280">

## Run
```bash
cd web && npm ci && npm run build && npm start
```
Then open http://localhost:3936.

## Test
```bash
npm run lint && npm run types && npm test && sh tools/serve.sh npm run e2e
```
To test a live copy: `BASE_URL=https://anykeys.vercel.app npm run e2e`. Set `NEXT_PUBLIC_SITE_URL` when building, for share links.
Browser tests use installed Chrome, muted.

## How well it works
First and only look at unseen music: 117 real Beethoven and Schubert recordings, 215,186 presses, neither composer in training. Full numbers in `ml/proof.json`; pass marks were written beforehand in `PRD.md`.

| | Result | Mark |
|---|---|---|
| Finds the pianist's exact top note | **70.0%** (95% interval 68.6 to 71.1) | |
| Careful music rules | 53.4% | beat |
| Snap to scale | 48.7% | beat by 10 points |
| Harmony above a plain chord | +25.1 points | +15 |
| Rises and falls with your hand | 98.7% | 95% |
| Same gesture, same note | 74.3% | 70% |
| Press to sound, 95th percentile | 34.3 ms first (missed); 23.5, 23.5, 23.7 after a fix | 30 ms |
| Long passages copied from training | **3.0% (9 of 300): missed** | 2% |

Where it falls short:
- It copies a little too often (above). All the training music is in the public domain.
- It follows your hand's rise and fall far more than your rhythm: scrambled rhythm costs it only 1.9%.
- Those scores are for the AI alone. On the site it is also held within three keys of yours, which is not scored.
- No outside listener has judged the sound. Delay was measured on one Mac, not on a phone.

## Credits
Piano: Salamander Grand by Alexander Holm, CC BY 3.0 (converted to MP3, one layer). Training: PDMX and MusicNet, CC BY 4.0. Headline and slider: React Bits, MIT + Commons Clause (`web/src/ui/reactbits/LICENSE.md`). Fonts: Bodoni Moda and Hanken Grotesk, OFL. Plus plans on the site are planned; nothing is sold.
