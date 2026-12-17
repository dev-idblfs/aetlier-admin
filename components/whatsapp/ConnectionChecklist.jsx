'use client';

import { useState } from 'react';
import { Button } from '@/lib/heroui';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import { useWorkspaceAction } from './shared';

const STATUS = {
  ok: { label: 'OK', className: 'bg-emerald-100 text-emerald-800' },
  warning: { label: 'Check', className: 'bg-amber-100 text-amber-900' },
  failed: { label: 'Fix', className: 'bg-red-100 text-red-800' },
  unknown: { label: 'Not checked', className: 'bg-gray-100 text-gray-700' },
};
const META_HELP = 'Open the Meta app dashboard, then WhatsApp, then Configuration. Check the webhook address and tick every webhook field listed here.';

/**
 * One row per check on the Connection page. Each failing row has the action that fixes it.
 * "reconnect" scrolls to the connect form; "open_meta" shows the instruction, because the
 * Meta dashboard cannot be changed from this app.
 */
export default function ConnectionChecklist({ canUpdate, onReconnect }) {
  const status = useGetWhatsAppWorkspaceQuery({ resource: 'connection/status' });
  const [run, { isLoading }] = useWorkspaceAction();
  const [help, setHelp] = useState(null);
  const [error, setError] = useState('');

  const act = async (fix) => {
    setError('');
    if (fix === 'reconnect') return onReconnect?.();
    if (fix === 'open_meta') return setHelp((h) => (h ? null : META_HELP));
    const requests = {
      subscribe: { resource: 'connection/subscription' },
      sync: { resource: 'connection/sync' },
      check_token: { resource: 'connection/token-check' },
    };
    try {
      await run(requests[fix], null, { quiet: true });
      status.refetch();
    } catch (e) {
      setError(getApiErrorMessage(e, 'That did not work. Try again.'));
    }
    return undefined;
  };

  if (status.isLoading) return <p className="text-sm text-gray-500">Checking the connection…</p>;
  if (status.error) return <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(status.error, 'Could not check the connection')}</p>;
  const rows = status.data?.checklist || [];
  const problems = rows.filter((r) => r.status === 'failed' || r.status === 'warning').length;

  return (
    <section aria-labelledby="connection-checklist" className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="connection-checklist" className="font-semibold text-gray-900">Connection checklist</h2>
        <Button size="sm" variant="light" onPress={status.refetch} isLoading={status.isFetching}>Check again</Button>
      </div>
      <p className="text-sm text-gray-500" aria-live="polite">
        {problems ? `${problems} ${problems === 1 ? 'item needs' : 'items need'} attention.` : 'Everything needed for sending is in place.'}
      </p>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <ul className="divide-y divide-gray-100">
        {rows.map((item) => {
          const chip = STATUS[item.status] || STATUS.unknown;
          return (
            <li key={item.key} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-gray-900">{item.label}</p>
                {item.detail && <p className="text-sm text-gray-600">{item.detail}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${chip.className}`}>{chip.label}</span>
                {item.fix && canUpdate && (
                  <Button size="sm" variant="flat" isLoading={isLoading} onPress={() => act(item.fix)}>
                    {FIX_LABEL[item.fix] || 'Fix'}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {help && <p role="note" className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700">{help}</p>}
    </section>
  );
}

const FIX_LABEL = {
  subscribe: 'Subscribe app',
  sync: 'Sync now',
  check_token: 'Check token',
  reconnect: 'Reconnect',
  open_meta: 'How to fix',
};
