'use client';

import { clearBookingDraft, readBookingDraft } from '@/features/appointments/bookingLink';
import { useUnsavedChangesGuard } from '@/components/layout/NavigationGuard';
export const dynamic = 'force-dynamic';

import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { Save } from '@/lib/icons';
import { Button, SelectItem, Chip } from '@/lib/heroui';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { calculateAge } from '@/lib/age';
import { appointmentSchema } from '@/lib/validation';
import { Form } from '@/components/ui/Form';
import {
  FormInput,
  FormSelect,
  FormSearchableSelect,
  FormTextarea,
  FormRow,
  FormDivider,
} from '@/components/ui/FormFields';
import CustomerSelector from '@/components/invoice/CustomerSelector';
import { IndiaStateCityFields } from '@/components/ui/IndiaStateCityFields';
import {
  FormPageLayout,
  FormSectionCard,
  FormActions,
  FormCompactCard,
} from '@/components/ui';
import {
  useCreateAppointmentMutation,
  useGetDoctorsQuery,
  useGetDoctorServicesQuery,
  useGetAppointmentDateAvailabilityQuery,
  useLazySearchCustomersQuery,
  useGetCustomerQuery,
  useGetUserQuery,
  useCreateCustomerMutation,
} from '@/redux/services/api';
import {
  hasAnyPermission,
  PERMISSIONS,
} from '@/utils/permissions';
import { withUserPermissions } from '@/utils/navAccess';
import AccessDenied from '@/components/AccessDenied';
import SlotPicker from '@/features/appointments/components/SlotPicker';
import CustomerPackages from '@/features/packages/components/CustomerPackages';
import { doctorOptions, serviceOptions } from '@/utils/pickerOptions';
import { normalizeApiList } from '@/utils/normalizeApiList';

const CLINIC_LABEL = 'Aetlier Wellness Clinic';

const emptyDefaults = {
  patient_name: '',
  patient_email: '',
  patient_phone: '',
  patient_gender: '',
  patient_age: '',
  patient_city: '',
  patient_state_id: '',
  patient_city_id: '',
  patient_address: '',
  patient_user_id: '',
  service_id: '',
  doctor_id: '',
  consultation_mode: 'in_person',
  media_mode: 'video',
  preferred_date: '',
  preferred_time: '',
  special_notes: '',
};

const splitName = (fullName) => {
  const parts = String(fullName || '').trim().split(/\s+/);
  const first = parts[0] || '';
  const last = parts.slice(1).join(' ') || first;
  return { first, last };
};

const toTimeInput = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value.slice(0, 5);
  return String(value).slice(0, 5);
};

const buildCreatePayload = (data) => {
  const { first, last } = splitName(data.patient_name);
  const base = {
    service_id: data.service_id,
    doctor_id: data.doctor_id,
    preferred_date: data.preferred_date,
    preferred_time:
      data.preferred_time?.length === 5
        ? `${data.preferred_time}:00`
        : data.preferred_time,
    special_notes: data.special_notes || '',
    consultation_mode: data.consultation_mode || 'in_person',
    patient_first_name: first,
    patient_last_name: last,
    patient_email: data.patient_email || undefined,
    patient_phone: data.patient_phone || undefined,
    patient_gender: data.patient_gender || undefined,
    patient_age: data.patient_age,
    patient_city: data.patient_city || undefined,
    patient_state_id: data.patient_state_id || undefined,
    patient_city_id: data.patient_city_id || undefined,
    patient_address: data.patient_address || undefined,
  };
  if (data.consultation_mode === 'online' && data.media_mode) {
    base.media_mode = data.media_mode;
  }
  if (data.patient_user_id) {
    return { ...base, patient_user_id: data.patient_user_id };
  }
  return { ...base, book_for_other: true };
};

