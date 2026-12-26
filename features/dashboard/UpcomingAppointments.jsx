/** Dashboard "Upcoming" card: the next visits in the coming two weeks, from the calendar API. */
'use client';

import { addDays, format } from 'date-fns';
import { Calendar } from '@/lib/icons';
import RecentListCard from '@/features/dashboard/RecentListCard';
import { formatClock, nowTime, parseYmd, todayYmd, toYmd } from '@/features/calendar/utils';
import { useGetAppointmentCalendarQuery } from '@/redux/services/calendarApi';

const DAYS_AHEAD = 14;
const LIMIT = 5;
const FINISHED = ['cancelled', 'completed', 'no_show', 'invoiced'];

export default function UpcomingAppointments() {
  const today = todayYmd();
  const { data, isLoading, isError } = useGetAppointmentCalendarQuery(
    { from: today, to: toYmd(addDays(parseYmd(today), DAYS_AHEAD - 1)) },
    { refetchOnMountOrArgChange: true },
  );
  const from = `${today} ${nowTime()}`;
  const items = (data?.items || [])
    .filter((item) => !FINISHED.includes(item.status) && `${item.date} ${item.time}` >= from)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .slice(0, LIMIT);

  return (
    <RecentListCard
      title="Upcoming"
      viewAllHref="/calendar"
      items={items}
      isLoading={isLoading}
      isError={isError}
      emptyIcon={Calendar}
      emptyLabel={`Nothing booked in the next ${DAYS_AHEAD} days`}
      getHref={(item) => `/appointments/${item.id}`}
      renderItem={(item) => (
        <>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-gray-900">{item.patient_name}</span>
            <span className="block truncate text-xs text-gray-500">
              {[item.service_name, item.doctor_name].filter(Boolean).join(' · ')}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span className="block text-xs font-medium text-gray-900">
              {item.date === today ? 'Today' : format(parseYmd(item.date), 'EEE, d MMM')}
            </span>
            <span className="block text-xs text-gray-500">{formatClock(item.time)}</span>
          </span>
        </>
      )}
    />
  );
}
