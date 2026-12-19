/**
 * Plain-language helpers for the trends and reel-idea screens.
 * Pure functions only: no React, no API calls. The screens pass API data in
 * and render the labels, tones and copy text these helpers return.
 */
import { format, isValid, parseISO } from "date-fns";

export const LANGUAGE_LABEL = { en: "English", hi: "Hindi", hinglish: "Hinglish" };

export const REVIEW_TABS = [
  {
    value: "draft",
    label: "To review",
    empty: "No new ideas to review. Run trends again to get fresh ideas.",
  },
  {
    value: "approved",
    label: "Approved",
    empty: "Nothing approved yet. Approved ideas are ready to film.",
  },
  { value: "shot", label: "Shot", empty: "No ideas marked as shot yet." },
  { value: "rejected", label: "Rejected", empty: "No rejected ideas." },
];

export const REVIEW_STATUS_LABEL = {
  draft: "To review",
  approved: "Approved",
  shot: "Shot",
  rejected: "Rejected",
};

export const API_KEY_INFO = [
  {
    name: "ANTHROPIC_API_KEY",
    label: "Anthropic",
    purpose: "AI writing for trend summaries and reel ideas",
  },
  {
    name: "TAVILY_API_KEY",
    label: "Tavily",
    purpose: "Web search for current news and trends",
  },
  {
    name: "YOUTUBE_API_KEY",
    label: "YouTube",
    purpose: "Checks what is popular on YouTube",
  },
  {
    name: "INSTAGRAM_ACCESS_TOKEN",
    label: "Instagram",
    purpose: "Checks hashtag activity on Instagram",
  },
];

export const SOURCE_INFO = {
  tavily: { label: "Web search", hint: "Tavily search for news and articles" },
  youtube: { label: "YouTube", hint: "Popular videos and searches on YouTube" },
  trends: { label: "Google Trends", hint: "Search interest over time" },
  instagram: { label: "Instagram", hint: "Hashtag activity on Instagram" },
};

