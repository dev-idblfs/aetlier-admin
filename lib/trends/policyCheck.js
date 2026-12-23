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

// Reels carry no prices: a rupee sign, Rs/INR amounts and "% off". Mirrors PRICE_PATTERN in policy.py.
export const PRICE_PATTERN = /(₹\s?\d|\brs\.?\s?\d|\binr\s?\d|\d\s?%\s?off\b)/i;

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
 * @param {string[]} [extraPhrases] the admin's claims rules from Trends settings
 * @returns {{ status: 'ok' | 'block', reasons: Array<{ field: string, phrase: string }> }}
 */
export function checkIdeaPolicy(idea = {}, extraPhrases = []) {
  const reasons = [];
  const extra = extraPhrases
    .map((p) => String(p || "").trim())
    .filter(Boolean)
    .map((phrase) => ({
      phrase,
      pattern: new RegExp(`(^|[^a-z0-9])${escapeRegExp(phrase.toLowerCase())}([^a-z0-9]|$)`, "i"),
    }));

  for (const field of POLICY_TEXT_FIELDS) {
    const text = textOf(idea[field]);
    if (!text) continue;
    for (const { phrase, pattern } of [...PHRASE_PATTERNS, ...extra]) {
      if (pattern.test(text)) reasons.push({ field, phrase });
    }
    if (PRICE_PATTERN.test(text)) reasons.push({ field, phrase: "price" });
  }

  return { status: reasons.length ? "block" : "ok", reasons };
}

/**
 * Policy for a saved idea: the backend's verdict (which also applies the admin's claims rules)
 * combined with this keyword pass, so the screen never shows "ok" for an idea the server blocked.
 */
export function ideaPolicy(idea = {}) {
  const local = checkIdeaPolicy(idea);
  const server = idea.policy_status === "block" ? idea.policy_reasons || [] : [];
  const seen = new Set();
  const reasons = [...server, ...local.reasons].filter((r) => {
    const key = `${r.field}:${r.phrase}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { status: reasons.length ? "block" : "ok", reasons };
}
