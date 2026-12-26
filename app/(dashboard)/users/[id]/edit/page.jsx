'use client';

import { bookingHref } from '@/features/appointments/bookingLink';
import { useUnsavedChangesGuard } from '@/components/layout/NavigationGuard';
import { useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Save } from '@/lib/icons';
import { Button, SelectItem, Spinner } from '@/lib/heroui';
import { toast } from 'react-hot-toast';
import { useSelector } from 'react-redux';
import AccessDenied from '@/components/AccessDenied';
import { canReadAppointments, hasPermission, PERMISSIONS } from '@/utils/permissions';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { useGetUserQuery, useUpdateUserMutation } from '@/redux/services/api';
import { userUpdateSchema } from '@/lib/validation';
import { Form } from '@/components/ui/Form';
import { FormInput, FormSelect, FormSwitchRow, FormRow, FormDivider } from '@/components/ui/FormFields';
import { FormPageLayout, FormSectionCard, FormActions, FormCompactCard, RelatedLinks } from '@/components/ui';

const USER_TYPES = [
    { key: 'PATIENT', label: 'Patient' },
    { key: 'DOCTOR', label: 'Doctor' },
];

export default function EditUserPage() {
    const router = useRouter();
    const params = useParams();
    const userId = params.id;

    const authUser = useSelector((st) => st.auth.user);
    const canEditUser = hasPermission(authUser, PERMISSIONS.USER_UPDATE_ANY);
    const canViewAppointments = canReadAppointments(authUser);
    const canViewDoctors = hasPermission(authUser, PERMISSIONS.DOCTOR_READ_ANY);
    const { data: user, isLoading: isLoadingUser } = useGetUserQuery(userId, { skip: !canEditUser });
    const [updateUser, { isLoading: isUpdating }] = useUpdateUserMutation();

    const methods = useForm({
        resolver: zodResolver(userUpdateSchema),
        defaultValues: {
            email: '',
            first_name: '',
            last_name: '',
            phone: '',
            age: '',
            password: '',
            user_type: 'PATIENT',
            is_active: true,
            is_verified: false,
        },
    });
    useUnsavedChangesGuard(methods.formState.isDirty);

    const { reset, formState: { isSubmitting } } = methods;

    useEffect(() => {
        if (user) {
            let firstName = user.first_name || '';
            let lastName = user.last_name || '';

            if (!firstName && user.name) {
                const nameParts = user.name.split(' ');
                firstName = nameParts[0] || '';
                lastName = nameParts.slice(1).join(' ') || '';
            }

            reset({
                email: user.email || '',
                first_name: firstName,
                last_name: lastName,
                phone: user.phone || '',
                age: user.age ?? '',
                password: '',
                user_type: user.user_type || 'PATIENT',
                is_active: user.is_active ?? true,
                is_verified: user.is_verified ?? false,
            });
        }
    }, [user, reset]);

    const onSubmit = async (data) => {
        try {
            const name = `${data.first_name} ${data.last_name}`.trim();

            await updateUser({
                id: userId,
                name: name,
                phone: data.phone,
                age: data.age,
                is_active: data.is_active,
                is_verified: data.is_verified,
                user_type: data.user_type,
                ...(data.password ? { password: data.password } : {}),
            }).unwrap();

            toast.success('User updated successfully');
            router.push('/users');
        } catch (error) {
            toast.error(error?.data?.detail || 'Failed to update user');
        }
    };

    if (isLoadingUser) {
        return (
            <div className="flex items-center justify-center py-24">
                <Spinner size="lg" />
            </div>
        );
    }

    if (!canEditUser) {
        return <AccessDenied title="Access denied" message="You need user update permission to edit users." />;
    }

    if (!user) {
        return (
            <div className="flex flex-col items-center justify-center py-24">
                <p className="text-gray-600 mb-4">User not found</p>
                <Button onPress={() => router.back()}>Go Back</Button>
            </div>
        );
    }

    const displayName = user.first_name
        ? `${user.first_name} ${user.last_name || ''}`.trim()
        : user.name || 'Edit';
    const relatedItems = [
        {
            label: 'View profile',
            href: `/users/${userId}`,
            meta: 'Detail',
        },
        ...(user.user_type === 'DOCTOR' && canViewDoctors
            ? [
                  {
                      label: 'Doctor profile',
                      href: `/doctors/${userId}/edit`,
                      meta: 'Doctor',
                  },
              ]
            : []),
        ...(canViewAppointments
            ? [
                  {
                      label: 'Appointments',
                      href: `/appointments?patient_id=${userId}`,
                      meta: 'List',
                  },
              ]
            : []),
        ...(user.user_type !== 'DOCTOR' && hasPermission(authUser, PERMISSIONS.APPOINTMENT_CREATE)
            ? [{ label: 'Book appointment', href: bookingHref(userId), meta: 'Create' }]
            : []),
        ...(hasPermission(authUser, PERMISSIONS.INVOICE_CREATE)
            ? [{ label: 'New invoice', href: `/invoices/new?customer_id=${userId}`, meta: 'Create' }]
            : []),
    ];

    return (
        <FormPageLayout
            title="Edit User"
            breadcrumbs={[
                { label: 'Users', href: '/users' },
                { label: displayName },
            ]}
            cancelHref="/users"
        >
            <Form methods={methods} onSubmit={onSubmit}>
                <FormCompactCard
                    footer={(
                        <FormActions inline>
                            <Button
                                color="primary"
                                type="submit"
                                isLoading={isUpdating || isSubmitting}
                                startContent={(!isUpdating && !isSubmitting) && <Save className="w-4 h-4" />}
                                className="w-full sm:w-auto"
                            >
                                Save Changes
                            </Button>
                        </FormActions>
                    )}
                >
                    <RelatedLinks title="Related" items={relatedItems} />

                    <FormDivider />

                    <FormSectionCard embedded title="Basic Information">
                        <FormRow columns={2}>
                            <FormInput name="first_name" label="First Name" placeholder="Enter first name" isRequired />
                            <FormInput name="last_name" label="Last Name" placeholder="Enter last name" isRequired />
                            <FormInput
                                name="email"
                                label="Email"
                                type="email"
                                placeholder="user@example.com"
                                isRequired
                                isReadOnly
                                description="Email cannot be changed"
                            />
                            <FormInput name="phone" label="Phone" type="tel" placeholder="+91 9876543210" />
                            <FormInput name="age" label="Age (years)" type="number" min={0} max={120} step={1} isReadOnly={Boolean(user?.date_of_birth)} />
                        </FormRow>
                    </FormSectionCard>

                    <FormDivider />

                    <FormSectionCard embedded title="Account & status">
                        <FormRow columns={2}>
                            <FormSelect
                                name="user_type"
                                label="User Type"
                                placeholder="Select persona"
                                description="Persona only — staff access uses Manage Roles"
                            >
                                {USER_TYPES.map((type) => (
                                    <SelectItem key={type.key} value={type.key}>{type.label}</SelectItem>
                                ))}
                            </FormSelect>
                            <FormInput
                                name="password"
                                label="New Password"
                                type="password"
                                placeholder="Leave blank to keep current"
                                description="Minimum 8 characters"
                            />
                        </FormRow>
                        <div className="mt-3 space-y-2">
                            <FormSwitchRow
                                name="is_active"
                                label="Active Status"
                                description="User can login and access the system"
                            />
                            <FormSwitchRow
                                name="is_verified"
                                label="Email Verified"
                                description="Mark user's email as verified"
                            />
                        </div>
                    </FormSectionCard>
                </FormCompactCard>
            </Form>
        </FormPageLayout>
    );
}
