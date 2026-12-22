import { z } from 'zod';

const httpsUrl = z.string().refine((value) => !value || /^https:\/\//.test(value), 'Use a public HTTPS URL');

export const whatsappMessageSchema = z.object({
  template_name: z.string().regex(/^[a-z0-9_]{1,100}$/, 'Choose an approved template'),
  language: z.string().regex(/^[a-zA-Z_]{2,12}$/, 'Enter a template language, such as en'),
  parameters: z.string().transform((value) => value ? value.split('\n').map((line) => line.trim()) : [])
    .pipe(z.array(z.string().max(1000)).max(20)),
  image_url: httpsUrl.transform((value) => value || null),
  button_url: httpsUrl.transform((value) => value || null),
  delay_hours: z.coerce.number().int().min(0).max(360),
});

export const whatsappWorkflowSchema = z.object({
  name: z.string().trim().min(1, 'Enter a workflow name').max(120),
  kind: z.enum(['lead', 'review']),
  steps: z.array(whatsappMessageSchema).min(1).max(8),
}).refine((value) => value.steps.every((step, i) => !i || step.delay_hours > value.steps[i - 1].delay_hours), {
  path: ['steps'], message: 'Use distinct, increasing delays from enrollment',
});

export const whatsappCampaignSchema = z.object({
  name: z.string().trim().min(1, 'Enter a campaign name').max(120),
  audience: z.object({
    kind: z.enum(['leads', 'patients']),
    lead_statuses: z.array(z.enum(['NEW', 'CONTACTED', 'QUALIFIED'])).min(1),
  }),
  message: whatsappMessageSchema,
});

export const whatsappScheduleSchema = z.object({
  scheduled_at: z.string().min(1, 'Choose a date and time').refine((value) => {
    const time = new Date(value).getTime();
    return Number.isFinite(time) && time >= Date.now() - 60000 && time <= Date.now() + 90 * 86400000;
  }, 'Choose a time between now and 90 days ahead'),
});

export const whatsappReplySchema = z.object({ text: z.string().trim().min(1, 'Enter a reply').max(4096) });
export const whatsappConnectionSchema = z.object({
  app_id: z.string().regex(/^\d{5,30}$/, 'Enter a numeric Meta app ID'),
  config_id: z.string().regex(/^\d{5,30}$/, 'Enter a numeric Embedded Signup configuration ID'),
});

export function blankMessage(delay_hours = 0) {
  return { template_name: '', language: 'en', parameters: '{first_name}', image_url: '', button_url: '', delay_hours };
}

export function messageToForm(message) {
  return { ...blankMessage(), ...message, parameters: (message.parameters || []).join('\n'),
    image_url: message.image_url || '', button_url: message.button_url || '' };
}

// ---- workspace v2 ----------------------------------------------------------------------

const varNumbers = (text) => [...new Set([...(text || '').matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1])))];

