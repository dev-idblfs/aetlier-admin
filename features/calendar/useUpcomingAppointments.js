/** Today's and the next two weeks' visits, shared by the dashboard and the calendar. */
'use client';

import { useEffect, useState } from 'react';
import { addDays } from 'date-fns';
import { useGetAppointmentCalendarQuery } from '@/redux/services/calendarApi';
import { nowTime, parseYmd, todayYmd, toYmd, upcomingFrom } from './utils';

export const DAYS_AHEAD = 14;
const NO_ITEMS = [];
const clock = () => `${todayYmd()} ${nowTime()}`;

/** Clinic wall-clock "YYYY-MM-DD HH:MM", refreshed every minute. */
export function useClinicNow() {
  const [now, setNow] = useState(clock);
  useEffect(() => {
    const timer = setInterval(() => setNow(clock()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export default function useUpcomingAppointments({ skip = false } = {}) {
  const now = useClinicNow();
  const today = now.slice(0, 10);
  const { data, isLoading, isError } = useGetAppointmentCalendarQuery(
    { from: today, to: toYmd(addDays(parseYmd(today), DAYS_AHEAD - 1)) },
    { skip, refetchOnMountOrArgChange: true, pollingInterval: 60 * 1000 },
  );
  const items = data?.items || NO_ITEMS;
  const todayItems = items
    .filter((item) => item.date === today && item.status !== 'cancelled')
    .sort((a, b) => a.time.localeCompare(b.time));
  const upcoming = upcomingFrom(items, now);
  return { now, today, todayItems, upcoming, nextId: upcoming[0]?.id, isLoading, isError };
}
