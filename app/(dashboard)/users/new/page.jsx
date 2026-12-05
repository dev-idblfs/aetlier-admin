'use client';

import { useUnsavedChangesGuard } from '@/components/layout/NavigationGuard';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Save } from '@/lib/icons';
import { Button } from '@/lib/heroui';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { useCreateUserMutation } from '@/redux/services/api';
import { userSchema } from '@/lib/validation';
import { Form } from '@/components/ui/Form';
import { FormInput, FormSwitchRow, FormRow, FormDivider } from '@/components/ui/FormFields';
import { FormPageLayout, FormSectionCard, FormActions, FormCompactCard } from '@/components/ui';

export default function NewUserPage() {
    const router = useRouter();
    const [createUser, { isLoading }] = useCreateUserMutation();

    const methods = useForm({
        resolver: zodResolver(userSchema),
        defaultValues: {
            email: '',
            password: '',
            first_name: '',
            last_name: '',
            phone: '',
            age: '',
            user_type: 'PATIENT',
            is_active: true,
        },
    });
    useUnsavedChangesGuard(methods.formState.isDirty);

    const { formState: { isSubmitting } } = methods;

    const onSubmit = async (data) => {
        try {
            const name = `${data.first_name} ${data.last_name}`.trim();

            await createUser({
                email: data.email || undefined,
                name: name,
                phone: data.phone,
                age: data.age,
                password: data.password || undefined,
                is_active: data.is_active,
                user_type: data.user_type,
            }).unwrap();

            toast.success('User created successfully');
            router.push('/users');
        } catch (error) {
            toast.error(error?.data?.detail || 'Failed to create user');
        }
    };

    return (
        <FormPageLayout
            title="Add New User"
            breadcrumbs={[
                { label: 'Users', href: '/users' },
                { label: 'Add New' },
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
                                isLoading={isLoading || isSubmitting}
                                startContent={!isLoading && !isSubmitting && <Save className="w-4 h-4" />}
                                className="w-full sm:w-auto"
                            >
                                Create User
                            </Button>
                        </FormActions>
                    )}
                >
                    <FormSectionCard embedded title="Basic Information">
                        <FormRow columns={2}>
                            <FormInput name="first_name" label="First Name" placeholder="Enter first name" isRequired />
                            <FormInput name="last_name" label="Last Name" placeholder="Enter last name" isRequired />
                            <FormInput name="email" label="Email" type="email" placeholder="user@example.com" description="Email, phone, or both — at least one is required." />
                            <FormInput name="phone" label="Phone" type="tel" placeholder="+91 9876543210" />
                            <FormInput name="age" label="Age (years)" type="number" min={0} max={120} step={1} />
                        </FormRow>
                    </FormSectionCard>

                    <FormDivider />

                    <FormSectionCard embedded title="Account & status">
                        <FormRow columns={2}>
                            <FormInput
                                name="password"
                                label="Password (optional)"
                                type="password"
                                autoComplete="new-password"
                                placeholder="Leave blank to skip"
                                description="Without a password the user signs in with Google or sets one via Forgot password."
                            />
                        </FormRow>
                        <p className="mt-3 text-xs text-default-500">
                            Creates a patient account. The email or phone you enter counts as verified, so the user can sign in with either. To add a doctor, use{' '}
                            <Link href="/doctors/new" className="text-primary-600 underline underline-offset-2">
                                Doctors → Add doctor
                            </Link>
                            {' '}so the profile and doctor role are set. Staff access is granted from Manage Roles.
                        </p>
                        <div className="mt-3 space-y-2">
                            <FormSwitchRow
                                name="is_active"
                                label="Active Status"
                                description="User can login and access the system"
                            />
                        </div>
                    </FormSectionCard>
                </FormCompactCard>
            </Form>
        </FormPageLayout>
    );
}
