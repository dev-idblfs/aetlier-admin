/** Booking hours: the daily window in which online booking offers slots. */

'use client';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Button, Spinner } from '@/lib/heroui';
import { ListPageLayout, SectionCard } from '@/components/ui';
import { useUnsavedChangesGuard } from '@/components/layout/NavigationGuard';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import { CLOSE_TIME_OPTIONS, isValidWindow, OPEN_TIME_OPTIONS } from '@/constants/bookingHours';
import { useGetBookingHoursQuery, useUpdateBookingHoursMutation } from '@/redux/services/api';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';

function BookingHoursForm({ hours, canEdit }) {
  const [openTime, setOpenTime] = useState(hours.open_time);
  const [closeTime, setCloseTime] = useState(hours.close_time);
  const [save, { isLoading, error }] = useUpdateBookingHoursMutation();
  const isDirty = openTime !== hours.open_time || closeTime !== hours.close_time;
  const isValid = isValidWindow(openTime, closeTime);
  useUnsavedChangesGuard(isDirty);

  const handleSave = async () => {
    try {
      await save({ open_time: openTime, close_time: closeTime }).unwrap();
      toast.success('Booking hours saved');
    } catch {
      // shown inline from error
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <SimpleSelect label="Opens" value={openTime} onChange={setOpenTime} options={OPEN_TIME_OPTIONS} isDisabled={!canEdit} />
        <SimpleSelect label="Closes" value={closeTime} onChange={setCloseTime} options={CLOSE_TIME_OPTIONS} isDisabled={!canEdit} />
      </div>
      {!isValid && <p className="text-sm text-danger-700">Closing time must be after opening time.</p>}
      <ApiErrorNotice error={error} title="Booking hours not saved" />
      {canEdit && (
        <Button color="primary" isLoading={isLoading} isDisabled={!isDirty || !isValid} onPress={handleSave}>
          Save hours
        </Button>
      )}
    </div>
  );
}

export default function BookingHoursPage() {
  const user = useSelector((state) => state.auth.user);
  const { data, error, isLoading, fulfilledTimeStamp } = useGetBookingHoursQuery();

  return (
    <ListPageLayout
      title="Booking hours"
      description="Online booking offers slots inside this window, every day, in clinic local time."
      showDescription
      breadcrumbs={[{ label: 'Settings', href: '/settings' }, { label: 'Booking hours' }]}
    >
      <ApiErrorNotice error={error} title="Booking hours unavailable" />
      {isLoading && <div className="flex justify-center py-12"><Spinner /></div>}
      {data && (
        <div className="max-w-xl">
          <SectionCard title="Daily window" description="The last slot starts before closing time. 24:00 means the end of the day.">
            <BookingHoursForm
              key={fulfilledTimeStamp}
              hours={data}
              canEdit={hasPermission(user, PERMISSIONS.SETTINGS_UPDATE)}
            />
          </SectionCard>
        </div>
      )}
    </ListPageLayout>
  );
}
