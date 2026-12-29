// Every spoken line, copied from "PLAYBACK, the story". This is also the cue
// sheet scripts/voice-sheet.mjs exports, so the audio files and captions can't
// drift apart. `tts` carries ElevenLabs audio tags; `text` is the caption.
// Dad's late takes use [pause], never slurring or garbling (handoff rule).

export const VOICES = {
  dad:    { name: 'Dad', desc: 'Late seventies, soft, slightly hoarse, warm, slow, sometimes amused at himself' },
  dad40:  { name: 'Dad', desc: 'About forty, warm baritone, playful, tender at bedtime' },
  dad65:  { name: 'Dad', desc: 'Mid-sixties, steady and slightly formal' },
  mum:    { name: 'Mum', desc: 'Mid-thirties, warm, wry, teasing' },
  kid8:   { name: 'You, age 8', desc: 'A bright shy child' },
  kid11:  { name: 'You, age 11', desc: 'A small tired child trying to be brave' },
  teen14: { name: 'You, age 14', desc: 'Embarrassed and sharp, not cruel' },
  you:    { name: 'You', desc: 'Adult, warm and tired, gender-neutral' },
  dana:   { name: 'Dana', desc: 'Forties, professional and kind, calm night-shift voice' },
};

const L = (who, text, extra = {}) => ({ who, text, tts: text, ...extra });

