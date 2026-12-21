'use client';

import { Alert, Button } from '@/components/ui';
import { describeRun } from '@/lib/trends/presentation';

const DOT = {
  primary: 'bg-primary-600',
  success: 'bg-green-600',
  warning: 'bg-amber-500',
  danger: 'bg-red-600',
  default: 'bg-default-400',
};

/** Top of the Trends page: the last run in plain words, and the Run now action. */
export default function RunStatusCard({ run, isLoading, isRunning, onRunNow, runError }) {
  const status = describeRun(run);

  return (
    <section className="rounded-2xl border border-default-200 bg-content1 p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-default-500">Last research run</p>
          <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOT[status.tone]}`} aria-hidden="true" />
            <h2 className="text-lg font-semibold text-default-900">
              {isLoading ? 'Loading…' : status.title}
            </h2>
          </div>
          <p className="text-sm text-default-600">{isLoading ? ' ' : status.detail}</p>
        </div>

        <div className="flex w-full flex-col items-start gap-1 sm:w-auto sm:items-end">
          <Button variant="primary" size="md" className="min-h-11 w-full sm:w-auto" isLoading={isRunning} onPress={onRunNow}>
            {isRunning ? 'Starting…' : 'Run now'}
          </Button>
          <p className="text-xs text-default-500">Looks for new trends. Takes a few minutes.</p>
        </div>
      </div>

      {status.error && (
        <details className="rounded-lg bg-danger-50 p-3 text-sm text-danger-800">
          <summary className="cursor-pointer font-medium">Show technical details</summary>
          <p className="mt-2 break-words font-mono text-xs">{status.error}</p>
        </details>
      )}

      {runError && (
        <Alert variant="danger" title="The run could not start">
          {runError?.data?.detail || 'Check your connection and try again.'}
        </Alert>
      )}
    </section>
  );
}
