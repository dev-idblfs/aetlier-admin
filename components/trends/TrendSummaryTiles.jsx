'use client';

/** Four headline numbers for the Trends dashboard. */
export default function TrendSummaryTiles({ summary, isLoading }) {
  const tiles = [
    { label: 'Trends found', value: summary.count, hint: 'in the latest run' },
    { label: 'Strongest score', value: summary.top ?? '–', hint: 'out of 100' },
    { label: 'Services covered', value: summary.services, hint: 'clinic services linked to trends' },
    { label: 'Languages', value: summary.languages, hint: 'English, Hindi or Hinglish' },
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((tile) => (
        <div key={tile.label} className="rounded-xl border border-default-200 bg-content1 p-4">
          <dt className="text-xs font-medium text-default-500">{tile.label}</dt>
          <dd className="mt-1 text-2xl font-semibold text-default-900">{isLoading ? '–' : tile.value}</dd>
          <p className="mt-0.5 text-xs text-default-500">{tile.hint}</p>
        </div>
      ))}
    </dl>
  );
}
