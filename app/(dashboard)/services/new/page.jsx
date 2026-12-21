'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { useSelector } from 'react-redux';
import AccessDenied from '@/components/AccessDenied';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';

import { useCreateServiceMutation } from '@/redux/services/api';
import ServiceForm from '@/features/services/components/ServiceForm';
import { applyServerErrors, parseApiValidationErrors, getApiErrorMessage } from '@/lib/apiErrors';

export default function NewServicePage() {
    const router = useRouter();
    const authUser = useSelector((st) => st.auth.user);
    const [createService, { isLoading }] = useCreateServiceMutation();

    const onSubmit = async (data, methods) => {
        try {
            await createService(data).unwrap();
            toast.success('Service created successfully');
            router.push('/services');
        } catch (error) {
            console.error('Service creation error:', error);
            if (error?.status === 422) {
                const { fieldErrors, formError } = parseApiValidationErrors(error?.data);
                applyServerErrors(methods, fieldErrors);
                if (formError) {
                    methods.setError('root', { type: 'server', message: formError });
                }
            } else {
                toast.error(getApiErrorMessage(error, 'Failed to create service'));
            }
        }
    };

    if (!hasPermission(authUser, PERMISSIONS.SERVICE_CREATE)) {
        return <AccessDenied title="Access denied" message="You need service create permission to add services." />;
    }

    return (
        <ServiceForm
            title="Add New Service"
            breadcrumbs={[
                { label: 'Services', href: '/services' },
                { label: 'Add New' },
            ]}
            submitLabel="Create Service"
            onSubmit={onSubmit}
            isLoading={isLoading}
        />
    );
}
