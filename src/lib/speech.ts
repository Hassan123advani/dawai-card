/** Reads a dose aloud. Uses an Urdu voice when the phone has one, otherwise the English sentence. */
export const canSpeak = () => 'speechSynthesis' in window;

const voices = () => (canSpeak() ? speechSynthesis.getVoices() : []);

/** Voices load late in some browsers. Asking once at start-up makes them ready for the first tap. */
if (typeof window !== 'undefined' && canSpeak()) voices();

export function speak(urdu: string, english: string): 'ur' | 'en' | null {
  if (!canSpeak()) return null;
  speechSynthesis.cancel();
  const urduVoice = voices().find((v) => v.lang.toLowerCase().startsWith('ur'));
  const say = new SpeechSynthesisUtterance(urduVoice ? urdu : english);
  if (urduVoice) say.voice = urduVoice;
  say.lang = urduVoice ? urduVoice.lang : 'en-GB';
  say.rate = 0.88;
  speechSynthesis.speak(say);
  return urduVoice ? 'ur' : 'en';
}
