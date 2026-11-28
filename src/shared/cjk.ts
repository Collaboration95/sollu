// Chinese (CJK) word handling. Scribe v2 returns Mandarin one character per "word", with CJK
// punctuation glued to the next token ("，metformin", "。Sugar") or standing alone ("，").
// normalizeCjkWords turns that into real words (Intl.Segmenter) with merged timings, so word indexes,
// sourceSpans and clip cutting work the same as for Tamil/Hindi.

export interface TimedWord {
  text: string;
  start: number;
  end: number;
}

export const CJK_RE = /[㐀-鿿豈-﫿]/;
const CJK_ONLY_RE = /^[㐀-鿿豈-﫿]+$/;
const CJK_PUNCT = '，。？！、；：“”‘’（）《》…';
const LEAD_PUNCT_RE = new RegExp(`^[${CJK_PUNCT},.?!;:]+`);
const PUNCT_ONLY_RE = new RegExp(`^[${CJK_PUNCT},.?!;:]+$`);

/** Phrases the segmenter splits but the parser wants whole ("饭|后" → "饭后"). */
const MERGE = new Set(['饭后', '饭前', '空腹', '一个月', '两个月', '一个星期', '两个星期', '下个星期', '下个月', '头晕']);

let segmenter: Intl.Segmenter | null | undefined;
function segment(s: string): string[] {
  if (segmenter === undefined) {
    try {
      segmenter = new Intl.Segmenter('zh', { granularity: 'word' });
    } catch {
      segmenter = null;
    }
  }
  if (!segmenter) return [...s];
  const parts = [...segmenter.segment(s)].map((x) => x.segment).filter((x) => x.trim());
  // Greedy merge of adjacent segments into known phrases (up to 3 segments).
  const out: string[] = [];
  for (let i = 0; i < parts.length; ) {
    let took = 1;
    for (let n = 3; n >= 2; n--) {
      if (i + n <= parts.length && MERGE.has(parts.slice(i, i + n).join(''))) {
        took = n;
        break;
      }
    }
    out.push(parts.slice(i, i + took).join(''));
    i += took;
  }
  return out;
}

/** True when the words contain Chinese characters. */
export const hasCjk = (words: { text: string }[]) => words.some((w) => CJK_RE.test(w.text));

export function normalizeCjkWords<W extends TimedWord>(words: W[]): TimedWord[] {
  if (!hasCjk(words)) return words;
  // 1. Move leading punctuation onto the previous word; fold punctuation-only tokens into the previous word.
  const flat: TimedWord[] = [];
  for (const w of words) {
    let text = w.text.trim();
    const lead = text.match(LEAD_PUNCT_RE)?.[0];
    if (lead && flat.length > 0) {
      flat[flat.length - 1].text += lead;
      text = text.slice(lead.length);
    }
    if (!text) continue;
    if (PUNCT_ONLY_RE.test(text) && flat.length > 0) {
      flat[flat.length - 1].text += text;
      continue;
    }
    flat.push({ text, start: w.start, end: w.end });
  }
  // 2. Group runs of single CJK characters (punctuation may trail the last one) and re-segment them.
  const out: TimedWord[] = [];
  for (let i = 0; i < flat.length; ) {
    if (!CJK_RE.test(flat[i].text[0] ?? '')) {
      out.push(flat[i++]);
      continue;
    }
    const run: TimedWord[] = [];
    while (i < flat.length && CJK_RE.test(flat[i].text[0] ?? '')) {
      const core = flat[i].text.replace(/[^㐀-鿿豈-﫿]+$/, '');
      run.push(flat[i++]);
      if (!CJK_ONLY_RE.test(core) || core.length !== flat[i - 1].text.length) break; // punctuation ends the run
    }
    // Map each character back to its token so timings survive re-segmentation.
    const chars: { ch: string; tok: number }[] = [];
    run.forEach((t, k) => [...t.text].forEach((ch) => chars.push({ ch, tok: k })));
    const joined = chars.map((c) => c.ch).join('');
    const trail = joined.match(/[^㐀-鿿豈-﫿]+$/)?.[0] ?? '';
    const pieces = segment(joined.slice(0, joined.length - trail.length));
    let pos = 0;
    pieces.forEach((p, k) => {
      const first = chars[pos];
      const last = chars[pos + [...p].length - 1];
      pos += [...p].length;
      out.push({
        text: k === pieces.length - 1 ? p + trail : p,
        start: run[first.tok].start,
        end: run[last.tok].end,
      });
    });
  }
  return out;
}
