'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input } from '@/lib/heroui';
import { Copy } from '@/lib/icons';
import { ConfirmModal, LinkButton, SectionCard, StatusBadge } from '@/components/ui';
import {
  useConnectGoogleCalendarMutation,
  useCreateCalendarFeedMutation,
  useDeleteCalendarFeedMutation,
  useDisconnectGoogleCalendarMutation,
} from '@/redux/services/calendarApi';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { formatInstant } from '@/features/marketplace/format';
import { copyText } from '@/features/appointments/utils';
import { connectionState } from './connectionState';

const CONFIRMATIONS = {
  disconnect: {
    title: 'Disconnect Google Calendar',
    message: 'Appointments will stop syncing to this Google account.',
    confirmLabel: 'Disconnect',
  },
  rotate: {
    title: 'Create a new link',
    message: 'The old link stops working. Calendars subscribed to it must be added again.',
    confirmLabel: 'New link',
  },
  remove: {
    title: 'Remove subscribe link',
    message: 'Calendars subscribed to this link stop updating.',
    confirmLabel: 'Remove link',
  },
};

/** One calendar owner (`me` or `clinic`): Google sync and the subscribe link. */
export default function ConnectionCard({ owner, title, description, connection, googleAvailable }) {
  const [confirming, setConfirming] = useState(null);
  const [connect, connectState] = useConnectGoogleCalendarMutation();
  const [disconnect, disconnectState] = useDisconnectGoogleCalendarMutation();
  const [createFeed, createState] = useCreateCalendarFeedMutation();
  const [deleteFeed, deleteState] = useDeleteCalendarFeedMutation();

  const {
    connected, needsReconnect, removalPending, ownerUnrecorded, canConnect,
    connectLabel, connectedBy, showRemovalWarning,
  } = connectionState(owner, connection);
  const feedUrl = connection?.feed_url;

  const run = async (action, success) => {
    try {
      const result = await action.unwrap();
      if (success) toast.success(success);
      return result;
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not update the calendar connection'));
      return null;
    }
  };

  const handleConnect = async () => {
    const result = await run(connect(owner));
    if (result?.authorization_url) window.location.assign(result.authorization_url);
  };

  const handleConfirm = async () => {
    if (confirming === 'disconnect') await run(disconnect(owner), 'Google Calendar disconnected');
    if (confirming === 'rotate') await run(createFeed(owner), 'New link created');
    if (confirming === 'remove') await run(deleteFeed(owner), 'Link removed');
    setConfirming(null);
  };

  const handleCopy = async () => {
    if (await copyText(feedUrl)) toast.success('Link copied');
    else toast.error('Could not copy. Select the link and copy it.');
  };

  return (
    <SectionCard title={title} description={description}>
      <div className="space-y-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-gray-900">Google Calendar</h3>
            {removalPending ? (
              <StatusBadge status="pending" label="Removal pending" />
            ) : needsReconnect ? (
              <StatusBadge status="pending" label="Reconnect needed" />
            ) : connection?.status === 'error' ? (
              <StatusBadge status="failed" label="Sync failing" />
            ) : (
              <StatusBadge status={connected ? 'active' : 'inactive'} label={connected ? 'Connected' : 'Not connected'} />
            )}
          </div>
          {connection?.google_email && <p className="break-all text-sm text-gray-600">{connection.google_email}</p>}
          {connectedBy && <p className="text-sm text-gray-600">Connected by {connectedBy}</p>}
          {connection?.last_synced_at && !removalPending && (
            <p className="text-xs text-gray-500">
              Last synced {formatInstant(connection.last_synced_at)}
            </p>
          )}
          {connection?.last_error && <p role="alert" className="break-words text-sm text-danger-700">{connection.last_error}</p>}
          {removalPending && (
            <p className="text-sm text-gray-600">Appointments are no longer synced. Removal is retried automatically.</p>
          )}
          {ownerUnrecorded && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Reconnect Google and create a new link so this is removed automatically if that person leaves.
              Existing subscribers must re-add the new link.
            </p>
          )}
          {showRemovalWarning && (
            <p className="text-sm text-gray-500">The clinic calendar is removed if the admin who connects it loses access.</p>
          )}
          {!googleAvailable && <p className="text-sm text-gray-500">Google sign-in is not set up for this workspace.</p>}
          <div className="flex flex-wrap gap-2">
            {canConnect && (
              <Button color="primary" size="sm" isDisabled={!googleAvailable} isLoading={connectState.isLoading} onPress={handleConnect}>
                {connectLabel}
              </Button>
            )}
            {connected && (
              <Button variant="flat" size="sm" isLoading={disconnectState.isLoading} onPress={() => setConfirming('disconnect')}>
                Disconnect
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-2 border-t border-gray-100 pt-4">
          <h3 className="text-sm font-semibold text-gray-900">Apple Calendar and other apps</h3>
          {feedUrl ? (
            <>
              <Input aria-label={`${title} subscribe link`} value={feedUrl} isReadOnly onFocus={(event) => event.target.select()} />
              <p className="text-xs text-gray-500">
                Anyone with this link can see patient names and visit times, so keep it private. To use it in
                Google Calendar, choose Other calendars, then From URL; Google can take hours to refresh it.
              </p>
              <div className="flex flex-wrap gap-2">
                <LinkButton
                  href={feedUrl.replace(/^https?:/, 'webcal:')}
                  color="primary"
                  size="sm"
                  className="min-h-11 sm:min-h-8"
                >
                  Add to Apple Calendar
                </LinkButton>
                <Button variant="flat" size="sm" startContent={<Copy className="h-4 w-4" />} onPress={handleCopy}>
                  Copy link
                </Button>
                <Button variant="flat" size="sm" isLoading={createState.isLoading} onPress={() => setConfirming('rotate')}>
                  Regenerate
                </Button>
                <Button variant="light" color="danger" size="sm" isLoading={deleteState.isLoading} onPress={() => setConfirming('remove')}>
                  Remove
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-gray-500">Create a private link to subscribe from any calendar app.</p>
              <Button variant="flat" size="sm" isLoading={createState.isLoading} onPress={() => run(createFeed(owner), 'Link created')}>
                Create link
              </Button>
            </>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(confirming)}
        onClose={() => setConfirming(null)}
        onConfirm={handleConfirm}
        type="danger"
        isLoading={disconnectState.isLoading || createState.isLoading || deleteState.isLoading}
        {...(confirming ? CONFIRMATIONS[confirming] : {})}
        {...(confirming === 'disconnect' && removalPending
          ? { message: 'Removal is already in progress. If Google still cannot be reached, it will keep being retried.' }
          : {})}
      />
    </SectionCard>
  );
}
