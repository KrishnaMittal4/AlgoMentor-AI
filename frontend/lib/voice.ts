// ============================================================
// AlgoMentor AI — Voice Narration Engine
// Uses browser SpeechSynthesis API — no paid API needed.
// ============================================================

export type NarrationLanguage = 'english' | 'hinglish';
export type TeachingTone = 'mentor' | 'interviewer' | 'cram';

interface VoiceState {
  enabled: boolean;
  language: NarrationLanguage;
  rate: number;       // 0.5 to 2.0
  speaking: boolean;
  selectedVoiceURI: string | null;
  teachingTone: TeachingTone;
  currentUtterance: SpeechSynthesisUtterance | null;
}

const VOICE_PREF_KEY = 'algomentor_voice_uri';
const TONE_PREF_KEY = 'algomentor_teaching_tone';

const state: VoiceState = {
  enabled: true,
  language: 'english',
  rate: 1.0,
  speaking: false,
  selectedVoiceURI: typeof window !== 'undefined' ? localStorage.getItem(VOICE_PREF_KEY) : null,
  teachingTone: (typeof window !== 'undefined' ? (localStorage.getItem(TONE_PREF_KEY) as TeachingTone) : null) || 'mentor',
  currentUtterance: null,
};

// Bumped on every cancel so in-flight async narration knows it was interrupted.
let generation = 0;

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  return [...voices].sort((a, b) => {
    const score = (v: SpeechSynthesisVoice) =>
      (v.lang.startsWith('en') ? 4 : v.lang.startsWith('hi') ? 2 : 0) +
      (/Natural|Google|Microsoft/i.test(v.name) ? 2 : 0);
    return score(b) - score(a);
  });
}

export function setSelectedVoice(voiceURI: string | null) {
  state.selectedVoiceURI = voiceURI;
  if (typeof window !== 'undefined') {
    if (voiceURI) localStorage.setItem(VOICE_PREF_KEY, voiceURI);
    else localStorage.removeItem(VOICE_PREF_KEY);
  }
}

export function getSelectedVoiceURI(): string | null {
  return state.selectedVoiceURI;
}

export function setTeachingTone(tone: TeachingTone) {
  state.teachingTone = tone;
  if (typeof window !== 'undefined') localStorage.setItem(TONE_PREF_KEY, tone);
}

export function getTeachingTone(): TeachingTone {
  return state.teachingTone;
}

function pickVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;
  if (state.selectedVoiceURI) {
    const chosen = voices.find(v => v.voiceURI === state.selectedVoiceURI);
    if (chosen) return chosen;
  }
  return (
    voices.find(v => v.lang.startsWith('en') && /Natural|Google/i.test(v.name)) ||
    voices.find(v => v.lang.startsWith('en')) ||
    voices[0]
  );
}

export function testVoice(sample?: string) {
  const text =
    sample ||
    (state.language === 'hinglish'
      ? 'Namaste! Main aapka AlgoMentor teacher hoon. Chaliye algorithm step by step samajhte hain.'
      : 'Hello! I am your AlgoMentor teacher. Let us trace this algorithm step by step.');
  speakText(text);
}

/** Rough speaking time in ms (used as a fallback when onend never fires). */
export function estimateSpeechMs(text: string, rate: number = state.rate): number {
  return Math.round((text.length * 65) / Math.max(0.5, rate));
}

export function isVoiceSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function setVoiceEnabled(enabled: boolean) {
  state.enabled = enabled;
  if (!enabled) cancelNarration();
}

export function setVoiceLanguage(lang: NarrationLanguage) {
  state.language = lang;
}

export function setVoiceRate(rate: number) {
  state.rate = Math.max(0.5, Math.min(2.0, rate));
}

export function getVoiceState() {
  return { ...state };
}

export function cancelNarration() {
  generation++;
  if (!isVoiceSupported()) return;
  window.speechSynthesis.cancel();
  state.speaking = false;
  state.currentUtterance = null;
}

