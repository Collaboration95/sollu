// Follow-up agent logic (pure, no I/O, no TTS).
// Multilingual reminders and check-in classification (Tamil, Hindi, Mandarin Chinese, English),
// including mixed taken + problem replies and 108 emergency detection.

import { isEmergencyText } from './answers';
import type { DoseEvent, FollowUpResult, Lang, Patient, Plan, Timing } from './types';

export const TIMING_MIN: Record<Timing, number> = { morning: 8 * 60, afternoon: 13 * 60, night: 21 * 60 };

export interface RichFollowUpResult extends FollowUpResult {
  /** True when the patient stated they took the dose (including mixed taken + problem). */
  tookDose?: boolean;
  /** True when the patient reported a symptom/problem. */
  hasProblem?: boolean;
  /** All detected intents (e.g. ['taken', 'problem'] for "சாப்டேன், ஆனா கொஞ்சம் தலை சுத்துது"). */
  intents?: Array<'taken' | 'not_yet' | 'skipped' | 'problem'>;
  /** Severity for UI styling and doctor triage. */
  severity?: 'none' | 'flag' | 'emergency';
  /** True for 108 red-flag symptoms (chest pain, breathing difficulty, unconsciousness). */
  emergency?: boolean;
  /** Short English label for the reported symptom (for doctor flag card). */
  symptom?: string;
}

