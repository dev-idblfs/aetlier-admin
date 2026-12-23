'use client';

import { useState } from 'react';
import { Button, Alert } from '@/components/ui';
import { Edit, ShieldAlert, Tag } from '@/lib/icons';
import { checkIdeaPolicy, ideaPolicy } from '@/lib/trends/policyCheck';
import {
  REVIEW_STATUS_LABEL,
  VIRALITY_NOTE,
  VIRALITY_PART_LABELS,
  blockedReasonText,
  buildCopyText,
  viralityBand,
} from '@/lib/trends/presentation';
import CopyButton from './CopyButton';

const STATUS_STYLE = {
  draft: 'bg-default-100 text-default-700',
  approved: 'bg-success-50 text-success-800',
  shot: 'bg-secondary-50 text-secondary-800',
  rejected: 'bg-danger-50 text-danger-700',
};

const VIRALITY_STYLE = {
  high: 'bg-success-50 text-success-800 ring-success-200',
  medium: 'bg-warning-50 text-warning-800 ring-warning-200',
  low: 'bg-default-100 text-default-700 ring-default-200',
  none: 'bg-default-100 text-default-500 ring-default-200',
};

const CRAFT_LABELS = {
  hook_strength: 'Hook',
  relatability: 'Relatable',
  shareability: 'Shareable',
  trend_fit: 'Trend fit',
  novelty: 'Fresh',
};

/** Virality estimate out of 10 with the parts behind it. */
function ViralityBadge({ score, detail }) {
  const band = viralityBand(score);
  if (score == null) return null;
  const parts = detail?.parts || {};
  return (
    <details className="group">
      <summary
        className={`inline-flex cursor-pointer list-none items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${VIRALITY_STYLE[band.key]}`}
        title={VIRALITY_NOTE}
      >
        Virality {Number(score).toFixed(1)}/10 · {band.label}
      </summary>
      <div className="mt-2 w-full max-w-md space-y-2 rounded-xl bg-default-50 p-3 text-xs text-default-600">
        {Object.entries(VIRALITY_PART_LABELS).map(([key, meta]) => (
          <p key={key}>
            <span className="font-medium text-default-800">
              {meta.label}: {parts[key] == null ? 'no data' : `${parts[key]}/10`}
            </span>{' '}
            {meta.hint}
          </p>
        ))}
        {detail?.craft && Object.keys(detail.craft).length > 0 && (
          <p>
            {Object.entries(CRAFT_LABELS)
              .filter(([key]) => detail.craft[key] != null)
              .map(([key, label]) => `${label} ${detail.craft[key]}`)
              .join(' · ')}
          </p>
        )}
        {detail?.reason && <p className="italic">{detail.reason}</p>}
        {detail?.capped_by_policy && <p>Capped at 3 because the claims policy blocks the current wording.</p>}
        <p>{VIRALITY_NOTE}</p>
      </div>
    </details>
  );
}

const EDIT_FIELDS = [
  { key: 'hook', label: 'Hook', hint: 'The first line viewers hear or read.', rows: 2 },
  { key: 'script', label: 'Script', hint: 'What the doctor or presenter says.', rows: 6 },
  { key: 'caption', label: 'Caption', hint: 'Text posted with the reel.', rows: 3 },
  { key: 'video_prompt', label: 'Video prompt', hint: 'Optional. Visual brief for the video tool.', rows: 3 },
];

function Section({ title, copyText, copyLabel = 'Copy', children }) {
  return (
    <section className="space-y-2 rounded-xl bg-default-50 p-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-default-500">{title}</h4>
        {copyText !== undefined && <CopyButton text={copyText} label={copyLabel} />}
      </div>
      {children}
    </section>
  );
}

/**
 * One reel idea. Shows the whole package (hook, script, shots, caption, CTA,
 * video prompt) with copy buttons, and the review actions for its status.
 */
