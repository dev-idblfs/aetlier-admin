'use client';

export const dynamic = 'force-dynamic';

import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Alert, Button, ListPageLayout } from '@/components/ui';
import { isAdmin } from '@/utils/permissions';
import {
  useGetTrendItemsQuery,
  useGetTrendRunsQuery,
  useRunTrendsNowMutation,
} from '@/redux/services/api';
import { LANGUAGE_LABEL, summariseTrends } from '@/lib/trends/presentation';
import RunStatusCard from '@/components/trends/RunStatusCard';
import TrendSummaryTiles from '@/components/trends/TrendSummaryTiles';
import TrendCard from '@/components/trends/TrendCard';

const LANGUAGE_FILTERS = [
  { value: 'all', label: 'All languages' },
  ...Object.entries(LANGUAGE_LABEL).map(([value, label]) => ({ value, label })),
];

export default function TrendsPage() {
  const { user } = useSelector((state) => state.auth);
  const canView = isAdmin(user);
  const [language, setLanguage] = useState('all');

  const { data: runsData, isLoading: runsLoading } = useGetTrendRunsQuery({ limit: 5 }, { skip: !canView });
  const { data: itemsData, isLoading: itemsLoading, error } = useGetTrendItemsQuery({}, { skip: !canView });
  const [runNow, { isLoading: isRunning, error: runError }] = useRunTrendsNowMutation();

  const runs = useMemo(() => runsData?.items ?? runsData ?? [], [runsData]);
  const items = useMemo(() => itemsData?.items ?? itemsData ?? [], [itemsData]);
  const latest = runs[0];

  const summary = useMemo(() => summariseTrends(items), [items]);
  const visible = useMemo(
    () => [...items]
      .filter((item) => language === 'all' || item.language === language)
      .sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0)),
    [items, language],
  );

  return (
    <ListPageLayout title="Trends" breadcrumbs={[{ label: 'Trends' }]}>
      <div className="space-y-5">
        <RunStatusCard
          run={latest}
          isLoading={runsLoading}
          isRunning={isRunning}
          onRunNow={() => runNow()}
          runError={runError}
        />

        {error && <Alert variant="danger" title="Could not load trends">Try refreshing the page.</Alert>}

        <TrendSummaryTiles summary={summary} isLoading={itemsLoading} />

        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-default-900">Trends in the latest run</h2>
              <p className="text-sm text-default-500">Sorted by score. Each trend links to the news or data behind it.</p>
              <p className="mt-1 text-xs text-default-500">
                Reels publish on Instagram and Facebook only. Google and web search are demand signals. Instagram
                hashtag data comes from the clinic&apos;s own account. Facebook fit is judged from the topic.
              </p>
            </div>
            {items.length > 0 && (
              <div role="group" aria-label="Filter by language" className="flex flex-wrap gap-1.5">
                {LANGUAGE_FILTERS.map((option) => (
                  <Button
                    key={option.value}
                    size="sm"
                    variant={language === option.value ? 'primary' : 'ghost'}
                    className={`min-h-11 sm:min-h-8 ${language === option.value ? '' : 'border border-default-200'}`}
                    aria-pressed={language === option.value}
                    onPress={() => setLanguage(option.value)}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
            )}
          </div>

          {itemsLoading && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Loading trends">
              {[0, 1, 2].map((n) => (
                <div key={n} className="h-56 animate-pulse rounded-2xl bg-default-100" />
              ))}
            </div>
          )}

          {!itemsLoading && items.length === 0 && (
            <div className="rounded-2xl border border-dashed border-default-300 bg-content1 p-8 text-center">
              <h3 className="font-semibold text-default-900">
                {latest ? 'The latest run found no trends' : 'No research yet'}
              </h3>
              <p className="mx-auto mt-1 max-w-md text-sm text-default-500">
                {latest
                  ? 'Try Run now again in a little while. If this keeps happening, check the API keys in Settings.'
                  : 'Press Run now to look for this week\'s trends for the clinic.'}
              </p>
            </div>
          )}

          {!itemsLoading && items.length > 0 && visible.length === 0 && (
            <p className="rounded-xl bg-default-50 p-4 text-sm text-default-600">
              No trends in this language. Choose another filter above.
            </p>
          )}

          {visible.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visible.map((item) => (
                <TrendCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </section>
      </div>
    </ListPageLayout>
  );
}
