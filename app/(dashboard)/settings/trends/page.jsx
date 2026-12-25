'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Alert, Button, ListPageLayout } from '@/components/ui';
import { isAdmin } from '@/utils/permissions';
import {
  useGetTrendSettingsQuery,
  useResetSearchTermsMutation,
  useUpdateTrendSettingsMutation,
} from '@/redux/services/api';
import { SOURCE_INFO } from '@/lib/trends/presentation';
import KeyStatusList from '@/components/trends/KeyStatusList';
import SearchTermsEditor from '@/components/trends/SearchTermsEditor';
import CampaignsEditor from '@/components/trends/CampaignsEditor';
import { isDateRangeValid } from '@/lib/trends/campaigns';

const SOURCE_KEYS = ['tavily', 'youtube', 'trends', 'instagram'];
// Matches the backend defaults: Tavily covers the top tier of search terms each day.
const DEFAULT_CAP = { tavily: 25, youtube: 3, trends: 1, instagram: 0 };
// Shown under each source so the team can see what a higher limit costs.
const CAP_NOTE = {
  youtube: 'Each search uses 100 of the 10,000 free daily YouTube quota units.',
  instagram: 'Meta allows 30 different hashtags per 7 days.',
};

const EMPTY = {
  search_terms: [],
  campaigns: [],
  services: '',
  brand_brief: '',
  claims_rules: '',
  approved_claims: '',
  instagram_hashtags: '',
  sources: Object.fromEntries(SOURCE_KEYS.map((k) => [k, { enabled: true, daily_cap: DEFAULT_CAP[k] }])),
  schedule: { run_time_ist: '06:00', ideas_per_run: 6 },
  language: 'hinglish',
  video_prompt_template: '',
  approvers: '',
};

const lines = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean);
// Same list without repeats (case-insensitive), keeping the first spelling.
const uniqueLines = (text) => {
  const seen = new Set();
  return lines(text).filter((l) => !seen.has(l.toLowerCase()) && seen.add(l.toLowerCase()));
};

function toForm(s) {
  if (!s) return EMPTY;
  return {
    search_terms: s.search_terms || [],
    campaigns: s.campaigns || [],
    services: (s.services || []).join('\n'),
    brand_brief: s.brand_brief || '',
    claims_rules: (s.claims_rules || []).join('\n'),
    approved_claims: (s.approved_claims || []).join('\n'),
    instagram_hashtags: (s.instagram_hashtags || []).join('\n'),
    sources: { ...EMPTY.sources, ...(s.sources || {}) },
    schedule: { ...EMPTY.schedule, ...(s.schedule || {}) },
    language: s.language || 'hinglish',
    video_prompt_template: s.video_prompt_template || '',
    approvers: (s.approvers || []).join('\n'),
  };
}