/** Dose events for up to the next 3 days, starting after the visit time on day 0. */
export function buildDoseSchedule(plan: Plan, visitAt: number): DoseEvent[] {
  const out: DoseEvent[] = [];
  for (let day = 0; day < 3; day++) {
    for (const m of plan.medicines) {
      if (m.durationDays != null && m.durationDays > 0 && day >= m.durationDays) continue;
      for (const t of m.timing) {
        const at = day * 1440 + TIMING_MIN[t];
        if (at <= visitAt) continue;
        out.push({
          id: `${m.id}_${day}_${t}`,
          medicineId: m.id,
          medicineName: m.name,
          day,
          timing: t,
          at,
          status: 'upcoming',
        });
      }
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/**
 * Check-in reminder prompt in Tamil, Hindi, or simplified Chinese.
 * Matches DESIGN.md P3 format:
 *   "☾ Night tablet நேரம் · Metformin · சாப்பாட்டுக்கு அப்புறம் · சாப்டீங்களா?"
 */
export function reminderText(dose: DoseEvent, patient: Patient, plan: Plan | null): string {
  const med = plan?.medicines.find((m) => m.id === dose.medicineId || m.name === dose.medicineName);
  const lang = patient?.lang;

  if (lang === 'zh') {
    const slot: Record<Timing, string> = {
      morning: '☀ 早上 tablet 时间',
      afternoon: '◐ 中午 tablet 时间',
      night: '☾ Night tablet 时间',
    };
    const parts = [slot[dose.timing], dose.medicineName];
    if (med?.food === 'before') parts.push('饭前');
    else if (med?.food === 'after') parts.push('饭后');
    parts.push('吃了吗？');
    return parts.join(' · ');
  }

  if (lang === 'hi') {
    const slot: Record<Timing, string> = {
      morning: '☀ सुबह tablet का समय',
      afternoon: '◐ दोपहर tablet का समय',
      night: '☾ रात tablet का समय',
    };
    const parts = [slot[dose.timing], dose.medicineName];
    if (med?.food === 'before') parts.push('खाने से पहले');
    else if (med?.food === 'after') parts.push('खाने के बाद');
    parts.push('ले ली क्या?');
    return parts.join(' · ');
  }

  const slot: Record<Timing, string> = {
    morning: '☀ காலை tablet நேரம்',
    afternoon: '◐ மதியம் tablet நேரம்',
    night: '☾ Night tablet நேரம்',
  };
  const parts = [slot[dose.timing], dose.medicineName];
  if (med?.food === 'before') parts.push('சாப்பாட்டுக்கு முன்னாடி');
  else if (med?.food === 'after') parts.push('சாப்பாட்டுக்கு அப்புறம்');
  parts.push('சாப்டீங்களா?');
  return parts.join(' · ');
}

// ============================================================================
// Follow-up reply classifier (Tamil, Hindi, Mandarin Chinese, English)
// ============================================================================

type ReplyLang = 'ta' | 'hi' | 'zh';

const TAMIL_RE = /[\u0B80-\u0BFF]/;
const DEVANAGARI_RE = /[\u0900-\u097F]/;
const CHINESE_RE = /[\u3400-\u9fff]/;

function detectReplyLang(text: string, hint?: Lang): ReplyLang {
  if (DEVANAGARI_RE.test(text)) return 'hi';
  if (CHINESE_RE.test(text)) return 'zh';
  if (TAMIL_RE.test(text)) return 'ta';
  if (hint === 'hi' || hint === 'zh' || hint === 'ta') return hint;
  return 'ta';
}

const SYMPTOM_PATTERNS: Array<{ label: string; ta: string; hi: string; zh: string; re: RegExp }> = [
  {
    label: 'chest pain',
    ta: 'நெஞ்சு வலி',
    hi: 'सीने में दर्द',
    zh: '胸口痛',
    re: /நெஞ்சு\s*(?:வலி|வலிக்கிது|இறுக்குது|அழுத்துது)|nenju\s*vali|chest\s*(?:pain|tight)|胸口\s*(?:痛|疼|闷)|胸痛|सीने\s*में\s*(?:दर्द|जकड़न|भारीपन)|छाती\s*में\s*दर्द|seene\s*mein\s*dard/i,
  },
  {
    label: 'breathing difficulty',
    ta: 'மூச்சு விட கஷ்டம்',
    hi: 'सांस लेने में दिक्कत',
    zh: '呼吸困难',
    re: /மூச்சு\s*(?:விட\s*கஷ்டம்|திணறல்|முட்டுது|வரல)|moochu\s*(?:vida|thinaral|muttudhu)|can'?t\s*breathe|breathless|breathing\s*(?:problem|hard|difficulty)|呼吸困难|喘不过气|透不过气|सा[ंँ]स\s*(?:फूल|लेने\s*में\s*(?:दिक्कत|तकलीफ|परेशानी)|नहीं\s*आ)|दम\s*घुट|saans\s*phool/i,
  },
  {
    label: 'fainting / unconsciousness',
    ta: 'மயக்கம்',
    hi: 'बेहोशी',
    zh: '晕倒',
    re: /மயக்கம்|மயங்கி|சுயநினைவு\s*இல்ல|mayakkam|mayangi|faint|unconscious|晕倒|昏倒|昏过去|不省人事|बेहोश|बेहोशी|मूर्छित|behosh/i,
  },
  {
    label: 'dizziness',
    ta: 'தலை சுத்துது',
    hi: 'चक्कर आना',
    zh: '头晕',
    re: /தல(?:ை)?\s*(?:சுத்துது|சுத்தல்|சுற்றுது|சுத்துற\s*மாதிரி)|thala(?:i)?\s*(?:suththudhu|suthudhu|suthal)|dizzy|dizziness|giddy|spinning|头晕|头昏|晕眩|चक्कर|सिर\s*घूम|सर\s*घूम|chakkar/i,
  },
  {
    label: 'vomiting',
    ta: 'வாந்தி',
    hi: 'उल्टी',
    zh: '呕吐',
    re: /வாந்தி|குமட்டல்|vaanthi|vomit|vomiting|nausea|呕吐|想吐|恶心|उल्टी|उलटी|जी\s*मिचला|मतली|ulti/i,
  },
  {
    label: 'stomach pain',
    ta: 'வயிறு வலி',
    hi: 'पेट दर्द',
    zh: '肚子痛',
    re: /வயி(?:று|ற்று)\s*(?:வலி|எரிச்சல்)|vayiru\s*vali|stomach\s*(?:pain|ache|upset)|肚子\s*(?:痛|疼)|胃痛|पेट\s*(?:में\s*)?(?:दर्द|जलन|खराब)|pet\s*dard/i,
  },
  {
    label: 'headache',
    ta: 'தலைவலி',
    hi: 'सिर दर्द',
    zh: '头痛',
    re: /தல(?:ை)?\s*வலி|headache|头痛|头疼|सिर\s*(?:में\s*)?दर्द|सर\s*(?:में\s*)?दर्द|sir\s*dard/i,
  },
  {
    label: 'rash / itching',
    ta: 'அரிப்பு / தடிப்பு',
    hi: 'खुजली / दाने',
    zh: '痒 / 红疹',
    re: /அரிப்பு|தடிப்பு|வீக்கம்|arippu|rash|itch|itching|swelling|痒|红疹|肿|खुजली|दाने|चकत्ते|सूजन|khujli/i,
  },
  {
    label: 'unwell',
    ta: 'உடம்பு சரியில்ல',
    hi: 'तबीयत खराब',
    zh: '不舒服',
    re: /சரியில்ல|சரி\s*இல்ல|உடம்பு\s*சரியில்ல|கஷ்டமா\s*இருக்கு|சோர்வா|படபடப்பு|sari\s*illa|sariyilla|not\s*feeling\s*well|unwell|problem|side\s*effect|不舒服|没力|तबीयत\s*(?:खराब|ठीक\s*नहीं)|कमज़ोरी|कमजोरी|घबराहट|tabiyat\s*kharab/i,
  },
];

// Negative "did not take" patterns checked BEFORE positive "taken" patterns
const NOT_TAKEN_RE =
  /சாப்பிடல|சாப்டல|சாப்ட்டல|போடல|எடுக்கல|இன்னும்\s*சாப்பிடல|saapdala|saappidala|podala|didn'?t\s*take|not\s*taken|haven'?t\s*taken|还没吃|没有吃|没吃|नहीं\s*(?:ली|लिया|खाई|खाया)|नही\s*(?:ली|लिया|खाई|खाया)|अभी\s*(?:तक\s*)?नहीं\s*(?:ली|खाई)|nahi\s*(?:li|liya|khai|khaya)|nahin\s*(?:li|khai)/i;

const TAKEN_RE =
  /சாப்டேன்|சாப்ட்டேன்|சாப்டுட்டேன்|சாப்பிட்டேன்|சாப்பிட்டுட்டேன்|சாப்டாச்சு|சாப்பிட்டாச்சு|சாப்பிட்டு\s*முடிச்சேன்|போட்டேன்|போட்டுட்டேன்|எடுத்துட்டேன்|எடுத்துக்கிட்டேன்|ஆச்சு|saapten|saappitten|saaptachu|saappittachu|potten|eduthutten|aachu|\b(?:taken|took|had\s*it|done|yes|yeah)\b|ஆமா|ஆமாம்|吃了|吃过了|已经吃|吃完药|ले\s*ली|ले\s*लिया|खा\s*ली|खा\s*लिया|दवा\s*ली|गोली\s*ली|हो\s*गया|हो\s*गई|हाँ|हां|le\s*li|le\s*liya|kha\s*li|kha\s*liya/i;

const NOT_YET_RE =
  /இன்னும்\s*இல்ல|இன்னும்\s*இல்லை|அப்புறம்|அப்பறம்|அப்புறமா|அப்பறமா|கொஞ்சம்\s*நேரம்\s*கழிச்சு|இப்ப\s*சாப்பிடுறேன்|இப்போ\s*போடுறேன்|பிறகு|innum\s*illa|apram|appuram|later|not\s*yet|will\s*take|soon|wait|等一下|待会|等会|迟一点|अभी\s*नहीं|बाद\s*में|थोड़ी\s*देर\s*(?:में|बाद)|अभी\s*(?:ले\s*रहा|ले\s*रही|खा\s*रहा|खा\s*रही|लूंगा|लूंगी)|abhi\s*nahi|baad\s*mein/i;

const SKIPPED_RE =
  /மறந்துட்டேன்|மறந்திட்டேன்|மறந்துட்டன்|மறந்து\s*போச்சு|மறந்துபோச்சு|விட்டுட்டேன்|தீர்ந்து\s*போச்சு|மாத்திரை\s*இல்ல|சாப்பிடல|சாப்டல|சாப்ட்டல|போடல|எடுக்கல|maranthuten|marandhutten|saapdala|saappidala|forgot|skipped|missed|ran\s*out|out\s*of|忘了|忘记|没吃|भूल\s*(?:गय|गई|गए)|छूट\s*गई|छोड़\s*दी|खत्म\s*हो\s*गई|ख़त्म\s*हो\s*गई|गोली\s*नहीं\s*है|नहीं\s*(?:ली|खाई)|bhool\s*gay|khatam\s*ho\s*gayi/i;

const RAN_OUT_RE =
  /தீர்ந்து\s*போச்சு|மாத்திரை\s*இல்ல|ran\s*out|finished|no\s*more\s*tablet|吃完了|没有药了|药没了|खत्म\s*हो\s*गई|ख़त्म\s*हो\s*गई|दवाई\s*खत्म|गोली\s*नहीं\s*है|khatam\s*ho\s*gayi/i;

/**
 * Classify a patient's spoken reply to a tablet check-in reminder.
 * Covers Tamil, Hindi, Mandarin Chinese, and English, including mixed taken + problem replies.
 */
export function classifyFollowUp(words: string, _dose?: Partial<DoseEvent>, langHint?: Lang): RichFollowUpResult {
  const text = words.trim();
  const lang = detectReplyLang(text, langHint);

  if (!text) {
    return {
      intent: 'unclear',
      reply:
        lang === 'zh'
          ? '听不清楚 Auntie，tablet 吃了吗？'
          : lang === 'hi'
            ? 'ठीक से सुनाई नहीं दिया, क्या आपने गोली ले ली?'
            : 'சரியா கேக்கல அம்மா, சாப்டீங்களா? இன்னொரு தடவை சொல்லுங்க.',
      escalate: false,
      severity: 'none',
    };
  }

  const emergency = isEmergencyText(text);
  const matchedSymptom = SYMPTOM_PATTERNS.find((s) => s.re.test(text));
  const hasProblem = emergency || !!matchedSymptom;
  const tookDose = !NOT_TAKEN_RE.test(text) && TAKEN_RE.test(text);
  const isNotYet = NOT_YET_RE.test(text);
  const isSkipped = SKIPPED_RE.test(text);

  // 1. Emergency symptom (108 + doctor flag)
  if (emergency) {
    const intents: Array<'taken' | 'problem'> = tookDose ? ['taken', 'problem'] : ['problem'];
    return {
      intent: 'problem',
      reply:
        lang === 'zh'
          ? '马上去 hospital · call 108。已经告诉 Dr. Priya 了。'
          : lang === 'hi'
            ? 'तुरंत अस्पताल जाएं · 108 पर call करें। Dr. Priya को सूचित कर दिया है।'
            : 'உடனே hospital-க்கு போங்க · 108-க்கு call பண்ணுங்க. Dr. Priya-க்கு சொல்லிட்டோம்.',
      escalate: true,
      tookDose,
      hasProblem: true,
      intents,
      severity: 'emergency',
      emergency: true,
      symptom: matchedSymptom?.label ?? 'emergency symptom',
    };
  }

  // 2. Mixed: patient TOOK the tablet AND reported a symptom
  if (tookDose && hasProblem) {
    return {
      intent: 'problem',
      reply:
        lang === 'zh'
          ? `谢谢 Auntie 吃了药。${matchedSymptom?.zh ?? '这个问题'}已经告诉 Dr. Priya 了。好好休息，不舒服就 call clinic。`
          : lang === 'hi'
            ? `गोली लेने के लिए धन्यवाद। ${matchedSymptom?.hi ?? 'इस समस्या'} के बारे में Dr. Priya को बता दिया है। आराम करें, तकलीफ बढ़े तो Clinic पर call करें।`
            : `சாப்டதுக்கு நன்றி அம்மா. ${matchedSymptom?.ta ?? 'பிரச்சனை'} பத்தி Dr. Priya-க்கு சொல்லிட்டோம். ஓய்வு எடுங்க, கஷ்டமா இருந்தா Clinic-க்கு call பண்ணுங்க.`,
      escalate: true,
      tookDose: true,
      hasProblem: true,
      intents: ['taken', 'problem'],
      severity: 'flag',
      emergency: false,
      symptom: matchedSymptom?.label ?? 'problem',
    };
  }

  // 3. Problem only (non-emergency)
  if (hasProblem) {
    return {
      intent: 'problem',
      reply:
        lang === 'zh'
          ? '已经告诉 Dr. Priya 了。好好休息，不舒服就 call clinic。'
          : lang === 'hi'
            ? 'Dr. Priya को बता दिया है। आराम करें, तकलीफ बढ़े तो Clinic पर call करें।'
            : 'Dr. Priya-க்கு சொல்லிட்டோம். ஓய்வு எடுங்க, கஷ்டமா இருந்தா Clinic-க்கு call பண்ணுங்க.',
      escalate: true,
      tookDose: false,
      hasProblem: true,
      intents: ['problem'],
      severity: 'flag',
      emergency: false,
      symptom: matchedSymptom?.label ?? 'problem',
    };
  }

  // 4. Pure taken
  if (tookDose) {
    return {
      intent: 'taken',
      reply: lang === 'zh' ? '谢谢 Auntie 🙏' : lang === 'hi' ? 'धन्यवाद 🙏' : 'நன்றி அம்மா 🙏',
      escalate: false,
      tookDose: true,
      hasProblem: false,
      intents: ['taken'],
      severity: 'none',
      emergency: false,
    };
  }

  // 5. Not yet (will take later → re-nudge in 30 min)
  if (isNotYet && !SKIPPED_RE.test(text.replace(/இன்னும்\s*சாப்பிடல|சாப்பிடல|अभी\s*नहीं\s*(?:ली|खाई)|नहीं\s*(?:ली|खाई)/g, ''))) {
    return {
      intent: 'not_yet',
      reply:
        lang === 'zh'
          ? '好的 Auntie，30 分钟后再提醒您。'
          : lang === 'hi'
            ? 'ठीक है, 30 मिनट में फिर याद दिलाएंगे।'
            : 'சரி அம்மா, 30 நிமிஷத்துல திரும்ப ஞாபகப்படுத்துறேன்.',
      escalate: false,
      tookDose: false,
      hasProblem: false,
      intents: ['not_yet'],
      severity: 'none',
      emergency: false,
    };
  }

  // 6. Skipped / forgot / ran out
  if (isSkipped) {
    const ranOut = RAN_OUT_RE.test(text);
    return {
      intent: 'skipped',
      reply: ranOut
        ? lang === 'zh'
          ? '药吃完了，已经告诉 Dr. Priya。请 call clinic。'
          : lang === 'hi'
            ? 'दवाई खत्म हो गई है, यह Dr. Priya को बता दिया है। Clinic पर call करें।'
            : 'மாத்திரை தீர்ந்து போச்சுன்னு Dr. Priya-க்கு சொல்லிட்டோம். Clinic-க்கு call பண்ணுங்க.'
        : lang === 'zh'
          ? '没关系 Auntie，下一次准时吃。'
          : lang === 'hi'
            ? 'कोई बात नहीं। अगली बार समय पर गोली ले लें।'
            : 'பரவாயில்ல அம்மா. அடுத்த வேளை நேரத்துக்கு சாப்பிடுங்க; சந்தேகம் இருந்தா Clinic-க்கு call பண்ணுங்க.',
      escalate: ranOut,
      tookDose: false,
      hasProblem: false,
      intents: ['skipped'],
      severity: ranOut ? 'flag' : 'none',
      emergency: false,
    };
  }

  // 7. Unclear
  return {
    intent: 'unclear',
    reply:
      lang === 'zh'
        ? '听不明白 Auntie，tablet 吃了吗？'
        : lang === 'hi'
          ? 'ठीक से सुनाई नहीं दिया, क्या आपने गोली ले ली?'
          : 'சரியா கேக்கல அம்மா, சாப்டீங்களா? இன்னொரு தடவை சொல்லுங்க.',
    escalate: false,
    tookDose: false,
    hasProblem: false,
    severity: 'none',
    emergency: false,
  };
}

// ============================================================================
// Optional Day 3 understanding check
// ============================================================================

function pickDay3Med(plan: Plan) {
  const meds = plan.medicines.filter((m) => m.status === 'confirmed');
  return meds.find((m) => m.timing.includes('night') && m.food !== 'any') ?? meds.find((m) => m.food !== 'any') ?? meds[0];
}

export function day3Question(plan: Plan): string {
  const m = pickDay3Med(plan);
  if (!m) return 'அம்மா, உங்க மாத்திரை எப்போ சாப்பிடணும்?';
  const slot = m.timing.includes('night') ? 'Night tablet' : m.timing.includes('morning') ? 'காலை tablet' : m.name;
  return `அம்மா, ஒரு சின்ன கேள்வி. ${slot} ${m.name} எப்போ சாப்பிடணும்? சாப்பாட்டுக்கு முன்னாடியா, அப்புறமா?`;
}

const UNDERSTAND_AFTER_RE = /அப்புறம்|அப்புறமா|பின்னாடி|பின்னாடியா|சாப்பிட்டுட்டு|சாப்பிட்ட|after|apram|pinnadi|饭后|后|बाद|baad/i;
const UNDERSTAND_BEFORE_RE = /முன்னாடி|முன்னாடியா|வெறும்\s*வயி|before|munnadi|verum|饭前|空腹|前|पहले|खाली\s*पेट|pehle/i;

export function checkUnderstanding(words: string, plan: Plan): { ok: boolean | null; reply: string } {
  const m = pickDay3Med(plan);
  if (!m || m.food === 'any') return { ok: true, reply: 'நன்றி அம்மா 🙏 சரியா சொன்னீங்க.' };
  const saidAfter = UNDERSTAND_AFTER_RE.test(words);
  const saidBefore = UNDERSTAND_BEFORE_RE.test(words);
  if (saidAfter === saidBefore) {
    return { ok: null, reply: 'சரியா புரியல அம்மா. சாப்பாட்டுக்கு முன்னாடியா, அப்புறமா?' };
  }
  const right = (m.food === 'after') === saidAfter;
  const when = m.food === 'after' ? 'சாப்பாட்டுக்கு அப்புறம்' : 'சாப்பாட்டுக்கு முன்னாடி';
  return right
    ? { ok: true, reply: `சரி அம்மா! ${m.name} — ${when}. நன்றி அம்மா 🙏` }
    : { ok: false, reply: `கொஞ்சம் மாத்தி சொல்லணும் அம்மா: ${m.name} — ${when} சாப்பிடணும். Dr. Priya-க்கு சொல்லிட்டோம்.` };
}
