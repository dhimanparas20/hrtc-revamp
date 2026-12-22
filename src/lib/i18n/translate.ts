import { HINDI } from "./hindi";
import { PLACE_WORDS } from "./places";

export type Lang = "en" | "hi";

const exact = new Map<string, string>();
const patterns: { size: number; test: RegExp; hindi: string }[] = [];
for (const [english, hindi] of Object.entries(HINDI)) {
  if (!english.includes("{0}")) {
    exact.set(english.toLowerCase(), hindi);
    continue;
  }
  const source = english.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\d\}/g, "(.+?)");
  patterns.push({ size: english.replace(/\{\d\}/g, "").length, test: new RegExp(`^${source}$`, "is"), hindi });
}
// The most specific text first, so "{0} to {1}" cannot take over a whole sentence.
patterns.sort((a, b) => b.size - a.size);

const DATES: Record<string, string> = {
  Mon: "सोम", Tue: "मंगल", Wed: "बुध", Thu: "गुरु", Fri: "शुक्र", Sat: "शनि", Sun: "रवि",
  Jan: "जनवरी", Feb: "फ़रवरी", Mar: "मार्च", Apr: "अप्रैल", May: "मई", Jun: "जून", Jul: "जुलाई", Aug: "अगस्त", Sep: "सितंबर", Sept: "सितंबर", Oct: "अक्टूबर", Nov: "नवंबर", Dec: "दिसंबर",
};
const DATE = /^(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),? )?\d{1,2}[ -](?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)(?:,?[ -]\d{4})?(?:,? \d{1,2}:\d{2})?$/;
const DURATION = /^(?:(\d+)h)?\s?(?:(\d+)m)?$/;

/** Hindi for a stop, or null when any word in it is not known. */
function place(text: string): string | null {
  let known = false;
  const out = text.replace(/[A-Za-z]+/g, (word) => {
    const hindi = PLACE_WORDS.get(word.toUpperCase());
    if (hindi) known = true;
    return hindi ?? word;
  });
  return known && !/[A-Za-z]/.test(out) ? out : null;
}

/** Hindi for a text on the site. Anything unknown comes back unchanged, so nothing is ever guessed. */
export function toHindi(text: string): string {
  const trimmed = text.trim();
  if (!/[A-Za-z]/.test(trimmed)) return text;
  const at = text.indexOf(trimmed);
  return text.slice(0, at) + find(trimmed) + text.slice(at + trimmed.length);
}

function find(trimmed: string): string {
  const found = exact.get(trimmed.toLowerCase());
  if (found !== undefined) return found;
  if (DATE.test(trimmed)) return trimmed.replace(/[A-Z][a-z]+/g, (w) => DATES[w] ?? w);
  const time = DURATION.exec(trimmed);
  if (time) return [time[1] && `${time[1]} घं`, time[2] && `${time[2]} मि`].filter(Boolean).join(" ");
  const stop = place(trimmed);
  if (stop) return stop;
  for (const { test, hindi } of patterns) {
    const match = test.exec(trimmed);
    if (match) return hindi.replace(/\{(\d)\}/g, (_, i: string) => toHindi(match[Number(i) + 1]!));
  }
  // Lists, and HRTC's own route notes, are translated piece by piece.
  const pieces = trimmed.split(/(\s*[,·-]\s*)/);
  return pieces.length > 1 ? pieces.map((p, i) => (i % 2 ? p : toHindi(p))).join("") : trimmed;
}

export const translate = (text: string, lang: Lang) => (lang === "hi" ? toHindi(text) : text);
