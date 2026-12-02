// Generates the coach's voice clips with ElevenLabs, once, into public/audio/. The app only ever plays these files:
// no key and no network call ships with it.
//
//   ELEVENLABS_API_KEY=…  node scripts/generate-voice.mjs --list            # show the voices on the account
//   ELEVENLABS_API_KEY=…  ELEVENLABS_VOICE_ID=…  node scripts/generate-voice.mjs   # generate the missing clips
//   … --force                                                                # regenerate all of them
//
// Texts live in scripts/voice-clips.json (id → sentence). Add a line there, run this again, and play it with say('id').
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const API = 'https://api.elevenlabs.io/v1';
const key = process.env.ELEVENLABS_API_KEY;
const voice = process.env.ELEVENLABS_VOICE_ID;
const model = process.env.ELEVENLABS_MODEL || 'eleven_v4';
const lang = process.env.ELEVENLABS_LANG || 'tr';
const args = process.argv.slice(2);

if (!key) {
  console.error('ELEVENLABS_API_KEY is not set.');
  process.exit(1);
}
const headers = { 'xi-api-key': key, 'content-type': 'application/json' };

if (args.includes('--list')) {
  const res = await fetch(`${API}/voices`, { headers });
  if (!res.ok) throw new Error(`voices: ${res.status} ${await res.text()}`);
  for (const v of (await res.json()).voices) {
    console.log(`${v.voice_id}  ${v.name}  [${v.category}]  ${Object.values(v.labels || {}).join(', ')}`);
  }
  process.exit(0);
}
if (!voice) {
  console.error('ELEVENLABS_VOICE_ID is not set. Run with --list to see the voices on the account.');
  process.exit(1);
}

const clips = JSON.parse(readFileSync('scripts/voice-clips.json', 'utf8'));
mkdirSync('public/audio', { recursive: true });
let made = 0;
for (const [id, text] of Object.entries(clips)) {
  const file = `public/audio/${id}.mp3`;
  if (existsSync(file) && !args.includes('--force')) continue;
  const res = await fetch(`${API}/text-to-speech/${voice}?output_format=mp3_44100_64`, {
    method: 'POST',
    headers,
    // fixed seed: regenerating a clip gives the same read
    body: JSON.stringify({ text, model_id: model, language_code: lang, seed: 7 }),
  });
  if (!res.ok) throw new Error(`${id}: ${res.status} ${await res.text()}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  console.log(`✓ ${id}  "${text}"`);
  made++;
}
console.log(made ? `${made} clip(s) written to public/audio/` : 'Nothing to do: every clip already exists (use --force to redo).');
