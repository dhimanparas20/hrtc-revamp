/** Looser than HRTC's own rule, which refuses "+" and long endings. */
export const ANY_EMAIL = /^[^\s@?&<>]+@[^\s@?&<>]+\.[a-z]{2,}$/i;

export const KINDS = {
  bug: { label: "Report a bug", short: "Bug", emoji: "🐞" },
  idea: { label: "Suggest an idea", short: "Idea", emoji: "💡" },
  other: { label: "Something else", short: "Other", emoji: "✉️" },
} as const;
export type FeedbackKind = keyof typeof KINDS;
export const KIND_IDS = Object.keys(KINDS) as [FeedbackKind, ...FeedbackKind[]];

export const MAX_WORDS = 500;
/** The character limit stops one endless "word" from getting past the word limit. */
export const FEEDBACK_LIMITS = { name: 60, email: 100, text: 5_000 } as const;

export interface FeedbackInput { kind: FeedbackKind; name: string; email: string; text: string }

export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** Runs in the form and again on the server. */
export function checkFeedback(f: FeedbackInput): Partial<Record<keyof FeedbackInput, string>> {
  const errors: Partial<Record<keyof FeedbackInput, string>> = {};
  if (!f.name.trim()) errors.name = "Enter your name";
  if (f.email.trim() && !ANY_EMAIL.test(f.email.trim())) errors.email = "Enter a valid email, or leave it empty";
  const words = countWords(f.text);
  if (f.text.trim().length < 10) errors.text = "Describe it in at least 10 characters";
  else if (words > MAX_WORDS) errors.text = `Use ${MAX_WORDS} words or fewer. You have ${words}.`;
  return errors;
}
