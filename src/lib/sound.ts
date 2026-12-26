import { getState } from './state';

let audio: AudioContext | null = null;

function tone(freq: number, at: number, length: number, volume: number) {
  const a = audio!;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, a.currentTime + at);
  gain.gain.linearRampToValueAtTime(volume, a.currentTime + at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + at + length);
  osc.connect(gain).connect(a.destination);
  osc.start(a.currentTime + at);
  osc.stop(a.currentTime + at + length);
}

function play(notes: [number, number, number][], volume: number) {
  if (!getState().settings.sound) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
    for (const [f, at, len] of notes) tone(f, at, len, volume);
  } catch {
    /* no sound on this device; the message on screen is still there */
  }
}

/** The small click of a tablet leaving its strip. */
export const popSound = () =>
  play(
    [
      [660, 0, 0.07],
      [990, 0.05, 0.12],
    ],
    0.12,
  );

/** Two rising notes at the counter: a patient placed an order. */
export const orderSound = () =>
  play(
    [
      [587, 0, 0.16],
      [880, 0.16, 0.32],
    ],
    0.25,
  );

export const alarmSound = () =>
  play(
    [
      [784, 0, 0.35],
      [988, 0.4, 0.35],
      [784, 0.8, 0.35],
      [988, 1.2, 0.6],
    ],
    0.3,
  );
