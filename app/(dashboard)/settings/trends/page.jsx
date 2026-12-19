'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Alert, Button, ListPageLayout } from '@/components/ui';
import { isAdmin } from '@/utils/permissions';
import { useGetTrendSettingsQuery, useUpdateTrendSettingsMutation } from '@/redux/services/api';

const SOURCE_KEYS = ['tavily', 'youtube', 'trends', 'instagram'];
const ENV_KEYS = ['ANTHROPIC_API_KEY', 'TAVILY_API_KEY', 'YOUTUBE_API_KEY', 'INSTAGRAM_ACCESS_TOKEN'];

const EMPTY = {
  seed_terms: '',
  services: '',
  brand_brief: '',
  claims_rules: '',
  sources: Object.fromEntries(SOURCE_KEYS.map((k) => [k, { enabled: true, daily_cap: 5 }])),
  schedule: { run_time_ist: '06:00', ideas_per_run: 3 },
  language: 'hinglish',
  video_prompt_template: '',
  approvers: '',
};

const lines = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean);

function toForm(s) {
  if (!s) return EMPTY;
  return {
    seed_terms: (s.seed_terms || []).join('\n'),
    services: (s.services || []).join('\n'),
    brand_brief: s.brand_brief || '',
    claims_rules: (s.claims_rules || []).join('\n'),
    sources: { ...EMPTY.sources, ...(s.sources || {}) },
    schedule: { ...EMPTY.schedule, ...(s.schedule || {}) },
    language: s.language || 'hinglish',
    video_prompt_template: s.video_prompt_template || '',
    approvers: (s.approvers || []).join('\n'),
  };
}

export default function TrendSettingsPage() {
  const { user } = useSelector((state) => state.auth);
  const canView = isAdmin(user);
  const { data, isLoading, error } = useGetTrendSettingsQuery(undefined, { skip: !canView });
  const [saveSettings, { isLoading: isSaving, isSuccess, error: saveError }] = useUpdateTrendSettingsMutation();
  const [edits, setForm] = useState(null);
  const form = edits ?? toForm(data?.settings);

  const set = (key, value) => setForm({ ...form, [key]: value });
  const setSource = (key, patch) =>
    setForm({ ...form, sources: { ...form.sources, [key]: { ...form.sources[key], ...patch } } });

  const submit = (e) => {
    e.preventDefault();
    saveSettings({
      seed_terms: lines(form.seed_terms),
      services: lines(form.services),
      brand_brief: form.brand_brief,
      claims_rules: lines(form.claims_rules),
      sources: form.sources,
      schedule: form.schedule,
      language: form.language,
      video_prompt_template: form.video_prompt_template,
      approvers: lines(form.approvers),
    });
  };

  const field = (label, key, rows = 3) => (
    <label className="block text-sm font-medium text-default-700">
      {label}
      <textarea
        className="mt-1 w-full rounded-lg border border-default-200 p-2 text-sm font-normal"
        rows={rows}
        value={form[key]}
        onChange={(e) => set(key, e.target.value)}
      />
    </label>
  );

  return (
    <ListPageLayout title="Trends settings" breadcrumbs={[{ label: 'Settings', href: '/settings' }, { label: 'Trends' }]}>
      <form onSubmit={submit} className="space-y-6 rounded-xl border border-default-200 bg-content1 p-6">
        {error && <Alert variant="error" title="Could not load settings">Try refreshing the page.</Alert>}
        {saveError && <Alert variant="error" title="Save failed">{saveError?.data?.detail || 'Try again.'}</Alert>}
        {isSuccess && <Alert variant="success" title="Saved" />}
        {isLoading && <p className="text-sm text-default-500">Loading…</p>}

        <section className="space-y-1 rounded-lg bg-default-50 p-4">
          <h3 className="font-semibold">API keys</h3>
          <p className="text-xs text-default-500">Keys are set on the server environment. Only the status is shown here.</p>
          <ul className="text-sm">
            {ENV_KEYS.map((name) => (
              <li key={name}>
                {name}: {data?.env_keys?.[name] ? 'set' : 'not set'}
              </li>
            ))}
          </ul>
        </section>

        {field('Seed terms (one per line; English, Hindi, Hinglish)', 'seed_terms', 6)}
        {field('Services (one per line: name | price | what is included)', 'services', 6)}
        {field('Brand brief (tone, doctor profile, WhatsApp number, address, map link)', 'brand_brief', 6)}
        {field('Claims rules (one banned phrase per line)', 'claims_rules', 6)}
        {field('Approvers (admin emails, one per line)', 'approvers', 3)}
        {field('Video prompt template (optional)', 'video_prompt_template', 4)}

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-default-700">Sources and daily caps</legend>
          {SOURCE_KEYS.map((key) => (
            <div key={key} className="flex items-center gap-3 text-sm">
              <label className="flex items-center gap-2 w-32">
                <input
                  type="checkbox"
                  checked={form.sources[key].enabled}
                  onChange={(e) => setSource(key, { enabled: e.target.checked })}
                />
                {key}
              </label>
              <input
                type="number"
                min={0}
                className="w-24 rounded-lg border border-default-200 p-1"
                value={form.sources[key].daily_cap}
                onChange={(e) => setSource(key, { daily_cap: Number(e.target.value) })}
              />
              <span className="text-default-500">calls per day</span>
            </div>
          ))}
        </fieldset>

        <div className="grid gap-4 md:grid-cols-3">
          <label className="block text-sm font-medium text-default-700">
            Run time (IST)
            <input
              type="time"
              className="mt-1 w-full rounded-lg border border-default-200 p-2"
              value={form.schedule.run_time_ist}
              onChange={(e) => set('schedule', { ...form.schedule, run_time_ist: e.target.value })}
            />
          </label>
          <label className="block text-sm font-medium text-default-700">
            Reel ideas per run (3 to 5)
            <input
              type="number"
              min={3}
              max={5}
              className="mt-1 w-full rounded-lg border border-default-200 p-2"
              value={form.schedule.ideas_per_run}
              onChange={(e) => set('schedule', { ...form.schedule, ideas_per_run: Number(e.target.value) })}
            />
          </label>
          <label className="block text-sm font-medium text-default-700">
            Default language
            <select
              className="mt-1 w-full rounded-lg border border-default-200 p-2"
              value={form.language}
              onChange={(e) => set('language', e.target.value)}
            >
              <option value="en">English</option>
              <option value="hi">Hindi</option>
              <option value="hinglish">Hinglish</option>
            </select>
          </label>
        </div>

        <Button type="submit" isLoading={isSaving} isDisabled={!canView}>Save settings</Button>
      </form>
    </ListPageLayout>
  );
}
