/**
 * Claims policy check for reel ideas.
 *
 * Code-side keyword pass. The backend runs the same list before saving an idea
 * and may add an LLM pass on top; this module only mirrors the keyword rules so
 * the admin UI can explain a block.
 */

// Phrases that promise results, make medical claims, or imply guaranteed outcomes.
// Matching is case-insensitive and on word boundaries.
export const BANNED_PHRASES = [
  "guaranteed",
  "guarantee",
  "100% safe",
  "100% painless",
  "permanent forever",
  "permanently forever",
  "cure",
  "cures",
  "before and after",
  "before/after",
  "instant results",
  "no side effects",
  "zero side effects",
  "lifetime result",
];

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const PHRASE_PATTERNS = BANNED_PHRASES.map((phrase) => ({
  phrase,
  pattern: new RegExp(`(^|[^a-z0-9])${escapeRegExp(phrase.toLowerCase())}([^a-z0-9]|$)`, "i"),
}));

// Idea fields that are shown to the public or read by the team as copy.
export const POLICY_TEXT_FIELDS = [
  "hook",
  "script",
  "shot_list",
  "on_screen_text",
  "caption",
  "cta",
  "video_prompt",
];

const textOf = (value) => {
  if (Array.isArray(value)) return value.map(textOf).join("\n");
  if (value == null) return "";
  return String(value);
};

/**
 * @param {object} idea reel idea with the fields in POLICY_TEXT_FIELDS
 * @returns {{ status: 'ok' | 'block', reasons: Array<{ field: string, phrase: string }> }}
 */
export function checkIdeaPolicy(idea = {}) {
  const reasons = [];

  for (const field of POLICY_TEXT_FIELDS) {
    const text = textOf(idea[field]);
    if (!text) continue;
    for (const { phrase, pattern } of PHRASE_PATTERNS) {
      if (pattern.test(text)) reasons.push({ field, phrase });
    }
  }

  return { status: reasons.length ? "block" : "ok", reasons };
}
