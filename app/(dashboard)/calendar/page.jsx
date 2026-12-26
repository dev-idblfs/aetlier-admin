/** Appointment calendar: month, week, day and agenda views. The API scopes rows by permission. */

'use client';

export const dynamic = 'force-dynamic';

import { useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { Button, Spinner } from '@/lib/heroui';
import { Plus } from '@/lib/icons';
import { LinkButton, ListPageLayout } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import AgendaView from '@/features/calendar/AgendaView';
import CalendarToolbar from '@/features/calendar/CalendarToolbar';
import MonthView from '@/features/calendar/MonthView';
import TimeGrid from '@/features/calendar/TimeGrid';
import {
  VIEWS,
  bookingHref,
  getViewDays,
  groupByDate,
  parseYmd,
  rangeTitle,
  shiftDate,
  todayYmd,
  toYmd,
} from '@/features/calendar/utils';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useGetDoctorsQuery, useGetServicesQuery } from '@/redux/services/api';
import { useGetAppointmentCalendarQuery } from '@/redux/services/calendarApi';
import { withUserPermissions } from '@/utils/navAccess';
import { doctorOptions, serviceOptions } from '@/utils/pickerOptions';
import { PERMISSIONS, canReadAppointments, hasPermission } from '@/utils/permissions';

const NO_ITEMS = [];

export default function CalendarPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, permissions } = useSelector((state) => state.auth);
  const authUser = withUserPermissions(user, permissions);
  const canRead = canReadAppointments(authUser);
  const canCreate = hasPermission(authUser, PERMISSIONS.APPOINTMENT_CREATE);
  const canFilterDoctors =
    hasPermission(authUser, PERMISSIONS.APPOINTMENT_READ_ANY) &&
    hasPermission(authUser, PERMISSIONS.DOCTOR_READ_ANY);
  const isCompact = useMediaQuery('(max-width: 639px)');

  // View and date live in the URL, so "back" from an appointment returns to the same place.
  const requestedView = searchParams.get('view');
  const view = VIEWS.some((v) => v.key === requestedView) ? requestedView : isCompact ? 'agenda' : 'week';
  const today = todayYmd();
  const anchor = searchParams.get('date');
  const date = parseYmd(anchor) || parseYmd(today);
  const days = getViewDays(view, date);

  const [filters, setFilters] = useState({ doctor_id: '', service_id: '', status: '' });

  const { currentData, error, isFetching, refetch } = useGetAppointmentCalendarQuery(
    { from: toYmd(days[0]), to: toYmd(days[days.length - 1]), ...filters },
    { skip: !canRead, refetchOnMountOrArgChange: true },
  );
  const { data: doctors } = useGetDoctorsQuery(undefined, { skip: !canFilterDoctors });
  const { data: services } = useGetServicesQuery({ activeOnly: false });
  const doctorItems = useMemo(() => doctorOptions(doctors), [doctors]);
  const serviceItems = useMemo(() => serviceOptions(services), [services]);

  const items = currentData?.items || NO_ITEMS;
  const itemsByDate = useMemo(() => groupByDate(items), [items]);

  const navigate = (nextView, nextDate) => {
    const params = new URLSearchParams({ view: nextView, date: nextDate });
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };
  const openDay = (ymd) => navigate('day', ymd);
  const book = canCreate
    ? (ymd, time) => router.push(bookingHref({ date: ymd, time, doctorId: filters.doctor_id }))
    : undefined;

  const viewProps = { date, days, items, itemsByDate, today, isCompact, onOpenDay: openDay, onBook: book };

  return (
    <ListPageLayout
      title="Calendar"
      breadcrumbs={[{ label: 'Calendar' }]}
      actions={
        canCreate ? (
          <LinkButton href="/appointments/new" color="primary" size="sm" className="min-h-11 sm:min-h-8" startContent={<Plus className="h-4 w-4" />}>
            New appointment
          </LinkButton>
        ) : undefined
      }
    >
      <CalendarToolbar
        title={rangeTitle(view, days, date)}
        view={view}
        onViewChange={(next) => navigate(next, toYmd(date))}
        onPrevious={() => navigate(view, toYmd(shiftDate(view, date, -1)))}
        onNext={() => navigate(view, toYmd(shiftDate(view, date, 1)))}
        onToday={() => navigate(view, today)}
        filters={filters}
        onFilterChange={(key, value) => setFilters((current) => ({ ...current, [key]: value }))}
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
          {view === 'month' && <MonthView {...viewProps} />}
          {(view === 'week' || view === 'day') && <TimeGrid {...viewProps} />}
          {view === 'agenda' && (currentData ? <AgendaView itemsByDate={itemsByDate} /> : <div className="min-h-40" />)}
        </div>
      )}
    </ListPageLayout>
  );
}
