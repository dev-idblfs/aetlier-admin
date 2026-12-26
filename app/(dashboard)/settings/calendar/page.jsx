/** Calendar sync: connect Google Calendar or subscribe from Apple Calendar and other apps. */

'use client';

export const dynamic = 'force-dynamic';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { Spinner } from '@/lib/heroui';
import { ListPageLayout, SectionCard } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import ConnectionCard from '@/features/calendar/ConnectionCard';
import { useGetCalendarConnectionsQuery } from '@/redux/services/calendarApi';

export default function CalendarSettingsPage() {
  const router = useRouter();
  const google = useSearchParams().get('google');
  const { data, error, isLoading } = useGetCalendarConnectionsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });

  // The Google callback returns here with ?google=connected|error.
  useEffect(() => {
    if (!google) return;
    if (google === 'connected') toast.success('Google Calendar connected', { id: 'google-calendar' });
    else toast.error('Google Calendar was not connected. Try again.', { id: 'google-calendar' });
    router.replace('/settings/calendar');
  }, [google, router]);

  return (
    <ListPageLayout
      title="Calendar sync"
      description="Keep appointments in Google Calendar, Apple Calendar or any app that can subscribe to a calendar."
      showDescription
      breadcrumbs={[{ label: 'Settings', href: '/settings' }, { label: 'Calendar sync' }]}
    >
      <ApiErrorNotice error={error} title="Calendar settings unavailable" />
      {isLoading && <div className="flex justify-center py-12"><Spinner /></div>}
      {data && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:items-start">
          {data.can_manage_own && (
            <ConnectionCard
              owner="me"
              title="My calendar"
              description="Your own appointments."
              connection={data.mine}
              googleAvailable={data.google_available}
            />
          )}
          {data.can_manage_clinic && (
            <ConnectionCard
              owner="clinic"
              title="Clinic calendar"
              description="Every appointment at the clinic."
              connection={data.clinic}
              googleAvailable={data.google_available}
            />
          )}
          {!data.can_manage_own && !data.can_manage_clinic && (
            <SectionCard title="Nothing to connect">
              <p className="text-sm text-gray-500">
                Your role has no calendar to connect. Ask an administrator for access.
              </p>
            </SectionCard>
          )}
        </div>
      )}
    </ListPageLayout>
  );
}
