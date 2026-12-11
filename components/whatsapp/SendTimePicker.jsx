'use client';

import { Input } from '@/lib/heroui';

/** The backend sends at most this many queued messages per one-minute run (campaigns + automations). */
export const MAX_PER_MINUTE = 50;

export const emptySendTime = () => ({ mode: 'now', at: '' });

const pad = (n) => String(n).padStart(2, '0');
const localInput = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
const clock = (date) => date.toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Error text for the chosen time, or null when it can be scheduled. */
export function sendTimeProblem(value) {
  if (value.mode === 'now') return null;
  if (!value.at) return 'Choose the date and time to send';
  const time = new Date(value.at).getTime();
  if (!Number.isFinite(time)) return 'Choose the date and time to send';
  if (time < Date.now() - 60000) return 'That time has passed; choose a future time or Send now';
  if (time > Date.now() + 90 * 86400000) return 'Schedule within the next 90 days';
  return null;
}

/** ISO timestamp (with timezone) for POST /campaigns/{id}/schedule. */
export const scheduledAtISO = (value) => (value.mode === 'now' ? new Date() : new Date(value.at)).toISOString();

/** How long sending takes for `recipients` at the campaign's pace. */
export function sendEstimate(recipients, ratePerMinute) {
  const pace = Math.min(Number(ratePerMinute) || MAX_PER_MINUTE, MAX_PER_MINUTE);
  return { pace, minutes: recipients ? Math.ceil(recipients / pace) : 0 };
}

function duration(minutes) {
  if (minutes <= 1) return 'about a minute';
  if (minutes < 60) return `about ${minutes} minutes`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `about ${h} hour${h === 1 ? '' : 's'}${m ? ` ${m} min` : ''}`;
}

/** Explains when the first and last messages go out, given the time, audience size and pace. */
export function SendTimeline({ start, recipients, ratePerMinute, respectQuietHours = true }) {
  const { pace, minutes } = sendEstimate(recipients, ratePerMinute);
  const begin = start || new Date();
  const end = new Date(begin.getTime() + Math.max(0, minutes - 1) * 60000);
  return (
    <ul className="list-disc space-y-1 pl-5 text-sm text-gray-600">
      {recipients
        ? <li>First messages go out at <strong>{clock(begin)}</strong>; the last of {recipients} around <strong>{clock(end)}</strong> ({duration(minutes)} at {pace} per minute).</li>
        : <li>Messages start going out at <strong>{clock(begin)}</strong>, up to {pace} per minute. Check the audience to see how long it takes.</li>}
      <li>The audience is fixed when you schedule: people added to it later are not included.</li>
      <li>Consent, opt-outs and the per-contact frequency limit are checked again just before each message; anyone no longer eligible is skipped.</li>
      {respectQuietHours && <li>Messages due during quiet hours wait until they end.</li>}
      <li>A message that cannot go out within 24 hours of its time (for example while paused) is skipped, not sent late.</li>
    </ul>
  );
}

export default function SendTimePicker({ value, onChange, recipients, ratePerMinute, respectQuietHours }) {
  const now = new Date();
  const start = value.mode === 'later' && value.at && !sendTimeProblem(value) ? new Date(value.at) : now;
  const option = (mode, title, hint) => (
    <label className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${value.mode === mode ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200'}`}>
      <input type="radio" name="send-time" className="mt-1 accent-emerald-600" checked={value.mode === mode}
        onChange={() => onChange({ ...value, mode, at: mode === 'later' && !value.at ? localInput(new Date(now.getTime() + 3600000)) : value.at })} />
      <span><span className="font-medium text-gray-900">{title}</span><span className="block text-gray-500">{hint}</span></span>
    </label>
  );
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="When to send">
        {option('now', 'Send now', 'Starts within a minute of scheduling.')}
        {option('later', 'Schedule for later', 'Pick a date and time (your local time).')}
      </div>
      {value.mode === 'later' && (
        <Input type="datetime-local" label="Send at" value={value.at} min={localInput(now)}
          onValueChange={(at) => onChange({ ...value, at })} errorMessage={sendTimeProblem(value) || undefined} isInvalid={Boolean(value.at && sendTimeProblem(value))} />
      )}
      <SendTimeline start={start} recipients={recipients} ratePerMinute={ratePerMinute} respectQuietHours={respectQuietHours} />
    </div>
  );
}
