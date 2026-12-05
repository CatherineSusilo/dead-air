# AI usage log

Every asset made with a generative service, so the submission can say exactly
what was made with what. The generator scripts append to the table.

Code: written with Claude Code (Anthropic).

Notes on the rows carried over from `main`: they were generated before this log
existed. The date is the commit that added the file; the prompt is the text in
the script that made them; no task id was kept. **Which ElevenLabs plan they
were generated under is not recorded, and needs to be confirmed before
publishing** (see the licensing note in the README).

| date | tool | model | prompt | task id | output | used in |
|---|---|---|---|---|---|---|
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice Daniel (onwK4e9ZLuTAKqWW03F9): "Good evening, technician. This is station control. Shift begins oh-three-hundred. Expect sporadic traffic." | — | public/voice/a_greeting.mp3 | spoken line a_greeting |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice Daniel (onwK4e9ZLuTAKqWW03F9): "Calibration required. Tune the receiver to eighty-seven point four megahertz." | — | public/voice/a_tune.mp3 | spoken line a_tune |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice Daniel (onwK4e9ZLuTAKqWW03F9): "Band check confirmed. Log all anomalous traffic. Reminder: the facility is automated. You are alone on site." | — | public/voice/a_lock.mp3 | spoken line a_lock |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice Daniel (onwK4e9ZLuTAKqWW03F9): "Anomalous mechanical resonance detected in sub-level one. Locate the source using the directional microphone." | — | public/voice/a_mictask.mp3 | spoken line a_mictask |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice Daniel (onwK4e9ZLuTAKqWW03F9): "Source confirmed. Ventilation housing, west wall. Resonance logged. No personnel are present on site." | — | public/voice/a_micdone.mp3 | spoken line a_micdone |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice Daniel (onwK4e9ZLuTAKqWW03F9): "Standing order twelve C. Record a minimum of two seconds of traffic, and play it back for analysis." | — | public/voice/a_rectask.mp3 | spoken line a_rectask |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice Daniel (onwK4e9ZLuTAKqWW03F9): "Recording accepted. A secondary layer was detected. It is classified as tape artifact. Disregard." | — | public/voice/a_recdone.mp3 | spoken line a_recdone |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice Daniel (onwK4e9ZLuTAKqWW03F9): "Advisory. Audio-reactive pest mitigation is active in ventilation. Minimize transmission noise." | — | public/voice/a_pest.mp3 | spoken line a_pest |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice Daniel (onwK4e9ZLuTAKqWW03F9): "Dispose of recovered media. Trust only facility traffic." | — | public/voice/a_hoax.mp3 | spoken line a_hoax |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice Daniel (onwK4e9ZLuTAKqWW03F9): "This is station control. Remain at your post. Open the door, technician." | — | public/voice/a_mimic.mp3 | spoken line a_mimic |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice Sarah (EXAVITQu4vr4xnSDxMaL): "It's outside your door now. Stay quiet. Stay absolutely quiet. Don't make another sound." | — | public/voice/b_outside.mp3 | spoken line b_outside |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice Sarah (EXAVITQu4vr4xnSDxMaL): "If anyone finds this — day nine, I think. They sealed sub-level three, and station control kept answering. It repeats things. It learned my voice off the tapes. Do not answer it. Do not record it. Whatever it asks — keep the door shut." | — | public/voice/b_tape.mp3 | spoken line b_tape |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice Sarah (EXAVITQu4vr4xnSDxMaL): "It's me. The technician. Open the door. I'm so cold out here." | — | public/voice/x_mimicb.mp3 | spoken line x_mimicb |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice George (JBFqnCBsd6RMkjVDRZzb): "[whispers] thank you for listening" | — | public/voice/x_door.mp3 | spoken line x_door |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice Daniel (onwK4e9ZLuTAKqWW03F9): "Task complete. Thank you for your cooperation." | — | public/voice/end_thanks.mp3 | spoken line end_thanks |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice Daniel (onwK4e9ZLuTAKqWW03F9): "One more thing. Please stop making noise." | — | public/voice/end_onemore.mp3 | spoken line end_onemore |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice George (JBFqnCBsd6RMkjVDRZzb): "You can stop recording now." | — | public/voice/end_rec.mp3 | spoken line end_rec |
| 2026-11-14 | ElevenLabs text-to-speech | eleven_v4 | voice George (JBFqnCBsd6RMkjVDRZzb): "[whispers] I'm already in the room." | — | public/voice/end_room.mp3 | spoken line end_room |
| 2026-11-14 | ElevenLabs sound effects | SDK default | 2.2 s: monstrous inhuman creature shriek, guttural distorted scream, terrifying horror, sudden loud | — | public/sfx/shriek.mp3 | death stinger |
| 2026-11-14 | ElevenLabs sound effects | SDK default | 1.6 s: heavy industrial metal door violently smashed open, loud impact bang, concrete room reverb | — | public/sfx/door_burst.mp3 | door death |
| 2026-11-14 | ElevenLabs sound effects | SDK default | 2.0 s: heavy metallic clanging and banging inside concrete walls, pipes struck hard, industrial | — | public/sfx/wall_clank.mp3 | wall banging |
| 2026-11-14 | ElevenLabs sound effects | SDK default | 3.0 s: low guttural creature growl with wet breathing, menacing, close to microphone | — | public/sfx/growl.mp3 | preloaded stinger |
| 2026-11-14 | ElevenLabs sound effects | SDK default | 1.5 s: deep cinematic sub-bass impact boom, horror stinger, floor-shaking thud | — | public/sfx/boom.mp3 | death stinger |
