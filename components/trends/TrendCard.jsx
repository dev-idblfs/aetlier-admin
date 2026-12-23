'use client';

import {
  LANGUAGE_LABEL,
  META_ANGLE_LABEL,
  META_ANGLE_NOTE,
  OUTLOOK_INFO,
  OUTLOOK_NOTE,
  SCORE_PART_LABELS,
  describeGrowth,
  humanize,
  scoreBand,
} from '@/lib/trends/presentation';
import { ExternalLink } from '@/lib/icons';

const BAND_STYLE = {
  hot: 'bg-danger-50 text-danger-700 ring-danger-200',
  rising: 'bg-warning-50 text-warning-700 ring-warning-200',
  steady: 'bg-default-100 text-default-600 ring-default-200',
};

const BAR_STYLE = {
  hot: 'bg-danger-500',
  rising: 'bg-warning-500',
  steady: 'bg-default-400',
};

/** One trend: what it is, why now, how strong, and where it came from. */
export default function TrendCard({ item }) {
  const band = scoreBand(item.score);
  const width = Math.max(0, Math.min(100, Number(item.score) || 0));
  const sources = item.evidence || [];
  const parts = item.score_parts_json?.parts || null;
  const details = item.score_parts_json?.details || {};
  const outlook = item.outlook_json || null;
  const outlookInfo = outlook ? OUTLOOK_INFO[outlook.label] : null;

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-default-200 bg-content1 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-full bg-default-100 px-2 py-0.5 text-xs text-default-700">
              {LANGUAGE_LABEL[item.language] || humanize(item.language)}
            </span>
            <span
              className="rounded-full bg-success-50 px-2 py-0.5 text-xs text-success-700"
              title={META_ANGLE_NOTE}
            >
              {META_ANGLE_LABEL}
            </span>
            {item.service && (
              <span className="rounded-full bg-primary-50 px-2 py-0.5 text-xs text-primary-700">
                {humanize(item.service)}
              </span>
            )}
          </div>
          <h3 className="text-base font-semibold leading-snug text-default-900">{item.topic}</h3>
        </div>

        <div className={`shrink-0 rounded-xl px-3 py-2 text-center ring-1 ${BAND_STYLE[band.key]}`}>
          <p className="text-xl font-bold leading-none">{item.score}</p>
          <p className="mt-1 text-[11px] font-medium">{band.label}</p>
        </div>
      </div>

      <div className="space-y-1.5">
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-default-100"
          role="meter"
          aria-label="Trend score"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={width}
        >
          <div className={`h-full rounded-full ${BAR_STYLE[band.key]}`} style={{ width: `${width}%` }} />
        </div>
      </div>

      {outlookInfo && (
        <div className="space-y-1" title={OUTLOOK_NOTE}>
          <p className="text-xs font-medium text-default-500">Next 3 days (rule of thumb)</p>
          <p className="text-sm text-default-800">
            <span className="font-semibold">{outlookInfo.label}.</span> {outlook.reason}
          </p>
        </div>
      )}

      {parts && (
        <details className="rounded-xl bg-default-50 p-3 text-sm">
          <summary className="cursor-pointer text-xs font-medium text-default-600">
            How this score was made
          </summary>
          <dl className="mt-2 space-y-2">
            {Object.entries(SCORE_PART_LABELS).map(([key, meta]) => (
              <div key={key}>
                <dt className="text-xs font-medium text-default-700">
                  {meta.label}: {parts[key] == null ? 'not measured' : parts[key]}
                </dt>
                <dd className="text-xs text-default-500">
                  {key === 'growth' ? describeGrowth(details.growth) : meta.hint}
                  {key === 'growth' && item.score_parts_json?.growth_adjustment
                    ? ` Score change: ${item.score_parts_json.growth_adjustment > 0 ? '+' : ''}${item.score_parts_json.growth_adjustment}.`
                    : ''}
                </dd>
              </div>
            ))}
            {item.score_parts_json?.model_opinion != null && (
              <dd className="text-xs text-default-500">
                The model&apos;s own rating was {item.score_parts_json.model_opinion}. It is not used in the score.
              </dd>
            )}
          </dl>
        </details>
      )}

      {item.angle && (
        <div>
          <p className="text-xs font-medium text-default-500">What to film</p>
          <p className="mt-0.5 text-sm text-default-700">{item.angle}</p>
        </div>
      )}

      {item.why_now && (
        <div>
          <p className="text-xs font-medium text-default-500">Why it is trending now</p>
          <p className="mt-0.5 text-sm text-default-700">{item.why_now}</p>
        </div>
      )}

      {sources.length > 0 && (
        <div className="mt-auto">
          <p className="text-xs font-medium text-default-500">
            {sources.length === 1 ? 'Source' : `Sources (${sources.length})`}
          </p>
          <ul className="mt-1 space-y-1">
            {sources.map((source) => (
              <li key={source.url} className="min-w-0">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1 text-sm text-primary-700 hover:underline"
                >
                  <span className="truncate">{source.title || source.url}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}
