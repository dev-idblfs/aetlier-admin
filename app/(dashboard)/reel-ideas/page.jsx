'use client';

export const dynamic = 'force-dynamic';

import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Alert, Button, ListPageLayout } from '@/components/ui';
import { isAdmin } from '@/utils/permissions';
import { ideaPolicy } from '@/lib/trends/policyCheck';
import { REVIEW_TABS } from '@/lib/trends/presentation';
import { useGetReelIdeasQuery, useUpdateReelIdeaMutation } from '@/redux/services/api';
import ReelIdeaCard from '@/components/trends/ReelIdeaCard';

export default function ReelIdeasPage() {
  const { user } = useSelector((state) => state.auth);
  const canView = isAdmin(user);

  const [status, setStatus] = useState('draft');
  const [showBlocked, setShowBlocked] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [sort, setSort] = useState('virality');
  const [onlyHigh, setOnlyHigh] = useState(false);
  const [latestOnly, setLatestOnly] = useState(true);

  const { data, isLoading, error } = useGetReelIdeasQuery(
    { status, sort, latest_run: latestOnly, ...(onlyHigh ? { min_virality: 7 } : {}) },
    { skip: !canView },
  );
  const [updateIdea, { isLoading: isSaving }] = useUpdateReelIdeaMutation();

  const ideas = useMemo(() => {
    const list = data?.items ?? data ?? [];
    return list.map((idea) => ({ ...idea, policy: ideaPolicy(idea) }));
  }, [data]);

  const blockedCount = ideas.filter((idea) => idea.policy.status === 'block').length;
  const visible = ideas.filter((idea) => showBlocked || idea.policy.status !== 'block');
  const activeTab = REVIEW_TABS.find((tab) => tab.value === status);

  const act = async (id, patch) => {
    setSaveError('');
    try {
      await updateIdea({ id, ...patch }).unwrap();
    } catch (err) {
      setSaveError(err?.data?.detail || 'Try again in a moment.');
    }
  };

  const saveEdit = async (id, draft) => {
    setSaveError('');
    try {
      await updateIdea({ id, ...draft, review_status: 'draft' }).unwrap();
      return true;
    } catch (err) {
      setSaveError(err?.data?.detail || 'Try again in a moment.');
      return false;
    }
  };

  return (
    <ListPageLayout
      title="Reel ideas"
      breadcrumbs={[{ label: 'Reel ideas' }]}
    >
      <div className="space-y-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div role="tablist" aria-label="Filter ideas by review status" className="flex flex-wrap gap-1.5 rounded-xl bg-default-100 p-1">
            {REVIEW_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={status === tab.value}
                onClick={() => setStatus(tab.value)}
                className={`min-h-11 rounded-lg px-3 py-1.5 text-sm font-medium sm:min-h-0 transition-colors ${
                  status === tab.value
                    ? 'bg-content1 text-default-900 shadow-sm'
                    : 'text-default-600 hover:text-default-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm text-default-700">
            <label className="flex items-center gap-2">
              <span>Sort by</span>
              <select
                className="min-h-11 rounded-lg border border-default-200 bg-content1 px-2 sm:min-h-9"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="virality">Highest virality</option>
                <option value="newest">Newest</option>
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary-600"
                checked={onlyHigh}
                onChange={(e) => setOnlyHigh(e.target.checked)}
              />
              <span>Virality 7+ only</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary-600"
                checked={latestOnly}
                onChange={(e) => setLatestOnly(e.target.checked)}
              />
              <span>Latest run only</span>
            </label>
          </div>

          <label className="flex items-start gap-2 text-sm text-default-700">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-primary-600"
              checked={showBlocked}
              onChange={(e) => setShowBlocked(e.target.checked)}
            />
            <span>
              Show ideas blocked by the claims policy
              {blockedCount > 0 && !showBlocked && (
                <span className="block text-xs text-default-500">{blockedCount} hidden in this view</span>
              )}
            </span>
          </label>
        </div>

        {error && <Alert variant="danger" title="Could not load reel ideas">Try refreshing the page.</Alert>}
        {saveError && <Alert variant="danger" title="Could not update this idea">{saveError}</Alert>}

        {isLoading && (
          <div className="space-y-4">
            {[0, 1].map((n) => (
              <div key={n} className="h-72 animate-pulse rounded-2xl bg-default-100" />
            ))}
          </div>
        )}

        {!isLoading && !error && visible.length === 0 && (
          <div className="rounded-2xl border border-dashed border-default-300 bg-content1 p-8 text-center">
            <p className="text-sm text-default-600">
              {blockedCount > 0 && !showBlocked
                ? `All ${blockedCount} idea${blockedCount === 1 ? ' here is' : 's here are'} blocked by the claims policy. Tick "Show ideas blocked by the claims policy" to review them.`
                : latestOnly
                  ? 'Nothing here from the latest run. Untick "Latest run only" to see older ideas.'
                  : activeTab?.empty}
            </p>
          </div>
        )}

        <div className="space-y-4">
          {visible.map((idea) => (
            <ReelIdeaCard
              key={idea.id}
              idea={idea}
              isSaving={isSaving}
              onApprove={(id) => act(id, { review_status: 'approved' })}
              onReject={(id) => act(id, { review_status: 'rejected' })}
              onMarkShot={(id) => act(id, { review_status: 'shot' })}
              onSave={saveEdit}
            />
          ))}
        </div>
      </div>
    </ListPageLayout>
  );
}
