'use client';

import { useState } from 'react';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { Button } from '@/lib/heroui';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import SendTimePicker, { emptySendTime, scheduledAtISO, sendTimeProblem } from './SendTimePicker';

/** Pick when a draft campaign goes out. `onSave({ scheduled_at })` schedules it. */
export default function ScheduleForm({ campaign, onSave, onClose }) {
  const [value, setValue] = useState(emptySendTime());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const preview = useGetWhatsAppWorkspaceQuery({ resource: `campaigns/${campaign.id}/preview` });

  const submit = async () => {
    const problem = sendTimeProblem(value);
    if (problem) { setError(problem); return; }
    setSaving(true);
    try { await onSave({ scheduled_at: scheduledAtISO(value) }); onClose(); }
    catch (e) { setError(getApiErrorMessage(e, 'Could not schedule campaign')); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <p className="text-sm text-gray-700">
        <strong>{campaign.name}</strong>
        {preview.data ? ` will go to ${preview.data.will_send} eligible contact${preview.data.will_send === 1 ? '' : 's'}.` : preview.isFetching ? ' · counting recipients…' : ''}
      </p>
      <SendTimePicker value={value} onChange={setValue} recipients={preview.data?.will_send}
        ratePerMinute={campaign.send_rate_per_minute} respectQuietHours={campaign.respect_quiet_hours} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end [&>button]:min-h-11 [&>button]:w-full sm:[&>button]:w-auto">
        <Button variant="light" onPress={onClose}>Cancel</Button>
        <Button color="primary" onPress={submit} isLoading={saving}>{value.mode === 'now' ? 'Send now' : 'Schedule'}</Button>
      </div>
    </div>
  );
}