export const LINES = {
  // answering machine
  dana_msg: L('dana', "Hi, it's Dana from Elm Court, just confirming we'll be with you around nine tomorrow. No need to have everything packed, we can sort the rest together. And if he's unsettled tonight, that's normal. You're doing fine. The night line is on the sticker by the phone.", { fx: 'phone', tts: "[warm, a little tired] Hi, it's Dana from Elm Court. [small breath] Just confirming we'll be with you around nine tomorrow. [gently] No need to have everything packed, we can sort the rest together. [pause] And if he's unsettled tonight... [softly] that's normal. [warmly] You're doing fine. [pause] The night line is on the sticker by the phone." }),
  his_msg: L('dad65', "Hello, you've reached this number.", { fx: 'phone' }),
  mum_msg: L('mum', "You've reached us. Is it recording? We're out, or ignoring you. Leave something nice.", { fx: 'phone', tts: "You've reached us. [laughs] Is it recording? We're out, or ignoring you. Leave something nice." }),

  // age 8
  a8_right: L('dad40', 'Right. Five notes. Just five. Watch my hand.'),
  a8_now: L('dad40', 'Now you.'),
  a8_like: L('kid8', "Like this? That's wrong."),
  a8_yours: L('dad40', "It's not wrong. It's yours. Your mum's tune, your five notes.", { tts: "[laughs softly] It's not wrong. It's yours. Your mum's tune, your five notes." }),
  a8_mum: L('mum', 'Is that the same five notes again? I can hear it from here.', { fx: 'wall' }),
  a8_rest: L('kid8', 'Dad? Will you sing the rest?'),
  a8_later: L('dad40', "Not tonight. It's the second verse. It's for later.", { tts: "Not tonight. [pause] It's the second verse. [short soft chuckle] It's for later." }),

  // the music box
  box_teeth: L('mum', 'Twenty-five little teeth. One for every note. Your dad picked them out himself, if you can believe it. He sat up one whole evening with a tuning fork.'),
  box_where: L('kid8', "Where's the rest?"),
  box_keeps: L('mum', "That's your dad's. He keeps it."),

  // 10 PM, through the monitor
  isthatyou: L('dad', 'What was that? Was that you, Ruth? No. No. Where is she?', { fx: 'monitor', tts: 'What was that? [pause] Was that you, Ruth? [pause] No. No. [sighs] Where is she?' }),
  mine: L('dad', "You're the... You're mine. That I know.", { fx: 'monitor', tts: "You're the... [long pause] You're mine. [warmly] That I know." }),
  lid: L('dad', 'Did you put the... the thing on. The, for the tea. The lid. Never mind. Never mind.', { fx: 'monitor', tts: 'Did you put the... [pause] the thing on. The, for the tea. The lid. [pause] Never mind. [warmly] Never mind.' }),

  // age 11
  a11_cant: L('dad40', "I can't. I can't get through it.", { tts: "[quietly] I can't. [holding in sobs] I can't get through it." }),
  // a frightened kid begging his dad to hold it together, not a polite request
  a11_try: L('kid11', 'Please. Please, try again.', { tts: '[scared, begging, voice cracking, on the edge of tears] Please. [desperate, faster] Please— [breath hitches] try again.' }),
  a11_alright: L('dad40', '...Alright.', { tts: '[shaky breath while holding in tears] Alright.' }),
  a11_sings: L('dad40', '(he sings it, catching on the third line)', { tts: '[sings the lullaby softly, voice thick with tears] Mmm-hmm-mm, hmm-hmm, mmm-hmm-hmm-mm-mm. [a sob catches in it] [hums on, faltering] Mmm-hmm-mm, hmm-hmm, mmm-hmm-hmm. [voice breaks, stops]' }),

  // two weeks ago
  rug: L('you', "I'll fix the rug tomorrow.", { fx: 'muffled', tts: "[tired, distracted, speaking into a phone] [pause] I'll fix the rug tomorrow. [long sigh]" }),
  down: L('dad', 'Oh! I fell. I fell? Where… am I?', { fx: 'wall', tts: "[calm, a little confused] Oh! [pause] I fell. [pause] I fell? [small chuckle] Where… am I?" }),

  // age 14
  teen: L('teen14', 'Dad. Can you not? Just, stop. Please.', { tts: '[sighs] Dad. Can you not? Just, stop. Please.' }),
  a14_love: L('dad40', 'Alright, love.', { tts: '[gently] Alright, love.' }),
  a14_alright: L('dad40', 'Alright.', { tts: '[quietly] Alright.' }),

  // the reframe and after
  second: L('dad', 'Second verse. You never let me get to the second verse.', { fx: 'monitor', tts: 'Second verse. [pause] You never let me get to the second verse.' }),
  startled: L('dad', "Who's that? Who's there? Turn it down, love. It's... it's loud.", { fx: 'wall', tts: "Who's that? Who's there? [breathes] Turn it down, love. It's... [pause] it's loud." }),
  echo: L('teen14', 'Can you not? Just, stop. Please.', { fx: 'monitor' }),
  ruth: L('dad', 'Ruth. There you are.', { tts: '[relieved, tender] Ruth. [pause] There you are.' }),
  here: L('you', '...Here.'),
  you_askname: L('you', 'Dad? Do you remember my name?', { tts: '[lightly, carefully] Dad? [pause] Do you remember my name?' }),
  you_itsme: L('you', "It's me, Dad.", { tts: "[gently] It's me, Dad." }),
  you_bitofboth: L('you', 'A bit of both.', { tts: '[quietly] A bit of both.' }),
  alright_now: L('dad', 'Alright, love.', { fx: 'monitor', tts: '[very quietly] Alright, love.' }),
  verse2a: L('dad', 'Leave the door a little open, leave the lamp a little low.', { fx: 'wall', sung: true, tts: '[sings softly] Leave the door a little open, leave the lamp a little low.' }),
  verse2b: L('dad', "If you wake and can't find me, hum, and I will know.", { fx: 'wall', sung: true, tts: "[sings softly] If you wake and can't find me, hum, and I will know." }),
  sorry: L('you', "I'm sorry, Dad.", { tts: "[quietly] I'm sorry, Dad." }),
  singit: L('you', 'Sing it.', { tts: '[softly] Sing it.' }),
  you_know: L('you', '...know.', { tts: "[sings softly, one low held note, unsteady and warm] ...know." }),
  finishit: L('you', 'Finish it.', { tts: '[steadily] Finish it.' }),

  // the name in the static: one faint syllable, played with `quiet` so no caption
  name_syllable: L('dad', 'Ah.', { fx: 'monitor', tts: '[softly, almost inaudible] Ah.' }),

  // the landline
  // Dana is kind and she is the one taking him: warm, unhurried, tired at 1 AM,
  // careful never to sound like she's winning
  dana_pickup: L('dana', "Elm Court, night line. It's Dana.", { fx: 'phone', tts: "[clears throat softly, a little sleepy] Elm Court, night line. [small breath, warmer] It's Dana." }),
  dana_who: L('dana', 'Hi. Is it him, or is it you?', { fx: 'phone', tts: '[gently] Hi. [pause] Is it him... [softly] or is it you?' }),
  dana_honest: L('dana', "That's honest. Okay. What do you need? I can talk you through the next hour. Or I can come now.", { fx: 'phone', tts: "[a soft, understanding exhale] That's honest. [pause] Okay. [warmly] What do you need? [pause] I can talk you through the next hour. [carefully] Or I can come now." }),
  dana_advice: L('dana', "Keep the lights low and the radio off. Sit near the door if he knows your voice. You don't have to say anything clever.", { fx: 'phone', tts: "[calm, unhurried] Keep the lights low, and the radio off. [pause] Sit near the door, if he knows your voice. [gently, with a small smile] You don't have to say anything clever." }),
  dana_come: L('dana', "Of course. We'll come now. Don't worry about packing.", { fx: 'phone', tts: "[softly, without any judgement] Of course. [pause] We'll come now. [reassuring, a little sad] Don't worry about packing." }),
  dana_help: L('dana', "Easy now. Mind the step.", { tts: "[gently, practised, close] Easy now. [pause] Mind the step." }),
  dana_thanks: L('dana', "Thank you for tonight. I hope you're doing fine. Make sure to visit him often!", { tts: "[warm, a little tired, quiet] Thank you for tonight. [pause] I hope you're doing fine. [pause, brighter, kind] Make sure to visit him often!" }),
  dana_door: L('dana', "Hello, love. It's Dana. We've come to keep you company.", { fx: 'wall', tts: "[quietly, kindly, close to a door] Hello, love. [pause] It's Dana. [gently] We've come to keep you company." }),
};

export const MESSAGES = {
  mum: { label: "Mum's greeting", line: 'mum_msg', note: 'Her laugh, and the pause where she asks if it is recording.' },
  his: { label: 'His own old greeting', line: 'his_msg', note: 'Ten years old, clear and steady. You keep the worn copy you dubbed from it.' },
  dana: { label: "Dana's voicemail", line: 'dana_msg', note: 'It holds the night-line number. You tell yourself you will remember it.' },
};

export const BLAME = {
  me: { label: 'Me', tail: 'You hear a marker cap click.' },
  rug: { label: 'The rug', tail: "The curled corner of the rug is the last thing on the screen." },
  tablet: { label: 'The new tablet', tail: 'Dana writes "review with GP" on the form.' },
  none: { label: 'No one', tail: 'The whiteboard has been wiped clean.' },
};