function SettingsCard({ step, title, description, children }) {
  return (
    <section className="rounded-2xl border border-default-200 bg-content1 p-4 md:p-6 space-y-4">
      <header className="flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-50 text-sm font-semibold text-primary-700">
          {step}
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold text-default-900">{title}</h2>
          {description && <p className="text-sm text-default-500">{description}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

function TextAreaField({ label, hint, value, onChange, rows = 3, prefilled = false, onUseDefault }) {
  return (
    <label className="block">
      <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-default-800">
        {label}
        {prefilled && (
          <span className="rounded-full bg-warning-50 px-2 py-0.5 text-[11px] font-medium text-warning-800">
            Pre-filled from clinic data, please review
          </span>
        )}
        {!prefilled && onUseDefault && (
          <button type="button" className="text-xs font-normal text-primary-700 underline" onClick={onUseDefault}>
            Use clinic default
          </button>
        )}
      </span>
      {hint && <span className="block text-xs text-default-500">{hint}</span>}
      <textarea
        className="mt-1.5 w-full rounded-lg border border-default-200 bg-content1 p-2.5 text-sm focus:border-primary-500 focus:outline-none"
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

export default function TrendSettingsPage() {
  const { user } = useSelector((state) => state.auth);
  const canView = isAdmin(user);
  const { data, isLoading, error } = useGetTrendSettingsQuery(undefined, { skip: !canView });
  const [saveSettings, { isLoading: isSaving, isSuccess, error: saveError }] = useUpdateTrendSettingsMutation();
  const [resetSearchTerms, { isLoading: isResetting }] = useResetSearchTermsMutation();
  const [edits, setForm] = useState(null);

  const resetTerms = async () => {
    await resetSearchTerms();
    setForm(null);
  };
  const form = edits ?? toForm(data?.settings);
  const isDirty = edits !== null;
  const prefilled = new Set(data?.prefilled || []);

  // Warn before leaving the page with unsaved changes.
  useEffect(() => {
    if (!isDirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  const set = (key, value) => setForm({ ...form, [key]: value });
  const setSource = (key, patch) =>
    setForm({ ...form, sources: { ...form.sources, [key]: { ...form.sources[key], ...patch } } });

  const hasBadCampaign = form.campaigns.some((c) => !c.name.trim() || !isDateRangeValid(c));

  const submit = async (e) => {
    e.preventDefault();
    if (hasBadCampaign) return;
    const saved = await saveSettings({
      search_terms: form.search_terms,
      campaigns: form.campaigns,
      services: lines(form.services),
      brand_brief: form.brand_brief,
      claims_rules: uniqueLines(form.claims_rules),
      approved_claims: uniqueLines(form.approved_claims),
      // Meta takes one word per hashtag, without the # sign.
      instagram_hashtags: uniqueLines(form.instagram_hashtags).map((t) => t.replace(/^#/, '').replace(/\s+/g, '')),
      sources: form.sources,
      schedule: form.schedule,
      language: form.language,
      video_prompt_template: form.video_prompt_template,
      approvers: lines(form.approvers),
    });
    // Back to the server copy once saved, so the page no longer reports unsaved changes.
    if (!saved.error) setForm(null);
  };

  return (
    <ListPageLayout
      title="Trends settings"
      breadcrumbs={[{ label: 'Settings', href: '/settings' }, { label: 'Trends' }]}
    >
      <form onSubmit={submit} className="space-y-5 pb-24">
        {error && <Alert variant="danger" title="Could not load settings">Try refreshing the page.</Alert>}
        {saveError && (
          <Alert variant="danger" title="Settings were not saved">
            {saveError?.data?.detail || 'Try again in a moment.'}
          </Alert>
        )}
        {prefilled.size > 0 && (
          <Alert
            variant="warning"
            title="Some fields are pre-filled from the clinic's website"
            message="Review them and press Save. Fields you clear and save go back to the clinic default."
          />
        )}
        {isSuccess && !isDirty && (
          <Alert variant="success" title="Saved" message="New research runs will use these settings." />
        )}
        {isLoading && <p className="text-sm text-default-500">Loading settings…</p>}

        <SettingsCard
          step="1"
          title="API connections"
          description="Keys are added on the server, not here. This only shows whether each one is connected."
        >
          <KeyStatusList envKeys={data?.env_keys} instagram={data?.instagram} isLoading={isLoading} />
        </SettingsCard>

        <SettingsCard step="2" title="Where to look" description="Choose the sources for each research run and how many calls each can make per day.">
          <div className="divide-y divide-default-200 rounded-xl border border-default-200">
            {SOURCE_KEYS.map((key) => (
              <div key={key} className="flex flex-wrap items-center justify-between gap-3 p-3">
                <label className="flex min-h-11 min-w-0 items-center gap-3">
                  <input
                    type="checkbox"
                    className="h-5 w-5 shrink-0 accent-primary-600"
                    checked={form.sources[key].enabled}
                    onChange={(e) => setSource(key, { enabled: e.target.checked })}
                  />
                  <span>
                    <span className="block text-sm font-medium text-default-900">{SOURCE_INFO[key].label}</span>
                    <span className="block text-xs text-default-500">{SOURCE_INFO[key].hint}</span>
                    {CAP_NOTE[key] && <span className="block text-xs text-default-400">{CAP_NOTE[key]}</span>}
                  </span>
                </label>
                <label className="flex items-center gap-2 text-sm text-default-600">
                  <span className="sr-only">Daily call limit for {SOURCE_INFO[key].label}</span>
                  <input
                    type="number"
                    min={0}
                    aria-label={`Daily call limit for ${SOURCE_INFO[key].label}`}
                    disabled={!form.sources[key].enabled}
                    className="h-11 w-24 rounded-lg border border-default-200 bg-content1 p-1.5 text-right sm:h-9 sm:w-20 disabled:opacity-50"
                    value={form.sources[key].daily_cap}
                    onChange={(e) => setSource(key, { daily_cap: Number(e.target.value) })}
                  />
                  <span className="text-xs">calls a day</span>
                </label>
              </div>
            ))}
          </div>
          <TextAreaField
            label="Instagram hashtags"
            hint="One per line, one word each (spaces and # are removed). Meta allows 30 different hashtags per 7 days."
            rows={4}
            value={form.instagram_hashtags}
            onChange={(v) => set('instagram_hashtags', v)}
          />
        </SettingsCard>

        <SettingsCard step="3" title="When and how" description="Runs happen once a day at the time below.">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <label className="block">
              <span className="text-sm font-medium text-default-800">Run time (IST)</span>
              <input
                type="time"
                className="mt-1.5 block min-h-11 w-full min-w-0 rounded-lg border border-default-200 bg-content1 p-2.5"
                value={form.schedule.run_time_ist}
                onChange={(e) => set('schedule', { ...form.schedule, run_time_ist: e.target.value })}
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-default-800">Reel ideas per run</span>
              <span className="block text-xs text-default-500">Between 3 and 9, shared equally across the top 3 trends</span>
              <input
                type="number"
                min={3}
                max={9}
                className="mt-1.5 block min-h-11 w-full min-w-0 rounded-lg border border-default-200 bg-content1 p-2.5"
                value={form.schedule.ideas_per_run}
                onChange={(e) => set('schedule', { ...form.schedule, ideas_per_run: Number(e.target.value) })}
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-default-800">Default language</span>
              <select
                className="mt-1.5 block min-h-11 w-full min-w-0 rounded-lg border border-default-200 bg-content1 p-2.5"
                value={form.language}
                onChange={(e) => set('language', e.target.value)}
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="hinglish">Hinglish</option>
              </select>
            </label>
          </div>
        </SettingsCard>

        <SettingsCard step="4" title="Search terms" description="What the daily research searches for, grouped by Skin, Hair, Gynae and Location.">
          <SearchTermsEditor
            terms={form.search_terms}
            onChange={(terms) => set('search_terms', terms)}
            onReset={resetTerms}
            isResetting={isResetting}
          />
        </SettingsCard>

        <SettingsCard step="5" title="Festivals and offers" description="Diwali, Christmas, New Year, Karwa Chauth or any offer. Research follows them between their dates.">
          <CampaignsEditor campaigns={form.campaigns} onChange={(c) => set('campaigns', c)} />
          {hasBadCampaign && <p className="text-xs text-danger-700">Give every festival a name and a valid date range to save.</p>}
        </SettingsCard>

        <SettingsCard step="6" title="Clinic content" description="The team and rules the research and reel ideas follow. One item per line where noted.">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <TextAreaField
              label="Services"
              hint="One per line: name | what is included | price. Prices are for the team only; reels never show them."
              rows={6}
              value={form.services}
              onChange={(v) => set('services', v)}
              prefilled={prefilled.has('services')}
              onUseDefault={() => set('services', '')}
            />
            <TextAreaField
              label="Brand brief"
              hint="Tone, doctor profile, WhatsApp number, address, map link. Add the doctor's name here; the AI never invents one."
              rows={6}
              value={form.brand_brief}
              onChange={(v) => set('brand_brief', v)}
              prefilled={prefilled.has('brand_brief')}
              onUseDefault={() => set('brand_brief', '')}
            />
            <TextAreaField
              label="Claims rules"
              hint="One banned phrase per line. Ideas that use these are blocked. Prices (₹, Rs, % off) are always blocked."
              rows={6}
              value={form.claims_rules}
              onChange={(v) => set('claims_rules', v)}
              prefilled={prefilled.has('claims_rules')}
              onUseDefault={() => set('claims_rules', '')}
            />
            <TextAreaField
              label="Approved claims"
              hint="One per line. Statements the clinic is happy for reels to use."
              rows={6}
              value={form.approved_claims}
              onChange={(v) => set('approved_claims', v)}
              prefilled={prefilled.has('approved_claims')}
              onUseDefault={() => set('approved_claims', '')}
            />
            <TextAreaField
              label="Approvers"
              hint="Admin emails, one per line. Only these people can approve, reject or mark ideas as shot. Leave empty to let any admin."
              rows={3}
              value={form.approvers}
              onChange={(v) => set('approvers', v)}
            />
            <TextAreaField
              label="Video prompt template"
              hint="Optional. Starting text for every video prompt."
              rows={5}
              value={form.video_prompt_template}
              onChange={(v) => set('video_prompt_template', v)}
              prefilled={prefilled.has('video_prompt_template')}
              onUseDefault={() => set('video_prompt_template', '')}
            />
          </div>
        </SettingsCard>

        <div className="sticky bottom-0 z-20 -mx-1 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-default-200 bg-content1/95 p-4 shadow-lg backdrop-blur">
          <p className="text-sm text-default-600">
            {isDirty ? 'You have unsaved changes.' : 'All changes are saved.'}
          </p>
          <Button type="submit" className="min-h-11 w-full sm:w-auto" isLoading={isSaving} isDisabled={!canView || !isDirty || hasBadCampaign}>
            Save settings
          </Button>
        </div>
      </form>
    </ListPageLayout>
  );
}