export const whatsappTemplateButtonSchema = z.object({
  type: z.enum(['QUICK_REPLY', 'URL', 'PHONE_NUMBER', 'COPY_CODE']),
  text: z.string().trim().min(1, 'Enter the button text').max(25, 'Button text is at most 25 characters'),
  url: z.string().optional().nullable(),
  url_example: z.string().optional().nullable(),
  track_clicks: z.boolean().default(false),
  phone_number: z.string().optional().nullable(),
  code_example: z.string().optional().nullable(),
}).superRefine((b, ctx) => {
  if (b.type === 'URL' && !b.track_clicks && !/^https:\/\//.test(b.url || '')) ctx.addIssue({ code: 'custom', path: ['url'], message: 'Enter an HTTPS URL' });
  if (b.type === 'URL' && b.track_clicks && !/^https:\/\//.test(b.url || '')) ctx.addIssue({ code: 'custom', path: ['url'], message: 'Enter the default destination (HTTPS)' });
  if (b.type === 'URL' && !b.track_clicks && (b.url || '').includes('{{') && !b.url_example) ctx.addIssue({ code: 'custom', path: ['url_example'], message: 'Give a full example URL' });
  if (b.type === 'PHONE_NUMBER' && !/^\+[1-9]\d{7,14}$/.test(b.phone_number || '')) ctx.addIssue({ code: 'custom', path: ['phone_number'], message: 'Use +country code, e.g. +919876543210' });
  if (b.type === 'COPY_CODE' && !b.code_example) ctx.addIssue({ code: 'custom', path: ['code_example'], message: 'Give a sample code' });
});

export const whatsappTemplateSchema = z.object({
  name: z.string().regex(/^[a-z0-9_]{1,100}$/, 'Lowercase letters, numbers and underscores only'),
  language: z.string().regex(/^[a-zA-Z_]{2,12}$/, 'Use a language code such as en or en_US'),
  category: z.enum(['MARKETING', 'UTILITY']),
  header: z.object({
    format: z.enum(['NONE', 'TEXT', 'IMAGE', 'VIDEO', 'DOCUMENT']),
    text: z.string().max(60).optional().nullable(),
    example: z.string().max(200).optional().nullable(),
    media_handle: z.string().optional().nullable(),
  }),
  body: z.string().trim().min(1, 'Write the message').max(1024),
  body_examples: z.array(z.string()),
  footer: z.string().max(60).optional().nullable(),
  buttons: z.array(whatsappTemplateButtonSchema).max(10),
}).superRefine((t, ctx) => {
  const numbers = varNumbers(t.body).sort((a, b) => a - b);
  if (numbers.some((n, i) => n !== i + 1)) ctx.addIssue({ code: 'custom', path: ['body'], message: 'Number variables {{1}}, {{2}}, … without gaps' });
  if (t.body_examples.length !== numbers.length || t.body_examples.some((e) => !e.trim())) ctx.addIssue({ code: 'custom', path: ['body_examples'], message: 'Give a sample value for every variable' });
  if (t.header.format === 'TEXT' && !t.header.text) ctx.addIssue({ code: 'custom', path: ['header', 'text'], message: 'Enter the header text' });
  if (t.header.format === 'TEXT' && /\{\{1\}\}/.test(t.header.text || '') && !t.header.example) ctx.addIssue({ code: 'custom', path: ['header', 'example'], message: 'Give a sample header value' });
  if (['IMAGE', 'VIDEO', 'DOCUMENT'].includes(t.header.format) && !t.header.media_handle) ctx.addIssue({ code: 'custom', path: ['header', 'media_handle'], message: 'Upload a sample file' });
  const kinds = t.buttons.map((b) => b.type);
  if (kinds.filter((k) => k === 'URL').length > 2 || kinds.filter((k) => k === 'PHONE_NUMBER').length > 1 || kinds.filter((k) => k === 'COPY_CODE').length > 1) {
    ctx.addIssue({ code: 'custom', path: ['buttons'], message: 'Up to 2 link buttons, 1 call button and 1 copy-code button' });
  }
  if (t.buttons.filter((b) => b.type === 'URL' && (b.track_clicks || (b.url || '').includes('{{'))).length > 1) {
    ctx.addIssue({ code: 'custom', path: ['buttons'], message: 'Only one link button can be tracked or dynamic' });
  }
});

export const whatsappCampaignV2Schema = z.object({
  name: z.string().trim().min(1, 'Enter a campaign name').max(120),
  audience_id: z.string().uuid('Choose an audience'),
  audience_limit: z.union([z.coerce.number().int().min(1).max(5000), z.literal('').transform(() => null), z.null()]).optional(),
  limit_order: z.enum(['newest', 'oldest', 'random']),
  send_rate_per_minute: z.union([z.coerce.number().int().min(1).max(1000), z.literal('').transform(() => null), z.null()]).optional(),
  respect_quiet_hours: z.boolean(),
  parent_campaign_id: z.string().uuid().nullable().optional(),
});

export const whatsappAudienceSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(120),
  kind: z.enum(['segment', 'static', 'engagement']),
  description: z.string().max(500).optional().nullable(),
});

export const whatsappSettingsSchema = z.object({
  frequency_cap_hours: z.coerce.number().int().min(0).max(168),
  attribution_window_hours: z.coerce.number().int().min(1).max(336),
  soft_pause_hours: z.coerce.number().int().min(1).max(336),
  allow_legacy_marketing: z.boolean(),
  link_base_url: z.string().refine((v) => !v || /^https:\/\/.+\/$/.test(v), 'HTTPS URL ending with /').optional(),
  booking_url: httpsUrl.optional(),
  review_url: httpsUrl.optional(),
  quiet_start: z.string().regex(/^(\d{2}:\d{2})?$/, 'Use HH:MM'),
  quiet_end: z.string().regex(/^(\d{2}:\d{2})?$/, 'Use HH:MM'),
}).refine((v) => Boolean(v.quiet_start) === Boolean(v.quiet_end), { path: ['quiet_end'], message: 'Set both start and end, or neither' });

export const whatsappAutoReplySchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(120),
  keywords: z.string().transform((v) => v.split(',').map((k) => k.trim()).filter(Boolean))
    .pipe(z.array(z.string().max(60)).min(1, 'Add at least one keyword').max(20)),
  match: z.enum(['exact', 'contains']),
  reply_text: z.string().trim().min(1, 'Write the reply').max(4096),
  enabled: z.boolean(),
  priority: z.coerce.number().int().min(1).max(1000),
});

export const whatsappQuickReplySchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(80),
  text: z.string().trim().min(1, 'Write the reply').max(4096),
});

/** Zod issues → first message, for controlled (non-RHF) builders. */
export const firstIssue = (result) => (result.success ? null : result.error.issues[0]?.message || 'Check the form');
