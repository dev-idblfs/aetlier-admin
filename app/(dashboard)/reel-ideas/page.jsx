'use client';

export const dynamic = 'force-dynamic';

import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Alert, Button, ListPageLayout } from '@/components/ui';
import { isAdmin } from '@/utils/permissions';
import { checkIdeaPolicy } from '@/lib/trends/policyCheck';
import { useGetReelIdeasQuery, useUpdateReelIdeaMutation } from '@/redux/services/api';

const STATUS_FILTERS = ['draft', 'approved', 'shot', 'rejected'];

export default function ReelIdeasPage() {
  const { user } = useSelector((state) => state.auth);
  const canView = isAdmin(user);

  const [status, setStatus] = useState('draft');
  const [showBlocked, setShowBlocked] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({});

  const { data, isLoading, error } = useGetReelIdeasQuery({ status }, { skip: !canView });
  const [updateIdea, { isLoading: isSaving }] = useUpdateReelIdeaMutation();

  const ideas = useMemo(() => {
    const list = data?.items ?? data ?? [];
    return list.map((idea) => ({ ...idea, policy: checkIdeaPolicy(idea) }));
  }, [data]);

  const visible = ideas.filter((idea) => showBlocked || idea.policy.status !== 'block');

  const act = (id, patch) => updateIdea({ id, ...patch });

  const copyPrompt = async (idea) => {
    if (idea.video_prompt && navigator.clipboard) await navigator.clipboard.writeText(idea.video_prompt);
  };

  const startEdit = (idea) => {
    setEditingId(idea.id);
    setDraft({ hook: idea.hook, script: idea.script, caption: idea.caption, video_prompt: idea.video_prompt || '' });
  };

  const saveEdit = async (id) => {
    await act(id, { ...draft, review_status: 'draft' });
    setEditingId(null);
  };

  return (
    <ListPageLayout title="Reel ideas" breadcrumbs={[{ label: 'Reel ideas' }]}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_FILTERS.map((value) => (
            <Button
              key={value}
              size="sm"
              variant={status === value ? 'primary' : 'outline'}
              onPress={() => setStatus(value)}
            >
              {value}
            </Button>
          ))}
          <label className="ml-auto flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showBlocked} onChange={(e) => setShowBlocked(e.target.checked)} />
            Show blocked by policy
          </label>
        </div>

        {error && <Alert variant="error" title="Could not load reel ideas">Try refreshing the page.</Alert>}
        {isLoading && <p className="text-sm text-default-500">Loading…</p>}
        {!isLoading && visible.length === 0 && <p className="text-sm text-default-500">No ideas in this view.</p>}

        <div className="grid gap-4 md:grid-cols-2">
          {visible.map((idea) => (
            <article key={idea.id} className="rounded-xl border border-default-200 bg-content1 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs text-default-500">{idea.trend_topic}</p>
                {idea.policy.status === 'block' && (
                  <span className="rounded-full bg-danger-100 px-2 py-0.5 text-xs text-danger-800">
                    Blocked: {idea.policy.reasons.map((r) => r.phrase).join(', ')}
                  </span>
                )}
              </div>

              {editingId === idea.id ? (
                <div className="space-y-2">
                  {['hook', 'script', 'caption', 'video_prompt'].map((field) => (
                    <label key={field} className="block text-xs font-medium text-default-600">
                      {field.replace('_', ' ')}
                      <textarea
                        className="mt-1 w-full rounded-lg border border-default-200 p-2 text-sm"
                        rows={field === 'script' ? 5 : 2}
                        value={draft[field] ?? ''}
                        onChange={(e) => setDraft((d) => ({ ...d, [field]: e.target.value }))}
                      />
                    </label>
                  ))}
                  <div className="flex gap-2">
                    <Button size="sm" isLoading={isSaving} onPress={() => saveEdit(idea.id)}>Save</Button>
                    <Button size="sm" variant="outline" onPress={() => setEditingId(null)}>Cancel</Button>
                  </div>
                </div>
              ) : (
                <>
                  <h3 className="font-semibold text-default-900">{idea.hook}</h3>
                  <p className="whitespace-pre-line text-sm text-default-700">{idea.script}</p>
                  <div>
                    <p className="text-xs font-medium text-default-500">Shot list</p>
                    <ol className="list-decimal pl-5 text-sm">
                      {idea.shot_list.map((shot, i) => <li key={i}>{shot}</li>)}
                    </ol>
                  </div>
                  <p className="text-sm"><span className="font-medium">Caption:</span> {idea.caption}</p>
                  <p className="text-sm"><span className="font-medium">CTA:</span> {idea.cta}</p>
                </>
              )}

              {editingId !== idea.id && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {idea.review_status !== 'approved' && (
                    <Button size="sm" onPress={() => act(idea.id, { review_status: 'approved' })}>Approve</Button>
                  )}
                  {idea.review_status !== 'rejected' && (
                    <Button size="sm" variant="outline" onPress={() => act(idea.id, { review_status: 'rejected' })}>Reject</Button>
                  )}
                  {idea.review_status === 'approved' && (
                    <Button size="sm" variant="outline" onPress={() => act(idea.id, { review_status: 'shot' })}>Mark as shot</Button>
                  )}
                  <Button size="sm" variant="outline" onPress={() => startEdit(idea)}>Edit</Button>
                  {idea.video_prompt && (
                    <Button size="sm" variant="outline" onPress={() => copyPrompt(idea)}>Copy prompt</Button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </ListPageLayout>
  );
}
