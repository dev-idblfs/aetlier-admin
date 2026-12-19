'use client';

export const dynamic = 'force-dynamic';

import { useSelector } from 'react-redux';
import { Alert, Button, ListPageLayout } from '@/components/ui';
import { isAdmin } from '@/utils/permissions';
import {
  useGetTrendItemsQuery,
  useGetTrendRunsQuery,
  useRunTrendsNowMutation,
} from '@/redux/services/api';

const LANGUAGE_LABEL = { en: 'English', hi: 'Hindi', hinglish: 'Hinglish' };

export default function TrendsPage() {
  const { user } = useSelector((state) => state.auth);
  const canView = isAdmin(user);

  const { data: runsData, isLoading: runsLoading } = useGetTrendRunsQuery({ limit: 5 }, { skip: !canView });
  const { data: itemsData, isLoading: itemsLoading, error } = useGetTrendItemsQuery({}, { skip: !canView });
  const [runNow, { isLoading: isRunning, error: runError }] = useRunTrendsNowMutation();

  const runs = runsData?.items ?? runsData ?? [];
  const items = itemsData?.items ?? itemsData ?? [];
  const latest = runs[0];

  return (
    <ListPageLayout
      title="Trends"
      breadcrumbs={[{ label: 'Trends' }]}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-default-200 bg-content1 p-4">
          <div className="text-sm text-default-500">
            {latest
              ? `Last run: ${latest.run_date} · ${latest.status}${latest.error ? ` · ${latest.error}` : ''}`
              : runsLoading ? 'Loading runs…' : 'No runs yet.'}
          </div>
          <Button variant="primary" size="sm" isLoading={isRunning} onPress={() => runNow()}>
            Run now
          </Button>
        </div>

        {runError && <Alert variant="error" title="Run failed to start">{runError?.data?.detail || 'Try again.'}</Alert>}
        {error && <Alert variant="error" title="Could not load trends">Try refreshing the page.</Alert>}

        <div className="rounded-xl border border-default-200 bg-content1 divide-y divide-default-200">
          {itemsLoading && <p className="p-4 text-sm text-default-500">Loading trends…</p>}
          {!itemsLoading && items.length === 0 && (
            <p className="p-4 text-sm text-default-500">No trends for the latest run.</p>
          )}
          {items.map((item) => (
            <article key={item.id} className="p-4 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-default-900">{item.topic}</h3>
                <span className="rounded-full bg-default-100 px-2 py-0.5 text-xs">{LANGUAGE_LABEL[item.language] || item.language}</span>
                <span className="rounded-full bg-primary-50 px-2 py-0.5 text-xs text-primary-700">{item.service}</span>
                <span className="ml-auto text-sm font-medium">Score {item.score}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-default-100">
                <div className="h-1.5 rounded-full bg-primary-500" style={{ width: `${Math.min(100, item.score)}%` }} />
              </div>
              <p className="text-sm text-default-600">{item.why_now}</p>
              <ul className="flex flex-wrap gap-3 text-xs">
                {(item.evidence || []).map((source) => (
                  <li key={source.url}>
                    <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-primary-600 underline">
                      {source.title || source.url}
                    </a>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </ListPageLayout>
  );
}
