# PRD: Easy Instrument (working title; the user picks the name)

## Promise
Tap, slide or press one switch, and it sounds like you can play. You decide when, how hard, and whether the music rises or
falls. A small AI on your device picks the notes. Then it answers you, like a duet partner.

## Who and why daily
- **First user:** an adult who always wanted to play piano and never learned, on a phone or laptop, with two spare minutes.
- **Second:** people who can't use a normal instrument (one switch, one hand, limited movement), and the music therapists,
  schools and care homes who work with them.
- **Daily reason:** one new mood a day, the same for everyone (key colour, register, pace, light), played as a one-minute
  piece, saved to your own shelf. Yesterday's mood is gone.

## Jobs
1. Make something that sounds good within 10 seconds, with no sign-up.
2. Feel that *I* did it: repeatable control, not a slot machine.
3. Keep it or send it: a recording made on the device.

## v1 scope
Free play (keys, mouse, touch), duet, one-switch play, daily mood, record/save/share file, 3D instrument driven by the playing.
**Not v1:** hand tracking, accounts, other instruments, backing band, cloud. Labelled "planned" wherever mentioned.

## Rivals (checked first-hand 2026-12-08 unless noted)
| Rival | What it is | What's missing |
|---|---|---|
| Piano Genie (Google, 2018; chrisdonahue.com/piano-genie) | Eight buttons drive a piano model in the browser. Still loads | A research demo: no force, harmony, duet, saving, mood or upkeep. Proves the idea; not a product |
| Jamfetti (jamfetti.boondoggle.studio) | Browser toy with 3D visuals | Fixed scale and beat ("every note also comes from the same scale"), not a model |
| Magenta RealTime 2 (June 2026, weights CC BY 4.0) | Live audio model steered by text, audio and MIDI | About 200 ms control delay by its own card; Apple Silicon Mac app, 450 MB or more. Too slow and heavy to be *played* note by note |
| A.I. Duet and forks | You play notes, it answers | You must already choose good notes |
| JamEngine, Siren | Backing band; prompt-to-synth | The player still picks every note |
| Simply Piano, Suno | Lessons; prompt-to-song | Slow; or you listen instead of playing |

**Biggest threat:** Google, or anyone with MRT2, ships a small web version. Our edge is under 30 ms, any device, no download
wait, one-switch access, and recordings people share. Not checked: MRT2 Studio's App Store page (404 for us), MIT's Neural Notes.

## Who pays, and price (proposed, untested)
- Free forever: free play, duet, today's mood, one-switch play, saving audio. Access features are never paywalled.
- **Plus, $4/month or $29/year:** every past mood, extra instruments, MIDI export, longer recordings. Anchor to re-check before
  launch: lesson apps cost several times this.
- **Rooms, $15/month per site** for therapists, care homes and schools: big-button layouts, several switches, saved sessions.
- Serving cost per player is close to zero because the model runs on the device.

## First users
Short clips of the instrument lit by somebody's own minute; each shared file carries the link. Then r/piano, r/InternetIsBeautiful,
Show HN (the Jamfetti post shows the appetite, and how modest it can be), and AAC and music-therapy groups for one-switch play.

## Metrics and month-6 kill line
Activation: 20 or more presses in the first visit (target 60%). Day-7 return 12%. Share of players who save a piece 15%.
**Kill at month 6 if** day-7 return is below 6%, or fewer than 1,000 people a week play, or fewer than 50 pay.

## Stage 1: the proof. Pass marks (written 2026-12-08, before any model was trained or tested)
**Data.** Train: PDMX public-domain scores (Zenodo 15571083, CC BY 4.0), no-licence-conflict subset, named composers who died
before 1926. Test: real recorded performances in MusicNet (Zenodo 5120004, CC BY 4.0), solo piano, Beethoven and Schubert. Those
two composers are removed from training completely, and any training piece sharing a long passage with a test piece is dropped.
A second test uses held-out PDMX pieces. MAESTRO, SUPRA, Aria-MIDI, PianoCoRe and SMD are non-commercial: not used. GiantMIDI and
ATEPP say CC BY 4.0 but are machine transcriptions of commercial recordings, made by transcribers trained on MAESTRO: not used.

*Data change on 2026-12-08, before training: the first filter found only 942 scores, so named fiddle and harp composers (O'Carolan, Gow, Marshall), keyboard parts, and MusicNet's Bach piano recordings were added to training. Tests and pass marks are unchanged.*

**Gesture.** Each moment of a real performance becomes: gap since the last press, plus one of seven moves of the top note (same;
step 1-2, skip 3-5, or leap 6+ semitones, up or down). The model sees only its own past notes plus the gesture.

**Baselines, all given the same gesture and the same past:** (A) *snap to scale*: key estimated from the last 64 notes, move by the
matching number of scale degrees, best fixed choice per gesture tuned on training data. (B) *smart rules*, harder than the brief asked: same
key, but the most common scale degree for that gesture and current degree, counted on training data.

| # | Question | Pass mark |
|---|---|---|
| 1 | Predicts the real top note? | On held-out composers, exact top-note hits at least **10 points above A**, 95% interval (resampling recordings) above +7, and above B with its interval over 0 |
| 2 | Real harmony? | Pitch-class F1 of the notes under the top one at least **15 points above** a plain scale triad |
| 3 | Follows contour? | Playing freely with **no forced masking**: correct direction on at least **95%** of moves |
| 4 | Uses rhythm and shape? | Shuffling gestures worsens top-note log loss by at least 25%. Shuffling gaps worsens it by any amount whose interval excludes 0 |
| 5 | Controllable, not random? | Same past and same gesture, two separate random draws at the shipped setting: same top note at least **70%** of the time. Whole phrases replayed: median pitch-shape correlation at least **0.9** |
| 6 | Copying? | Share of 200-press free performances containing a run of 16+ top-note intervals found in training (non-trivial: 5+ distinct intervals) is **at most 2%** |
| 7 | Instant? | Press to sound, 95th percentile in Chrome on this Mac: **30 ms** or less, including the audio output latency the browser reports |

Numbers can't show that it sounds good: `review/` has blind A/B clips. No outside listener has judged it.
**Fail any of 1, 3, 5 or 7 = stop.** Failing 2, 4 or 6 = fix, or say so plainly before continuing.
