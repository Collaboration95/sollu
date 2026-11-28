# Sollu · AI Voice Hackathon (Singapore) · ElevenLabs track

About 90 seconds spoken, live demo inside slides 2 and 4. Keys: → / Space next, ← back, 0–7 jump, `n` notes,
`f` fullscreen. Files: `index.html` (self-contained deck), `sollu-deck.pdf`, `sheet.png`. Source in `src/`; rebuild
with the pitch-deck skill: `node ~/.claude/skills/pitch-deck/scripts/export.mjs deck`, then copy `deck/out/deck.pdf`
over `sollu-deck.pdf` and `deck/out/sheet.png` over `sheet.png`.

Phone screenshots in `src/assets/shots/` are captured from the running app (Mandarin flow, real ElevenLabs and
OpenAI calls, silent headless Chromium).

## 0 · The doctor talks. The patient hears the plan. (0:00–0:08)
Hi, we're Sollu, "say it" in Tamil. The doctor just talks; the patient goes home with the plan in the doctor's own
voice. Built on ElevenLabs Scribe.

## 1 · Said in two languages. At home, Mdm Tan forgets. (0:08–0:20)
In a Singapore polyclinic or a Chennai clinic, the plan is spoken in Mandarin or Tamil mixed with English drug
names, in a two-minute visit. Mdm Tan, 70, leaves with an English slip. At 9 PM she guesses: before food or after?

## 2 · The doctor just talks. The plan writes itself live. (0:20–0:40)
Watch. The doctor talks to Mdm Tan in Mandarin and English. Scribe v2 Realtime puts a live draft on screen, and drug,
timing and food tags light up as she speaks. She stops: batch Scribe v2 snaps it to the exact words, final in about
1.5 seconds, there on the badge. OpenAI turns it into cards she fixes by tapping. Send.
(Demo: pick 中文, "▶ Play the clip" or read the card; point at the draft and the badge; Send.)

## 3 · Two ElevenLabs passes: live draft, then the exact words. (0:40–0:52)
Realtime for feel, batch for accuracy. The word timestamps are the trick: every card points at the words the doctor
said, so the patient's voice notes are cut from the doctor's own recording. No text-to-speech.

## 4 · She asks by voice. At 9 PM, Sollu asks her. (0:52–1:10)
At home she asks by voice, "night tablet, before or after food?", and hears her own doctor answer. At 9 PM Sollu
checks in; she says "I took it, but I feel a bit dizzy". Taken is logged, and only the dizziness flag reaches the
doctor's Follow-ups tab, in her voice.
(Demo: patient question clip, » 9 PM, reply clip, doctor's Follow-ups.)

## 5 · One flow, three code-mixed languages. (1:10–1:18)
Mandarin, Tamil and Hindi, each with English, one switcher. Every word stays in its own script.

## 6 · BP and sugar plans change for years. Every visit should land. (1:18–1:28)
Over 100 million Indians have diabetes, and Singapore is ageing fast. Under five cents a visit. Next: clinics in
Singapore and Tamil Nadu.

## 7 · Medicine time, in the doctor's voice. (1:28–1:30)
Thank you.

## If you're running long
Skip slide 5 (say "three languages" on slide 2) and the cost line on slide 6. Never skip the badge on slide 2: it is
the "voice experience" and "responsiveness" proof.

## Likely questions
- **Why two Scribe passes?** Realtime gives the doctor instant feedback; the batch pass gives the accurate final with
  word timestamps that clip cutting needs. The badge shows the final latency live.
- **Where is TTS?** Nowhere in the product: the patient only hears the doctor's own recording. The demo clips that
  stand in for a live speaker were made with ElevenLabs `eleven_v3` voices.
- **Can the model invent a dose?** The doctor confirms every card before Send; patient answers come only from
  confirmed fields; red-flag symptoms are caught by a deterministic check before OpenAI.
- **Privacy?** Visit audio goes only to the STT provider on a paid API key; a clinic takes verbal consent first.

## Numbers and where they come from
- 2.38 min per patient: CAG audit, district hospital OPD (India).
- ~1 in 4 understood discharge instructions: public-hospital study (Round 1 research).
- 100 M+ Indians with diabetes: ICMR-INDIAB, Lancet Diabetes & Endocrinology, 2023 (101 million; 315 million with
  high BP).
- "final in ~1.5 s": the on-screen badge in the Mandarin demo run used for the screenshots (1.5 s).
- Under 5¢ a visit (our estimate): Scribe v2 batch at $0.40/audio hour, 2 min ≈ $0.013; realtime pass budgeted at
  up to $0.60/h ≈ $0.02; gpt-5-mini about 3 calls × (1,500 in + 400 out) at $0.25 / $2 per M tokens ≈ $0.0035.
  Total ≈ $0.037. An estimate, not a measured bill.
