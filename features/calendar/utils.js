/**
 * Pure date and layout helpers for the appointment calendar.
 * API dates ("YYYY-MM-DD") and times ("HH:MM") are clinic wall-clock values, so
 * they are read as local parts and never converted between time zones.
 */
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { APP_TIME_ZONE, formatLocalDateYmd } from '@/utils/dateFormatters';

export const VIEWS = [
  { key: 'month', label: 'Month' },
  { key: 'week', label: 'Week' },
  { key: 'workweek', label: 'Work week' },
  { key: 'day', label: 'Day' },
  { key: 'list', label: 'List' },
];

/** Clinic opening days as `Date#getDay` values: Tuesday to Sunday, closed Mondays. */
export const WORKING_DAYS = [2, 3, 4, 5, 6, 0];
export const SLOT_MINUTES = 30;

const WEEK = { weekStartsOn: 1 };
const DEFAULT_START = 8 * 60;
const DEFAULT_END = 20 * 60;

export const toYmd = (date) => format(date, 'yyyy-MM-dd');

export function parseYmd(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
  const date = parseISO(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export const todayYmd = () => formatLocalDateYmd();

export const nowTime = () =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());

/** Days shown by a view around `date` (inclusive). */
export function getViewDays(view, date) {
  if (view === 'day') return [date];
  if (view === 'month') {
    return eachDayOfInterval({
      start: startOfWeek(startOfMonth(date), WEEK),
      end: endOfWeek(endOfMonth(date), WEEK),
    });
  }
  const week = eachDayOfInterval({ start: startOfWeek(date, WEEK), end: endOfWeek(date, WEEK) });
  return view === 'workweek' ? week.filter((day) => WORKING_DAYS.includes(day.getDay())) : week;
}

export function shiftDate(view, date, direction) {
  if (view === 'month') return addMonths(date, direction);
  return addDays(date, (view === 'day' ? 1 : 7) * direction);
}

export function rangeTitle(view, days, date) {
  if (view === 'month') return format(date, 'MMMM yyyy');
  if (view === 'day') return format(date, 'EEEE, d MMMM yyyy');
  const first = days[0];
  const last = days[days.length - 1];
  const start = format(first, first.getFullYear() === last.getFullYear() ? 'd MMM' : 'd MMM yyyy');
  return `${start} – ${format(last, 'd MMM yyyy')}`;
}

export function minutesOf(time) {
  const [hours, minutes] = String(time || '0:0').split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

export const timeOf = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export function formatClock(time) {
  const minutes = minutesOf(time);
  return format(new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60), 'h:mm a');
}

export function groupByDate(items) {
  const groups = new Map();
  [...items]
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .forEach((item) => {
      if (!groups.has(item.date)) groups.set(item.date, []);
      groups.get(item.date).push(item);
    });
  return groups;
}

const endMinutes = (item) =>
  minutesOf(item.time) + Math.max(Number(item.duration_minutes) || SLOT_MINUTES, 15);

/** Visible hours: the default working day, widened to fit every item. */
export function gridBounds(items) {
  const start = Math.min(DEFAULT_START, ...items.map((item) => minutesOf(item.time)));
  const end = Math.max(DEFAULT_END, ...items.map(endMinutes));
  return { start: Math.floor(start / 60) * 60, end: Math.min(Math.ceil(end / 60) * 60, 24 * 60) };
}

/** Side-by-side columns for overlapping items of one day (items sorted by time). */
export function layoutDay(items) {
  const placed = [];
  let cluster = [];
  let laneEnds = [];
  let clusterEnd = 0;
  const flush = () => {
    cluster.forEach((entry) => placed.push({ ...entry, lanes: laneEnds.length }));
    cluster = [];
    laneEnds = [];
  };
  items.forEach((item) => {
    const start = minutesOf(item.time);
    const end = endMinutes(item);
    if (start >= clusterEnd) flush();
    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = end;
    clusterEnd = Math.max(clusterEnd, end);
    cluster.push({ item, start, end, lane });
  });
  flush();
  return placed;
}

const STATUS_STYLES = {
  pending: 'border-amber-500 bg-amber-50 text-amber-900',
  rescheduled: 'border-amber-500 bg-amber-50 text-amber-900',
  confirmed: 'border-blue-500 bg-blue-50 text-blue-900',
  completed: 'border-green-600 bg-green-50 text-green-900',
  invoiced: 'border-purple-500 bg-purple-50 text-purple-900',
  cancelled: 'border-gray-400 bg-gray-100 text-gray-500 line-through',
  no_show: 'border-red-500 bg-red-50 text-red-900',
};

export const statusStyle = (status) =>
  STATUS_STYLES[status] || 'border-gray-400 bg-gray-50 text-gray-800';

const FINISHED = ['cancelled', 'completed', 'no_show', 'invoiced'];
const NEW_BOOKING_MS = 24 * 60 * 60 * 1000;

export const isFinished = (status) => FINISHED.includes(status);

const startKey = (item) => `${item.date} ${item.time}`;

/** Open visits starting at or after `now` ("YYYY-MM-DD HH:MM"), soonest first. */
export const upcomingFrom = (items, now) =>
  items
    .filter((item) => !isFinished(item.status) && startKey(item) >= now)
    .sort((a, b) => startKey(a).localeCompare(startKey(b)));

/** Booked in the last 24 hours. `created_at` is a naive UTC instant. */
export function isNewBooking(item) {
  if (!item.created_at || isFinished(item.status)) return false;
  const value = /[zZ]|[+-]\d\d:\d\d$/.test(item.created_at) ? item.created_at : `${item.created_at}Z`;
  return Date.now() - Date.parse(value) < NEW_BOOKING_MS;
}

/** Emphasis on top of the status colour: the next visit, new bookings, past visits. */
export const highlightStyle = (item, { nextId, now }) => {
  if (item.id === nextId) return 'ring-2 ring-amber-500';
  if (isNewBooking(item)) return 'ring-2 ring-primary-400';
  return startKey(item) < now ? 'opacity-60' : '';
};

/** Spoken summary of an appointment, so status is never colour-only. */
export const describeItem = (item) =>
  [
    formatClock(item.time),
    item.patient_name || 'Patient',
    item.service_name,
    item.doctor_name && `with ${item.doctor_name}`,
    String(item.status || '').replace(/_/g, ' '),
    isNewBooking(item) && 'new booking',
  ]
    .filter(Boolean)
    .join(', ');

export function bookingHref({ date, time, doctorId }) {
  const params = new URLSearchParams({ date });
  if (time) params.set('time', time);
  if (doctorId) params.set('doctor_id', doctorId);
  return `/appointments/new?${params.toString()}`;
}