/** "laser-hair-reduction" -> "Laser hair reduction" */
export function humanize(value) {
  if (!value) return "";
  const text = String(value).replace(/[_-]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatRunDate(value) {
  if (!value) return "on an unknown date";
  const date = parseISO(String(value));
  return isValid(date) ? format(date, "d MMM yyyy") : String(value);
}

/** Strength label for a 0-100 trend score. */
export function scoreBand(score) {
  const n = Number(score) || 0;
  if (n >= 80) return { key: "hot", label: "Hot" };
  if (n >= 50) return { key: "rising", label: "Rising" };
  return { key: "steady", label: "Steady" };
}

const RUN_STATE_WORDS = {
  running: ["running", "queued", "pending", "started", "in_progress"],
  success: ["succeeded", "success", "completed", "done", "ok"],
  partial: ["partial", "partially_completed", "partial_success"],
  failed: ["failed", "error", "errored"],
};

/**
 * Turn a trend run record into a plain-language status.
 * @returns {{ tone: 'primary'|'success'|'warning'|'danger'|'default', title: string, detail: string, error: string }}
 */
export function describeRun(run) {
  if (!run) {
    return {
      tone: "default",
      title: "No research run yet",
      detail: "Press Run now to look for this week's trends.",
      error: "",
    };
  }

  const key = String(run.status || "").toLowerCase();
  const state = Object.keys(RUN_STATE_WORDS).find((s) => RUN_STATE_WORDS[s].includes(key));
  const when = formatRunDate(run.run_date);
  const error = run.error ? String(run.error) : "";

  switch (state) {
    case "running":
      return {
        tone: "primary",
        title: "Research is running",
        detail: `Started ${when}. Results appear here when it finishes.`,
        error: "",
      };
    case "success":
      return { tone: "success", title: "Last run finished", detail: `Ran ${when}.`, error: "" };
    case "partial":
      return {
        tone: "warning",
        title: "Last run finished with gaps",
        detail: `Ran ${when}. Some steps did not finish, so results may be thinner.`,
        error,
      };
    case "failed":
      return {
        tone: "danger",
        title: "Last run failed",
        detail: `Ran ${when}. Try Run now again. If it keeps failing, check the API keys in Settings.`,
        error,
      };
    default:
      return {
        tone: "default",
        title: humanize(run.status) || "Status unknown",
        detail: `Ran ${when}.`,
        error,
      };
  }
}

/** Dashboard numbers for a list of trend items. */
export function summariseTrends(items = []) {
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) return { count: 0, top: null, services: 0, languages: 0 };
  const top = list.reduce((max, item) => Math.max(max, Number(item.score) || 0), 0);
  const services = new Set(list.map((item) => item.service).filter(Boolean)).size;
  const languages = new Set(list.map((item) => item.language).filter(Boolean)).size;
  return { count: list.length, top, services, languages };
}

/** Text a team member pastes into WhatsApp, Canva, or the ad tool. */
export function buildCopyText(idea, part) {
  const shots = (idea.shot_list || []).map((shot, i) => `${i + 1}. ${shot}`).join("\n");
  const hashtags = (idea.hashtags || []).join(" ");
  switch (part) {
    case "hook":
      return idea.hook || "";
    case "script":
      return idea.script || "";
    case "shots":
      return shots;
    case "caption":
      return [idea.caption, hashtags].filter(Boolean).join("\n\n");
    case "cta":
      return idea.cta || "";
    case "prompt":
      return idea.video_prompt || "";
    case "all":
      return [
        idea.hook && `Hook: ${idea.hook}`,
        idea.script && `Script:\n${idea.script}`,
        shots && `Shot list:\n${shots}`,
        idea.on_screen_text && `On-screen text: ${idea.on_screen_text}`,
        idea.caption && `Caption:\n${idea.caption}`,
        hashtags && `Hashtags: ${hashtags}`,
        idea.cta && `Call to action: ${idea.cta}`,
      ]
        .filter(Boolean)
        .join("\n\n");
    default:
      return "";
  }
}

/** Short reason shown when a policy-blocked idea is listed. */
export function blockedReasonText(policy) {
  const phrases = [...new Set((policy?.reasons || []).map((r) => `"${r.phrase}"`))];
  return phrases.length ? `Contains ${phrases.join(", ")}. Reword these before approving.` : "";
}

/** Labels for the measurable score parts stored on each trend (backend scoring.py). */
export const SCORE_PART_LABELS = {
  growth: { label: "Growth", hint: "Mentions in the last 7 days against the 7 days before. 50 means flat." },
  breadth: { label: "Sources", hint: "How many distinct sources back this trend. 5 or more is full marks." },
  recency: { label: "Recency", hint: "How recent the newest source is." },
  service_match: { label: "Clinic match", hint: "How clearly this trend links to a clinic service." },
};

export const OUTLOOK_INFO = {
  rising: { label: "Rising", tone: "warning", hint: "Mentions are climbing over the last 7 days." },
  steady: { label: "Steady", tone: "default", hint: "Mentions are holding about level." },
  fading: { label: "Fading", tone: "default", hint: "Mentions are falling over the last 7 days." },
};

/** Shown on every trend: Meta has no trend data for us yet, so the fit is a judgement from the topic. */
export const META_ANGLE_LABEL = "Instagram and Facebook angle";
export const META_ANGLE_NOTE =
  "Based on the topic, not on Meta trend data. Instagram hashtag data is not connected until Meta approves the app.";
export const OUTLOOK_NOTE =
  "A rule of thumb from the last 7 days, not a forecast. A real forecast needs about 4 to 6 weeks of daily history.";

/** Plain-language reason for a part score, e.g. "Growth 90 (9 mentions this week, 1 before)". */
export function describeGrowth(detail) {
  if (!detail || detail.has_full_prior_week === false) {
    return "Not measured yet: the collector needs a full prior week of data.";
  }
  return `${detail.recent_7d ?? 0} mentions in the last 7 days, ${detail.prior_7d ?? 0} in the 7 days before.`;
}
