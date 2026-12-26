/** Dashboard cards: today's visits, and the ones coming after today. */
'use client';

import { format } from 'date-fns';
import { Calendar } from '@/lib/icons';
import RecentListCard from '@/features/dashboard/RecentListCard';
import useUpcomingAppointments, { DAYS_AHEAD } from '@/features/calendar/useUpcomingAppointments';
import { formatClock, isNewBooking, parseYmd } from '@/features/calendar/utils';
import { cn } from '@/utils/cn';

const LIMIT = 5;

const Badge = ({ className, children }) => (
  <span className={cn('ml-1.5 rounded-full px-1.5 text-[11px] font-medium', className)}>{children}</span>
);

function Row({ item, nextId, showDate }) {
  return (
    <>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-gray-900">
          {item.patient_name}
          {item.id === nextId ? <Badge className="bg-amber-100 text-amber-800">Next</Badge> : null}
          {isNewBooking(item) ? <Badge className="bg-primary-100 text-primary-800">New</Badge> : null}
        </span>
        <span className="block truncate text-xs text-gray-500">
          {[item.service_name, item.doctor_name].filter(Boolean).join(' · ')}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-xs font-medium text-gray-900">{formatClock(item.time)}</span>
        <span className="block text-xs capitalize text-gray-500">
          {showDate ? format(parseYmd(item.date), 'EEE, d MMM') : item.status.replace(/_/g, ' ')}
        </span>
      </span>
    </>
  );
}

export default function UpcomingAppointments() {
  const { today, todayItems, upcoming, nextId, isLoading, isError } = useUpcomingAppointments();
  const later = upcoming.filter((item) => item.date > today).slice(0, LIMIT);
  const shared = { isLoading, isError, emptyIcon: Calendar, getHref: (item) => `/appointments/${item.id}` };

  return (
    <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-2">
      <RecentListCard
        {...shared}
        title={`Today's appointments${todayItems.length ? ` (${todayItems.length})` : ''}`}
        viewAllHref={`/appointments?view=day&date=${today}`}
        items={todayItems}
        emptyLabel="Nothing booked today"
        renderItem={(item) => <Row item={item} nextId={nextId} />}
      />
      <RecentListCard
        {...shared}
        title="Upcoming"
        viewAllHref="/appointments"
        items={later}
        emptyLabel={`Nothing else booked in the next ${DAYS_AHEAD} days`}
        renderItem={(item) => <Row item={item} nextId={nextId} showDate />}
      />
    </div>
  );
}