export function pauseNarration() {
  if (!isVoiceSupported()) return;
  window.speechSynthesis.pause();
}

export function resumeNarration() {
  if (!isVoiceSupported()) return;
  window.speechSynthesis.resume();
}

export function speak(
  narration: { english: string; hinglish: string } | undefined,
  onEnd?: () => void
): void {
  if (!isVoiceSupported() || !state.enabled || !narration) return;

  // Cancel any in-progress speech
  cancelNarration();

  const text = state.language === 'hinglish' ? narration.hinglish : narration.english;
  if (!text) return;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = state.rate;
  utterance.pitch = 1.0;
  utterance.volume = 1.0;

  const voice = pickVoice();
  if (voice) utterance.voice = voice;

  utterance.onstart = () => { state.speaking = true; };
  utterance.onend = () => {
    state.speaking = false;
    state.currentUtterance = null;
    onEnd?.();
  };
  utterance.onerror = () => {
    state.speaking = false;
    state.currentUtterance = null;
  };

  state.currentUtterance = utterance;
  window.speechSynthesis.speak(utterance);
}

export function speakText(text: string, onEnd?: () => void): void {
  if (!isVoiceSupported() || !text.trim()) return;
  cancelNarration();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = state.rate;
  utterance.pitch = 1.0;
  utterance.volume = 1.0;

  const textVoice = pickVoice();
  if (textVoice) utterance.voice = textVoice;

  utterance.onstart = () => { state.speaking = true; };
  utterance.onend = () => {
    state.speaking = false;
    state.currentUtterance = null;
    onEnd?.();
  };
  utterance.onerror = () => {
    state.speaking = false;
    state.currentUtterance = null;
  };

  state.currentUtterance = utterance;
  window.speechSynthesis.speak(utterance);
}

// Splits text into sentence-sized chunks. Chrome silently stops long
// utterances (~15s), so we speak sentence by sentence instead.
function chunkText(text: string): string[] {
  const parts = text.match(/[^.!?\n]+[.!?]*/g) || [text];
  return parts.map(p => p.trim()).filter(Boolean);
}

/**
 * Speaks the narration and resolves when it has FINISHED.
 * Resolves true if it finished naturally, false if it was cancelled,
 * interrupted, or voice is unavailable/disabled.
 * Used by the Teacher-mode player so the next animation step only starts
 * after the explanation is done.
 */
export function speakAsync(
  narration: { english: string; hinglish: string } | string | undefined
): Promise<boolean> {
  if (!isVoiceSupported() || !state.enabled || !narration) return Promise.resolve(false);

  const text =
    typeof narration === 'string'
      ? narration
      : state.language === 'hinglish' ? narration.hinglish : narration.english;
  if (!text || !text.trim()) return Promise.resolve(false);

  cancelNarration();
  const myGen = generation;
  const chunks = chunkText(text);
  const voice = pickVoice();

  return new Promise<boolean>(resolve => {
    let i = 0;

    const next = () => {
      if (myGen !== generation) { resolve(false); return; }
      if (i >= chunks.length) {
        state.speaking = false;
        state.currentUtterance = null;
        resolve(true);
        return;
      }

      const chunk = chunks[i++];
      const u = new SpeechSynthesisUtterance(chunk);
      u.rate = state.rate;
      u.pitch = 1.0;
      u.volume = 1.0;
      if (voice) u.voice = voice;

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(safety);
        next();
      };
      // Safety net: some browsers never fire onend.
      const safety = setTimeout(finish, estimateSpeechMs(chunk, state.rate) + 3000);

      u.onstart = () => { state.speaking = true; };
      u.onend = finish;
      u.onerror = finish; // next() checks the generation, so cancel => resolve(false)

      state.currentUtterance = u;
      window.speechSynthesis.speak(u);
    };

    next();
  });
}