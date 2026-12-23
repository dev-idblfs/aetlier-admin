/** Pure helpers for the festival and offer editor. Mirrors app/services/trends/campaigns.py. */

/** Quick-start festivals. Dates move every year, so the admin sets them after adding. */
export const FESTIVAL_PRESETS = [
  { name: 'New Year', terms: ['new year skin glow Gurgaon', 'party ready facial Gurgaon', 'new year laser hair removal offer'] },
  { name: 'Holi', terms: ['holi skin care Gurgaon', 'holi hair care treatment', 'after holi skin repair facial'] },
  { name: 'Karwa Chauth', terms: ['karwa chauth facial Gurgaon', 'karwa chauth skin glow', 'karwa chauth hair removal'] },
  { name: 'Diwali', terms: ['diwali skin glow facial Gurgaon', 'diwali hydra facial offer', 'diwali laser hair removal offer'] },
  { name: 'Wedding season', terms: ['bridal skin glow treatment Gurgaon', 'pre wedding laser hair removal', 'wedding season facial offer'] },
  { name: 'Christmas', terms: ['christmas party glow facial Gurgaon', 'christmas skin offer', 'year end laser offer Gurgaon'] },
  { name: 'Raksha Bandhan', terms: ['raksha bandhan facial Gurgaon', 'rakhi skin glow offer'] },
  { name: "Valentine's Day", terms: ['valentine skin glow Gurgaon', 'valentine laser hair removal offer'] },
];

let counter = 0;
const iso = (d) => d.toISOString().slice(0, 10);

/** New campaign with a client id. Defaults to a week starting in 30 days, so the admin only adjusts dates. */
export function makeCampaign(name = '', terms = [], today = new Date()) {
  counter += 1;
  const start = new Date(today.getTime() + 30 * 86400000);
  const end = new Date(start.getTime() + 6 * 86400000);
  return {
    id: `c-${Date.now().toString(36)}-${counter}`,
    name,
    start_date: iso(start),
    end_date: iso(end),
    lead_days: 14,
    enabled: true,
    terms,
    offer: '',
  };
}

/** 'active' | 'upcoming' | 'ended' | 'off', judged on the calendar day (YYYY-MM-DD strings compare in order). */
export function campaignStatus(c, todayIso = iso(new Date())) {
  if (!c.enabled) return 'off';
  if (c.end_date && todayIso > c.end_date) return 'ended';
  const lead = new Date(`${c.start_date}T00:00:00Z`);
  lead.setUTCDate(lead.getUTCDate() - (c.lead_days || 0));
  return todayIso >= iso(lead) ? 'active' : 'upcoming';
}

export const isDateRangeValid = (c) => Boolean(c.start_date && c.end_date && c.end_date >= c.start_date);
