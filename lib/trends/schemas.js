/**
 * JSON validation for agent output. Agents return JSON as text; these schemas
 * reject anything malformed or missing a source, so nothing reaches the database
 * unchecked.
 */
import { z } from "zod";

export const TREND_LANGUAGES = ["en", "hi", "hinglish"];
export const MAX_TRENDS_PER_RUN = 10;
export const MIN_REEL_IDEAS = 3;
export const MAX_REEL_IDEAS = 5;

export const trendItemSchema = z.object({
  topic: z.string().trim().min(1),
  language: z.enum(TREND_LANGUAGES),
  service: z.string().trim().min(1),
  score: z.number().int().min(0).max(100),
  why_now: z.string().trim().min(1),
  angle: z.string().default(""),
  // Every trend needs at least one source URL, or it is dropped.
  evidence: z
    .array(
      z.object({
        url: z.url(),
        title: z.string().optional().default(""),
      }),
    )
    .min(1),
});

export const trendOutputSchema = z.object({
  trends: z.array(trendItemSchema).min(1).max(MAX_TRENDS_PER_RUN),
});

export const reelIdeaSchema = z.object({
  trend_topic: z.string().trim().min(1),
  hook: z.string().trim().min(1),
  script: z.string().trim().min(1),
  shot_list: z.array(z.string().trim().min(1)).min(1),
  on_screen_text: z.string().default(""),
  caption: z.string().trim().min(1),
  hashtags: z.array(z.string().trim().min(1)).default([]),
  cta: z.string().trim().min(1),
  video_prompt: z.string().default(""),
  // The writer's 1-10 ratings; combined with collected data into the virality estimate.
  craft: z.object({
    hook_strength: z.number().int().min(1).max(10),
    relatability: z.number().int().min(1).max(10),
    shareability: z.number().int().min(1).max(10),
    trend_fit: z.number().int().min(1).max(10),
    novelty: z.number().int().min(1).max(10),
  }),
  virality_reason: z.string().default(""),
});

export const reelOutputSchema = z.object({
  ideas: z.array(reelIdeaSchema).min(MIN_REEL_IDEAS).max(MAX_REEL_IDEAS),
});

/**
 * Parse agent text output. Accepts a JSON string or an already-parsed object,
 * and tolerates a single fenced ```json block around the JSON.
 * @returns {{ ok: true, data: object } | { ok: false, errors: string[] }}
 */
export function parseAgentJson(input, schema) {
  let value = input;

  if (typeof input === "string") {
    const fenced = input.match(/```(?:json)?\s*([\s\S]*?)```/);
    try {
      value = JSON.parse((fenced ? fenced[1] : input).trim());
    } catch (error) {
      return { ok: false, errors: [`Invalid JSON: ${error.message}`] };
    }
  }

  const result = schema.safeParse(value);
  if (result.success) return { ok: true, data: result.data };

  return {
    ok: false,
    errors: result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`),
  };
}
