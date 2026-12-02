// The coach's voice: prerecorded clips in public/audio/ (made once by scripts/generate-voice.mjs), played in order.
// One shared <audio> element is used for everything: iOS only lets an element play from a timer after a tap has
// started it once, and unlike Web Audio it is not silenced by the ringer switch.
import { asset } from './cx';
import { store } from './store';

/** Set at build time when the clips exist; without them the app falls back to plain beeps. */
export const VOICE_READY = process.env.NEXT_PUBLIC_VOICE === '1';

let el: HTMLAudioElement | null = null;
let busy = false;
let announced = ''; // last exercise announced, so reopening the workout screen doesn't repeat it
const queue: string[] = [];

/** True when spoken cues should play (clips built, sounds on, coach on). */
export const coachOn = () => {
  const st = store.get()?.settings;
  return VOICE_READY && !!st?.sound && !!st.coach;
};

function next() {
  busy = false;
  const id = queue.shift();
  if (!id || !el) return;
  busy = true;
  el.src = asset(`/audio/${id}.mp3`);
  el.play().catch(next); // a missing or blocked clip must not stall the ones after it
}

/** Call from a tap. Starts the shared element once (muted) so later cues can play on their own. */
export function unlockVoice() {
  if (el || !VOICE_READY) return;
  el = new Audio();
  el.preload = 'auto';
  el.addEventListener('ended', next);
  el.addEventListener('error', next);
  // Briefly lower other audio (music) instead of stopping it, where the browser lets a page ask for that.
  try { (navigator as unknown as { audioSession?: { type: string } }).audioSession!.type = 'transient'; } catch {}
  // Hold the queue until the muted warm-up is over, or the first real cue would be played silently.
  const a = el, ready = () => { a.pause(); a.muted = false; next(); };
  busy = true;
  a.muted = true;
  a.src = asset('/audio/c1.mp3');
  a.play().then(ready, ready);
}

/** Queue clips to be spoken one after another. Returns false when the coach is off (caller may beep instead). */
export function say(...ids: string[]) {
  if (!coachOn() || !el) return false;
  queue.push(...ids);
  if (!busy) next();
  return true;
}

/** Speak right now, dropping whatever was waiting: for countdown numbers, which must land on their second. */
export function sayNow(id: string) {
  if (!coachOn() || !el) return false;
  queue.length = 0;
  queue.push(id);
  next();
  return true;
}

/** "Sıradaki hareket: …", once per exercise per workout. */
export function announceExercise(workoutId: string, exId: string) {
  const key = `${workoutId}:${exId}`;
  if (key === announced) return;
  announced = key;
  say(`ex-${exId}`);
}
