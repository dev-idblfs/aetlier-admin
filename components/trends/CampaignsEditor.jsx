'use client';

import { Button } from '@/components/ui';
import { FESTIVAL_PRESETS, makeCampaign, campaignStatus, isDateRangeValid } from '@/lib/trends/campaigns';

const STATUS = {
  active: { label: 'Researching now', cls: 'bg-success-50 text-success-700' },
  upcoming: { label: 'Not started yet', cls: 'bg-default-100 text-default-600' },
  ended: { label: 'Ended', cls: 'bg-default-100 text-default-500' },
  off: { label: 'Switched off', cls: 'bg-default-100 text-default-500' },
};

const linesToList = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean);
const field = 'mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-default-200 bg-content1 p-2 text-sm sm:min-h-9';

/** Festivals and offers: each one steers the daily research between its dates. */
export default function CampaignsEditor({ campaigns, onChange }) {
  const update = (id, patch) => onChange(campaigns.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const remove = (id) => onChange(campaigns.filter((c) => c.id !== id));
  const add = (name = '', terms = []) => onChange([...campaigns, makeCampaign(name, terms)]);

  return (
    <div className="space-y-4">
      <p className="text-xs text-default-500">
        Add a festival, season or offer. From the lead time before it starts until it ends, its search terms run
        first and the offer is used in reel ideas. Festival dates change every year, so set them each time.
      </p>

      <div className="flex flex-wrap gap-2">
        {FESTIVAL_PRESETS.map((p) => (
          <Button key={p.name} size="sm" variant="outline" type="button" className="min-h-11 sm:min-h-8" onPress={() => add(p.name, p.terms)}>
            + {p.name}
          </Button>
        ))}
        <Button size="sm" type="button" className="min-h-11 sm:min-h-8" onPress={() => add()}>
          + Custom offer
        </Button>
      </div>

      {campaigns.length === 0 && <p className="text-xs text-default-500">Nothing added. Daily research uses the normal search terms.</p>}

      {campaigns.map((c) => {
        const status = STATUS[campaignStatus(c)];
        const badDates = !isDateRangeValid(c);
        return (
          <section key={c.id} className="space-y-3 rounded-xl border border-default-200 p-3">
            <header className="flex flex-wrap items-center gap-2">
              <input
                className="min-h-11 min-w-0 flex-1 rounded-lg border border-default-200 px-3 py-2 text-sm font-medium sm:min-h-9"
                placeholder="Name, e.g. Diwali offer"
                aria-label="Campaign name"
                value={c.name}
                onChange={(e) => update(c.id, { name: e.target.value })}
              />
              <span className={`rounded-full px-2 py-0.5 text-xs ${status.cls}`}>{status.label}</span>
              <label className="flex items-center gap-2 text-xs text-default-600">
                <input type="checkbox" className="h-4 w-4 accent-primary-600" checked={c.enabled}
                  onChange={(e) => update(c.id, { enabled: e.target.checked })} />
                On
              </label>
              <button type="button" className="min-h-11 px-2 text-xs text-danger-700 underline sm:min-h-0" onClick={() => remove(c.id)}>
                Remove
              </button>
            </header>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-xs text-default-600">Starts
                <input type="date" className={field} value={c.start_date} onChange={(e) => update(c.id, { start_date: e.target.value })} />
              </label>
              <label className="block text-xs text-default-600">Ends
                <input type="date" className={field} value={c.end_date} onChange={(e) => update(c.id, { end_date: e.target.value })} />
              </label>
              <label className="block text-xs text-default-600">Start researching (days before)
                <input type="number" min={0} max={90} className={field} value={c.lead_days}
                  onChange={(e) => update(c.id, { lead_days: Math.min(90, Math.max(0, Number(e.target.value) || 0)) })} />
              </label>
            </div>
            {badDates && <p className="text-xs text-danger-700">End date must be on or after the start date.</p>}

            <label className="block text-xs text-default-600">Offer (optional)
              <input className={field} placeholder="Flat 20% off laser hair reduction till 5 Nov" value={c.offer}
                onChange={(e) => update(c.id, { offer: e.target.value })} />
            </label>

            <label className="block text-xs text-default-600">Search terms, one per line
              <textarea className={`${field} min-h-24`} rows={4} defaultValue={c.terms.join('\n')}
                onBlur={(e) => update(c.id, { terms: linesToList(e.target.value) })} />
            </label>
          </section>
        );
      })}
    </div>
  );
}