export default function NewAppointmentPage() {
  const router = useRouter();
  // The calendar links here with ?date=&time=&doctor_id= for the clicked slot.
  const searchParams = useSearchParams();
  const slotDate = searchParams.get('date') || '';
  const { user, permissions } = useSelector((state) => state.auth);
  const authUser = withUserPermissions(user, permissions);
  const canCreate = hasAnyPermission(authUser, [
    PERMISSIONS.APPOINTMENT_CREATE,
  ]);
  const canReadDoctors = hasAnyPermission(authUser, [PERMISSIONS.DOCTOR_READ_ANY]);

  const [linkedPatient, setLinkedPatient] = useState(null);
  const [triggerSearch, { isFetching: searching }] =
    useLazySearchCustomersQuery();
  const [createCustomer, { isLoading: creatingPatient }] = useCreateCustomerMutation();
  const canCreatePatient = hasAnyPermission(authUser, [PERMISSIONS.CUSTOMER_CREATE]);
  const searchPatients = useCallback(
    (q) => triggerSearch({ q, limit: 10 }).unwrap(),
    [triggerSearch],
  );
  const createPatient = (data) => createCustomer(data).unwrap();

  // "Book appointment" on a user, customer, lead or chat links here with ?patient_id=.
  const patientId = searchParams.get('patient_id') || '';
  const canViewCustomers = hasAnyPermission(authUser, [PERMISSIONS.CUSTOMER_VIEW_ANY]);
  const canReadUsers = hasAnyPermission(authUser, [PERMISSIONS.USER_READ_ANY]);
  const { data: customerRecord, isError: customerFailed } = useGetCustomerQuery(patientId, {
    skip: !patientId || !canViewCustomers,
  });
  const { data: userRecord } = useGetUserQuery(patientId, {
    skip: !patientId || !canReadUsers || (canViewCustomers && !customerFailed),
  });
  const prefilled = useRef(false);

  // New bookings: only doctors who can take appointments (backend enforces this too).
  const { data: doctorsData } = useGetDoctorsQuery({ is_active: true }, { skip: !canReadDoctors });
  const [createAppointment, { isLoading }] = useCreateAppointmentMutation();
  const doctorItems = useMemo(() => doctorOptions(doctorsData), [doctorsData]);

  const methods = useForm({
    resolver: zodResolver(appointmentSchema),
    defaultValues: {
      ...emptyDefaults,
      preferred_date: slotDate,
      preferred_time: searchParams.get('time') || '',
      doctor_id: searchParams.get('doctor_id') || '',
    },
    mode: 'onTouched',
  });
  useUnsavedChangesGuard(methods.formState.isDirty);

  const {
    watch,
    setValue,
    formState: { isSubmitting },
  } = methods;

  const doctorId = watch('doctor_id');
  const mode = watch('consultation_mode') || 'in_person';
  const serviceId = watch('service_id');
  const preferredDate = watch('preferred_date');
  const preferredTime = watch('preferred_time');

  const { data: doctorServices, isFetching: loadingServices } = useGetDoctorServicesQuery(
    { doctorId, mode },
    { skip: !doctorId || !mode },
  );
  const { data: slots, isFetching: loadingSlots } = useGetAppointmentDateAvailabilityQuery(
    { serviceId, date: preferredDate, doctorId },
    { skip: !serviceId || !preferredDate || !doctorId },
  );

  const serviceList = useMemo(
    () => (Array.isArray(doctorServices) ? doctorServices : []),
    [doctorServices],
  );
  const serviceItems = useMemo(() => serviceOptions(serviceList), [serviceList]);
  const availableSlots = useMemo(() => {
    const list = Array.isArray(slots) ? slots : [];
    return list.filter((s) => s.is_available !== false);
  }, [slots]);

  // A time prefilled from the calendar (or left over from another date) must be an open slot.
  useEffect(() => {
    if (!slots || loadingSlots || !preferredTime) return;
    if (!availableSlots.some((slot) => toTimeInput(slot.start_time) === preferredTime)) {
      setValue('preferred_time', '');
    }
  }, [slots, loadingSlots, availableSlots, preferredTime, setValue]);

  const selectedService = serviceList.find((s) => String(s.service_id) === String(serviceId));
  const selectedDoctor = normalizeApiList(doctorsData).find((d) => String(d.user_id || d.id) === String(doctorId));
  const feePreview = useMemo(() => {
    if (mode === 'online') {
      const fee = selectedDoctor?.consultation_fee;
      if (fee != null && fee !== '') return Number(fee);
    }
    const price = selectedService?.selling_price ?? selectedService?.price;
    return price != null ? Number(price) : null;
  }, [mode, selectedDoctor, selectedService]);

  useEffect(() => {
    if (!serviceId || !serviceList.length) return;
    const stillValid = serviceList.some((s) => String(s.service_id) === String(serviceId));
    if (!stillValid) {
      setValue('service_id', '');
      setValue('preferred_time', '');
    }
  }, [serviceList, serviceId, setValue]);

  const handleSelectPatient = (row) => {
    const name =
      row.display_name ||
      [row.first_name, row.last_name].filter(Boolean).join(' ') ||
      '';
    setLinkedPatient(row);
    setValue('patient_user_id', row.id);
    setValue('patient_name', name);
    setValue('patient_email', row.email || '');
    setValue('patient_phone', row.phone || '');
    setValue('patient_gender', row.gender || '');
    setValue('patient_age', calculateAge(row.date_of_birth, row.age) ?? '');
    setValue('patient_city', row.city || '');
    setValue('patient_state_id', row.state_id || '');
    setValue('patient_city_id', row.city_id || '');
    setValue('patient_address', row.address || '');
    toast.success('Patient linked');
  };

  useEffect(() => {
    if (prefilled.current) return;
    const record = customerRecord || (userRecord && { ...userRecord, display_name: userRecord.name });
    if (record) {
      prefilled.current = true;
      handleSelectPatient(record);
    } else if (searchParams.get('draft')) {
      prefilled.current = true;
      const draft = readBookingDraft();
      if (!draft) return;
      setValue('patient_name', draft.name || '');
      setValue('patient_phone', draft.phone || '');
      setValue('patient_email', draft.email || '');
    }
  });

  const handleClearPatient = () => {
    setLinkedPatient(null);
    Object.keys(emptyDefaults).filter((key) => key.startsWith('patient_')).forEach((key) => {
      setValue(key, emptyDefaults[key]);
    });
    methods.clearErrors();
  };

  const onSubmit = async (data) => {
    if (!data.preferred_time) {
      toast.error('Select a time slot');
      return;
    }
    if (!data.patient_user_id) {
      if (
        !data.patient_gender ||
        data.patient_age == null ||
        !(data.patient_city?.trim() || data.patient_city_id)
      ) {
        toast.error('Gender, age, and city are required for new patients');
        return;
      }
    }
    try {
      await createAppointment(buildCreatePayload(data)).unwrap();
      clearBookingDraft();
      toast.success('Appointment created successfully');
      router.push(`/appointments?date=${data.preferred_date}`);
    } catch (error) {
      const detail = error?.data?.detail;
      toast.error(
        typeof detail === 'string'
          ? detail
          : Array.isArray(detail)
            ? detail.map((d) => d.msg || d).join(', ')
            : 'Failed to create appointment',
      );
    }
  };

  if (!canCreate) {
    return (
      <AccessDenied
        title="Access denied"
        message="You need appointment create permission to open this page."
      />
    );
  }

  return (
    <FormPageLayout
      title="Add Appointment"
      breadcrumbs={[
        { label: 'Appointments', href: '/appointments' },
        { label: 'Add New' },
      ]}
      cancelHref="/appointments"
      maxWidth="md"
    >
      {/* Outside the booking form: the package drawers must not submit it. */}
      {linkedPatient ? (
        <CustomerPackages
          key={linkedPatient.id}
          customerId={linkedPatient.id}
          customerName={linkedPatient.display_name}
          className="mb-3"
        />
      ) : null}
      <Form methods={methods} onSubmit={onSubmit}>
        <FormCompactCard
          footer={(
            <FormActions inline>
              <Button
                color="primary"
                type="submit"
                isLoading={isLoading || isSubmitting}
                startContent={!isLoading && !isSubmitting && <Save className="w-4 h-4" />}
                className="w-full sm:w-auto"
              >
                Create Appointment
              </Button>
            </FormActions>
          )}
        >
          <FormSectionCard embedded title="Patient">
            <div className="space-y-3 mb-3">
              <p className="text-sm text-gray-600">
                Search by name, email, or phone. Select a patient or create one here before booking.
              </p>
              {!linkedPatient && (
                <CustomerSelector
                  onCustomerSelect={handleSelectPatient}
                  searchCustomers={searchPatients}
                  createCustomer={createPatient}
                  isLoadingSearch={searching}
                  isLoadingCreate={creatingPatient}
                  showCreateButton={canCreatePatient}
                  hideSelectedPreview
                  isRequired={false}
                  patientMode
                  placeholder="Search patient by name, email, or phone"
                />
              )}
              {!canCreatePatient && (
                <p className="text-xs text-gray-500">
                  Creating a patient account requires customer create permission. You can still book a guest visit below.
                </p>
              )}
              {linkedPatient ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-primary-200 bg-primary-50/40 px-3 py-2">
                  <div className="min-w-0">
                    <Chip size="sm" color="primary" variant="flat" className="mb-1">
                      Linked account
                    </Chip>
                    <p className="text-sm font-medium truncate">{linkedPatient.display_name}</p>
                    <p className="text-xs text-gray-500 truncate">
                      {[linkedPatient.email, linkedPatient.phone].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <Button size="sm" variant="light" type="button" className="min-h-11 shrink-0" onPress={handleClearPatient}>
                    Clear
                  </Button>
                </div>
              ) : null}
              {!linkedPatient ? (
                <p className="text-xs text-gray-500">
                  For a guest visit without linking an account, fill in the patient details below.
                </p>
              ) : null}
            </div>
            <FormRow columns={2}>
              <FormInput name="patient_name" label="Full name" isRequired />
              <FormInput name="patient_email" label="Email" type="email" description="Email, phone, or both — at least one is required." />
              <FormInput name="patient_phone" label="Phone" type="tel" />
              <FormSelect name="patient_gender" label="Gender" placeholder="Select">
                <SelectItem key="female" value="female">Female</SelectItem>
                <SelectItem key="male" value="male">Male</SelectItem>
                <SelectItem key="other" value="other">Other</SelectItem>
                <SelectItem key="prefer_not_to_say" value="prefer_not_to_say">
                  Prefer not to say
                </SelectItem>
              </FormSelect>
              <FormInput name="patient_age" label="Age (years)" type="number" min={0} max={120} step={1} isReadOnly={Boolean(linkedPatient?.date_of_birth)} />
              <div className="sm:col-span-2">
                <IndiaStateCityFields
                  stateIdField="patient_state_id"
                  cityIdField="patient_city_id"
                  cityNameField="patient_city"
                  stateNameField="patient_state_name"
                  isRequired={!linkedPatient}
                />
              </div>
              <div className="sm:col-span-2">
                <FormInput name="patient_address" label="Address" />
              </div>
            </FormRow>
          </FormSectionCard>

          <FormDivider />

          <FormSectionCard embedded title="Booking">
            <FormRow columns={2}>
              <FormSearchableSelect
                name="doctor_id"
                label="Doctor"
                placeholder="Search doctor"
                items={doctorItems}
                isRequired
                isDisabled={!canReadDoctors}
                withImages
                emptyLabel="No active doctors"
              />
              <FormSelect name="consultation_mode" label="Mode" isRequired>
                <SelectItem key="in_person" value="in_person" textValue="In-clinic">
                  In-clinic
                </SelectItem>
                <SelectItem key="online" value="online" textValue="Online">
                  Online
                </SelectItem>
              </FormSelect>
              <FormSearchableSelect
                name="service_id"
                label="Service"
                placeholder={doctorId ? 'Search service' : 'Select doctor first'}
                items={serviceItems}
                isRequired
                isDisabled={!doctorId || loadingServices}
                withImages
                emptyLabel="This doctor offers no services in this mode"
              />
              {mode === 'online' ? (
                <FormSelect name="media_mode" label="Media" placeholder="Video">
                  <SelectItem key="video" value="video">Video</SelectItem>
                  <SelectItem key="audio" value="audio">Audio</SelectItem>
                </FormSelect>
              ) : null}
              <FormInput name="preferred_date" type="date" label="Date" isRequired />
              <SlotPicker
                slots={availableSlots.map((slot) => ({ time: toTimeInput(slot.start_time) }))}
                value={preferredTime}
                isLoading={loadingSlots}
                emptyHint={!serviceId || !preferredDate ? 'Pick doctor, service, and date for slots.' : undefined}
                onChange={(t) =>
                  setValue('preferred_time', t, { shouldValidate: true, shouldDirty: true })
                }
              />
            </FormRow>
            <div className="mt-3">
              <FormTextarea name="special_notes" label="Notes" minRows={2} />
            </div>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5">
              <div>
                <p className="text-xs text-gray-500">Clinic</p>
                <p className="font-medium text-gray-900">{CLINIC_LABEL}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Fee preview</p>
                <p className="font-medium text-gray-900">
                  {feePreview != null && !Number.isNaN(feePreview)
                    ? `₹${feePreview.toLocaleString('en-IN')}`
                    : '—'}
                </p>
                <p className="text-[11px] text-gray-400">Collected via invoice after the visit</p>
              </div>
            </div>
          </FormSectionCard>
        </FormCompactCard>
      </Form>
    </FormPageLayout>
  );
}
