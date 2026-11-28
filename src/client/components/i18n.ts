// Patient-facing strings, written as spoken: Tamil/Hindi/Chinese in their own script, English words in English.
import type { Food, Timing } from '../../shared/types';
import type { PatientLang } from './demoData';

export interface PatientStrings {
  timing: Record<Timing, string>;
  food: Record<Exclude<Food, 'any'>, string>;
  medicine: string; // ℞ label
  days: (n: number) => string;
  tablets: (n: number) => string;
  nextWeek: string;
  inDays: (n: number) => string;
  willRemind: string;
  holdToAsk: string;
  orSay: string;
  tabletTime: (t: Timing) => string;
  takenQ: string;
  tiles: { taken: string; later: string; problem: string };
  takenLogged: (name: string) => string;
  toldDoctor: string;
  callIfWorse: string;
  thanks: string;
  laterOk: string;
  callClinic: string;
  emergency: string;
  onTime: (n: number) => string;
  today: string;
  cancel: string;
  /** The doctor's "sent" stamp, in the patient's language. */
  sent: string;
}

const TA: PatientStrings = {
  timing: { morning: 'காலை', afternoon: 'மதியம்', night: 'Night' },
  food: { after: 'சாப்பாட்டுக்கு அப்புறம்', before: 'சாப்பாட்டுக்கு முன்னாடி' },
  medicine: '℞ மருந்து',
  days: (n) => `${n} நாள்`,
  tablets: (n) => `${n} tablet`,
  nextWeek: 'next week',
  inDays: (n) => `${n} நாள்ல`,
  willRemind: 'Tablet நேரத்துல நான் ஞாபகப்படுத்துறேன் 🙂',
  holdToAsk: 'Hold to ask · கேளுங்க',
  orSay: 'Or just say it · சொல்லுங்க',
  tabletTime: (t) => `${t === 'night' ? '☾ Night' : t === 'morning' ? '☀ காலை' : '◐ மதியம்'} tablet நேரம்`,
  takenQ: 'சாப்டீங்களா?',
  tiles: { taken: 'சாப்டேன்', later: 'அப்புறம்', problem: 'சரியில்ல' },
  takenLogged: (name) => `✓ ${name} சாப்டாச்சு`,
  toldDoctor: 'Dr. Priya-க்கு சொல்லிட்டோம்.',
  callIfWorse: 'அதிகமானா உடனே call பண்ணுங்க.',
  thanks: 'நன்றி அம்மா 🙏',
  laterOk: 'சரி அம்மா, 30 நிமிஷத்துல மறுபடி கேக்கறேன்.',
  callClinic: 'இதுக்கு Clinic-க்கு call பண்ணுங்க.',
  emergency: 'உடனே hospital-க்கு போங்க · 108',
  onTime: (n) => `${n} நாள் on time`,
  today: 'Today',
  cancel: '‹ cancel',
  sent: 'அனுப்பியாச்சு',
};

const ZH: PatientStrings = {
  timing: { morning: '早上', afternoon: '中午', night: 'Night' },
  food: { after: '饭后', before: '饭前' },
  medicine: '℞ 药',
  days: (n) => `${n} 天`,
  tablets: (n) => `${n} 粒`,
  nextWeek: 'next week',
  inDays: (n) => `${n} 天后`,
  willRemind: '吃药时间到了我会提醒您 🙂',
  holdToAsk: 'Hold to ask · 问一问',
  orSay: 'Or just say it · 说吧',
  tabletTime: (t) => `${t === 'night' ? '☾ Night' : t === 'morning' ? '☀ 早上' : '◐ 中午'} tablet 时间到了`,
  takenQ: '吃了吗？',
  tiles: { taken: '吃了', later: '等一下', problem: '不舒服' },
  takenLogged: (name) => `✓ ${name} 吃了`,
  toldDoctor: '已经告诉 Dr. Priya 了。',
  callIfWorse: '如果更严重，马上 call clinic。',
  thanks: '谢谢 Auntie 🙏',
  laterOk: '好的 Auntie，30 分钟后再问您。',
  callClinic: '这个请 call clinic 问一下。',
  emergency: '马上去 hospital · 995',
  onTime: (n) => `${n} 天 on time`,
  today: 'Today',
  cancel: '‹ cancel',
  sent: '已发送',
};

const HI: PatientStrings = {
  timing: { morning: 'सुबह', afternoon: 'दोपहर', night: 'Night' },
  food: { after: 'खाने के बाद', before: 'खाने से पहले' },
  medicine: '℞ दवा',
  days: (n) => `${n} दिन`,
  tablets: (n) => `${n} tablet`,
  nextWeek: 'next week',
  inDays: (n) => `${n} दिन में`,
  willRemind: 'Tablet के time पर मैं याद दिलाऊँगा 🙂',
  holdToAsk: 'Hold to ask · पूछिए',
  orSay: 'Or just say it · बोलिए',
  tabletTime: (t) => `${t === 'night' ? '☾ Night' : t === 'morning' ? '☀ सुबह' : '◐ दोपहर'} tablet का time`,
  takenQ: 'Tablet ले ली?',
  tiles: { taken: 'ले ली', later: 'बाद में', problem: 'ठीक नहीं' },
  takenLogged: (name) => `✓ ${name} ले ली`,
  toldDoctor: 'Dr. Priya को बता दिया है।',
  callIfWorse: 'ज़्यादा हो तो तुरंत call कीजिए।',
  thanks: 'धन्यवाद जी 🙏',
  laterOk: 'ठीक है जी, 30 मिनट में फिर पूछूँगा।',
  callClinic: 'इसके लिए Clinic को call कीजिए।',
  emergency: 'तुरंत hospital जाइए · 108',
  onTime: (n) => `${n} दिन on time`,
  today: 'Today',
  cancel: '‹ cancel',
  sent: 'भेज दिया',
};

const BY_LANG: Record<PatientLang, PatientStrings> = { ta: TA, hi: HI, zh: ZH };
export const strings = (lang: PatientLang): PatientStrings => BY_LANG[lang] ?? TA;

export const TIMING_ICON: Record<Timing, string> = { morning: '☀', afternoon: '◐', night: '☾' };