export default function ReelIdeaCard({ idea, onApprove, onReject, onMarkShot, onSave, isSaving, error }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({});

  const policy = ideaPolicy(idea);
  const isBlocked = policy.status === 'block';
  const status = idea.review_status;
  const draftPolicy = editing ? checkIdeaPolicy({ ...idea, ...draft }) : null;

  const startEdit = () => {
    setDraft({
      hook: idea.hook || '',
      script: idea.script || '',
      caption: idea.caption || '',
      video_prompt: idea.video_prompt || '',
    });
    setEditing(true);
  };

  const save = async () => {
    const saved = await onSave(idea.id, draft);
    if (saved) setEditing(false);
  };

  return (
    <article className="rounded-2xl border border-default-200 bg-content1 p-4 sm:p-5 space-y-4">
      <header className="flex flex-wrap items-center gap-2">
        {idea.trend_topic && (
          <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-1 text-xs text-primary-700">
            <Tag className="h-3.5 w-3.5" />
            {idea.trend_topic}
          </span>
        )}
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLE[status] || STATUS_STYLE.draft}`}>
          {REVIEW_STATUS_LABEL[status] || 'To review'}
        </span>
        <ViralityBadge score={idea.virality_score} detail={idea.virality} />
        <div className="ml-auto">
          <CopyButton text={buildCopyText(idea, 'all')} label="Copy whole idea" />
        </div>
      </header>

      {isBlocked && !editing && (
        <Alert variant="danger" title="Blocked by the claims policy" icon={<ShieldAlert className="h-5 w-5" />}>
          {blockedReasonText(policy)} Edit the idea, then approve it.
        </Alert>
      )}

      {error && <Alert variant="danger" title="Could not save this change">{error}</Alert>}

      {editing ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {EDIT_FIELDS.map((field) => (
            <label key={field.key} className="block">
              <span className="text-sm font-medium text-default-800">{field.label}</span>
              <span className="block text-xs text-default-500">{field.hint}</span>
              <textarea
                className="mt-1 w-full rounded-lg border border-default-200 bg-content1 p-2.5 text-sm focus:border-primary-500 focus:outline-none"
                rows={field.rows}
                value={draft[field.key] ?? ''}
                onChange={(e) => setDraft((d) => ({ ...d, [field.key]: e.target.value }))}
              />
            </label>
          ))}

          {draftPolicy?.status === 'block' && (
            <Alert variant="danger" title="Still blocked by the claims policy">
              {blockedReasonText(draftPolicy)}
            </Alert>
          )}

          <p className="text-xs text-default-500">Saving returns the idea to To review so it can be checked again.</p>
          <div className="flex flex-wrap gap-2 [&>button]:min-h-11 sm:[&>button]:min-h-8">
            <Button type="submit" size="sm" isLoading={isSaving}>Save changes</Button>
            <Button size="sm" variant="ghost" isDisabled={isSaving} onPress={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <>
          <h3 className="text-lg font-semibold leading-snug text-default-900">{idea.hook}</h3>

          <div className="grid gap-3 md:grid-cols-2">
            <Section title="Script" copyText={buildCopyText(idea, 'script')}>
              <p className="whitespace-pre-line text-sm text-default-800">{idea.script}</p>
            </Section>

            <Section title="Shot list" copyText={buildCopyText(idea, 'shots')}>
              {idea.shot_list?.length ? (
                <ol className="list-decimal space-y-1 pl-5 text-sm text-default-800">
                  {idea.shot_list.map((shot, i) => (
                    <li key={i}>{shot}</li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-default-500">No shots listed.</p>
              )}
            </Section>

            <Section title="Caption and hashtags" copyText={buildCopyText(idea, 'caption')}>
              <p className="whitespace-pre-line text-sm text-default-800">{idea.caption}</p>
              {idea.hashtags?.length > 0 && (
                <p className="text-sm text-primary-700">{idea.hashtags.join(' ')}</p>
              )}
            </Section>

            <Section title="On screen and call to action">
              {idea.on_screen_text && (
                <p className="text-sm text-default-800">
                  <span className="font-medium">On-screen text:</span> {idea.on_screen_text}
                </p>
              )}
              {idea.cta && (
                <p className="text-sm text-default-800">
                  <span className="font-medium">Call to action:</span> {idea.cta}
                </p>
              )}
              {!idea.on_screen_text && !idea.cta && <p className="text-sm text-default-500">None set.</p>}
            </Section>
          </div>

          {idea.video_prompt && (
            <details className="group rounded-xl border border-default-200 p-4">
              <summary className="cursor-pointer text-sm font-medium text-default-800">Video prompt</summary>
              <div className="mt-3 space-y-2">
                <p className="whitespace-pre-line text-sm text-default-700">{idea.video_prompt}</p>
                <CopyButton text={buildCopyText(idea, 'prompt')} label="Copy prompt" />
              </div>
            </details>
          )}

          <footer className="flex flex-wrap items-center gap-2 border-t border-default-200 pt-4 [&>button]:min-h-11 sm:[&>button]:min-h-8">
            {status !== 'approved' && status !== 'shot' && (
              <Button
                size="sm"
                isDisabled={isBlocked}
                onPress={() => onApprove(idea.id)}
                title={isBlocked ? 'Edit the wording before approving' : undefined}
              >
                Approve
              </Button>
            )}
            {status === 'approved' && (
              <Button size="sm" variant="secondary" onPress={() => onMarkShot(idea.id)}>
                Mark as shot
              </Button>
            )}
            {status !== 'rejected' && (
              <Button size="sm" variant="danger" onPress={() => onReject(idea.id)}>
                Reject
              </Button>
            )}
            <Button size="sm" variant="ghost" className="border border-default-200" onPress={startEdit}>
              <Edit className="h-4 w-4" />
              Edit
            </Button>
          </footer>
        </>
      )}
    </article>
  );
}
