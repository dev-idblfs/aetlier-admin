'use client';

import { FormSearchableSelect } from '@/components/ui/FormFields';
import { doctorOptions } from '@/utils/pickerOptions';

/**
 * Attending-doctor picker for standalone invoices (searchable, with photos).
 * Appointment invoices derive this server-side. `currentDoctor` keeps an
 * already-assigned doctor visible even if they are no longer active.
 */
export default function InvoiceDoctorSelect({ doctorsData, isLoading = false, disabled = false, currentDoctor = null }) {
    const items = doctorOptions(doctorsData);
    if (currentDoctor?.id && !items.some((item) => item.id === String(currentDoctor.id))) {
        items.unshift({
            id: String(currentDoctor.id),
            label: currentDoctor.name ? `Dr. ${currentDoctor.name}` : 'Assigned doctor',
            description: 'No longer active',
            imageShape: 'circle',
        });
    }

    return (
        <FormSearchableSelect
            name="doctor_user_id"
            label="Attending Doctor"
            placeholder={isLoading ? 'Loading doctors…' : 'Search doctor'}
            items={items}
            withImages
            isDisabled={disabled || isLoading}
            description="Shown on the invoice and PDF"
            emptyLabel="No active doctor matches"
        />
    );
}
