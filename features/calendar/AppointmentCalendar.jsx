/** Month, week, work week and day views of the appointments. The API scopes rows by permission. */
'use client';

import { useMemo } from 'react';
import { Button, Spinner } from '@/lib/heroui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useGetServicesQuery, useGetDoctorsQuery } from '@/redux/services/api';
import { useGetAppointmentCalendarQuery } from '@/redux/services/calendarApi';
import { doctorOptions, serviceOptions } from '@/utils/pickerOptions';
import CalendarToolbar from './CalendarToolbar';
import MonthView from './MonthView';
import TimeGrid from './TimeGrid';
import TodayStrip from './TodayStrip';
import useUpcomingAppointments from './useUpcomingAppointments';
import { getViewDays, groupByDate, rangeTitle, shiftDate, toYmd } from './utils';

const NO_ITEMS = [];

export default function AppointmentCalendar({ view, date, filters, onFilterChange, onNavigate, onBook, canFilterDoctors }) {
  const isCompact = useMediaQuery('(max-width: 639px)');
  const days = getViewDays(view, date);
  const { now, today, todayItems, nextId } = useUpcomingAppointments();

  const { currentData, error, isFetching, refetch } = useGetAppointmentCalendarQuery(
    {
      from: toYmd(days[0]),
      to: toYmd(days[days.length - 1]),
      doctor_id: filters.doctor_id,
      service_id: filters.service_id,
      status: filters.status,
    },
    { refetchOnMountOrArgChange: true },
  );
  const { data: doctors } = useGetDoctorsQuery(undefined, { skip: !canFilterDoctors });
  const { data: services } = useGetServicesQuery({ activeOnly: false });
  const doctorItems = useMemo(() => doctorOptions(doctors), [doctors]);
  const serviceItems = useMemo(() => serviceOptions(services), [services]);

  const items = currentData?.items || NO_ITEMS;
  const itemsByDate = useMemo(() => groupByDate(items), [items]);

  const viewProps = {
    date,
    days,
    items,
    itemsByDate,
    today,
    now,
    nextId,
    isCompact,
    onOpenDay: (ymd) => onNavigate('day', ymd),
    onBook,
  };

  return (
    <div className="space-y-3">
      <TodayStrip todayItems={todayItems} nextId={nextId} now={now} />
      <CalendarToolbar
        title={rangeTitle(view, days, date)}
        onPrevious={() => onNavigate(view, toYmd(shiftDate(view, date, -1)))}
        onNext={() => onNavigate(view, toYmd(shiftDate(view, date, 1)))}
        onToday={() => onNavigate(view, today)}
        filters={filters}
        onFilterChange={onFilterChange}
        doctorItems={canFilterDoctors ? doctorItems : null}
        serviceItems={serviceItems}
      />
      {error ? (
        <div className="space-y-2">
          <ApiErrorNotice error={error} title="Calendar unavailable" />
          <Button size="sm" variant="flat" onPress={refetch}>Try again</Button>
        </div>
      ) : (
        <div className="relative" aria-busy={isFetching}>
          {isFetching && (
            <div className="absolute right-2 top-2 z-30">
              <Spinner size="sm" label="Loading appointments" />
            </div>
          )}
          {view === 'month' ? <MonthView {...viewProps} /> : <TimeGrid {...viewProps} />}
        </div>
      )}
      {onBook && (
        <p className="text-xs text-gray-500">
          {isCompact && view === 'month' ? 'Tap a day to open it.' : `Select an empty ${view === 'month' ? 'day' : 'time slot'} to book.`}
        </p>
      )}
    </div>
  );
}
