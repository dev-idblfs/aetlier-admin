/** What the calendar settings card shows for one connection (GET /api/calendar/connections). */

/** `last_error` while the server keeps retrying to delete a calendar it must no longer write to. */
export const REMOVAL_PENDING_ERROR = 'Could not remove the Google calendar yet.';

export function connectionState(owner, connection) {
  const connected = Boolean(connection?.google_connected);
  const needsReconnect = connection?.status === 'reconnect_required';
  const removalPending = connection?.status === 'error' && connection?.last_error === REMOVAL_PENDING_ERROR;
  const clinic = owner === 'clinic';
  const ownerUnrecorded = clinic && Boolean(connection?.owner_unrecorded);
  // Connecting again while connected is how the server learns who owns an older connection.
  const canConnect = !connected || needsReconnect || ownerUnrecorded;
  return {
    connected,
    needsReconnect,
    removalPending,
    ownerUnrecorded,
    canConnect,
    connectLabel: connected ? 'Reconnect Google' : 'Connect Google',
    connectedBy: clinic && connected ? connection.connected_by_name || null : null,
    showRemovalWarning: clinic && canConnect,
  };
}
