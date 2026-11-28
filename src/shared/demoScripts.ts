// The lines a demoer reads aloud, per language mix. The speaker-box clips in public/demo/audio say exactly these.
// All clips were made with ElevenLabs eleven_v3 (female doctor voices; Tamil: Meera for Dr. Priya, Mangai for Lakshmi)
// Mandarin: Jill (V3z1DARAbkkTVEx5lmEl) for the doctor, Hua Feng (rtRocV7drsrJFSQPxlD3) for Mdm Tan;
// all transcribed with Scribe v2 into scripts/fixtures/transcripts.

export type ScriptLang = 'ta' | 'hi' | 'zh';

export interface DemoScript {
  lang: ScriptLang;
  /** Label in the language switcher, written in its own script. */
  label: string;
  /** Scribe language code sent to /api/stt. */
  sttLang: 'tam' | 'hin' | 'zho';
  patient: { name: string; age: number; conditions: string };
  doctor: string;
  question: string;
  reply: string;
  clips: { doctor: string; question: string; reply: string };
}

export const DEMO_SCRIPTS: Record<ScriptLang, DemoScript> = {
  ta: {
    lang: 'ta',
    label: 'தமிழ் + English',
    sttLang: 'tam',
    patient: { name: 'Lakshmi', age: 68, conditions: 'BP · Sugar' },
    doctor:
      'சரி அம்மா, இந்த BP tablet Amlodipine five காலையில ஒண்ணு, Metformin five hundred night-ல சாப்பிட்டுட்டு அப்புறம் ஒண்ணு எடுத்துக்கணும். ஒரு மாசத்துக்கு. அதுக்கப்புறம் sugar test next week-க்கு எடுத்துக்கணும்.',
    question: 'Night tablet சாப்பாட்டுக்கு முன்னாடியா இல்லை அப்புறமா?',
    reply: 'இந்த tablet சாப்பிட்டேன் nightக்கு. ஆனா கொஞ்சம் தலை சுத்துது.',
    clips: { doctor: 'doctor-wrapup-ta', question: 'patient-question-ta', reply: 'patient-reply-ta' },
  },
  hi: {
    lang: 'hi',
    label: 'हिन्दी + English',
    sttLang: 'hin',
    patient: { name: 'Sharma ji', age: 62, conditions: 'BP · Sugar' },
    doctor:
      'ठीक है Sharma ji, ये BP की tablet Amlodipine five सुबह एक। Metformin five hundred रात को खाने के बाद एक, एक महीने तक। Sugar test next week करवा लीजिए।',
    question: 'Night वाली tablet खाने से पहले लेनी है या बाद में?',
    reply: 'Tablet रात को ले ली, पर थोड़ा चक्कर आ रहा है।',
    clips: { doctor: 'doctor-wrapup-hi', question: 'patient-question-hi', reply: 'patient-reply-hi' },
  },
  zh: {
    lang: 'zh',
    label: '中文 + English',
    sttLang: 'zho',
    patient: { name: 'Mdm Tan', age: 70, conditions: 'BP · Sugar' },
    doctor:
      '好，Mdm Tan，这个 BP tablet Amlodipine five 早上吃一粒。Metformin five hundred 晚上饭后吃一粒，吃一个月。Sugar test next week 去做一下。',
    question: 'Night tablet 饭前还是饭后吃？',
    reply: '晚上的 tablet 我吃了，可是有点头晕。',
    clips: { doctor: 'doctor-wrapup-zh', question: 'patient-question-zh', reply: 'patient-reply-zh' },
  },
};
