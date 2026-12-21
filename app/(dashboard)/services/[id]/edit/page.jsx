'use client';

import { useRouter, useParams } from 'next/navigation';
import { Button, Spinner } from '@/lib/heroui';
import { toast } from 'react-hot-toast';
import { useSelector } from 'react-redux';
import AccessDenied from '@/components/AccessDenied';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';

import { useGetServiceQuery, useUpdateServiceMutation } from '@/redux/services/api';
import ServiceForm from '@/features/services/components/ServiceForm';
import { applyServerErrors, parseApiValidationErrors, getApiErrorMessage } from '@/lib/apiErrors';

export default function EditServicePage() {
    const router = useRouter();
    const params = useParams();
    const serviceId = params.id;

    const authUser = useSelector((st) => st.auth.user);
    const canEditService = hasPermission(authUser, PERMISSIONS.SERVICE_UPDATE);
    const { data: service, isLoading: isLoadingService } = useGetServiceQuery(serviceId, { skip: !canEditService });
    const [updateService, { isLoading: isUpdating }] = useUpdateServiceMutation();

    const onSubmit = async (data, methods) => {
        try {
            await updateService({
                id: serviceId,
                ...data,
            }).unwrap();

            toast.success('Service updated successfully');
            router.push('/services');
        } catch (error) {
            if (error?.status === 422) {
                const { fieldErrors, formError } = parseApiValidationErrors(error?.data);
                applyServerErrors(methods, fieldErrors);
                if (formError) {
                    methods.setError('root', { type: 'server', message: formError });
                }
            } else {
                toast.error(getApiErrorMessage(error, 'Failed to update service'));
            }
        }
    };

    if (!canEditService) {
        return <AccessDenied title="Access denied" message="You need service update permission to edit services." />;
    }

    if (isLoadingService) {
        return (
            <div className="flex items-center justify-center py-24">
                <Spinner size="lg" />
            </div>
        );
    }

    if (!service) {
        return (
            <div className="flex flex-col items-center justify-center py-24">
                <p className="text-gray-600 mb-4">Service not found</p>
                <Button onPress={() => router.back()}>Go Back</Button>
            </div>
        );
    }

    return (
        <ServiceForm
            initialData={service}
            serviceId={serviceId}
            title="Edit Service"
            breadcrumbs={[
                { label: 'Services', href: '/services' },
                { label: service.name || 'Edit' },
            ]}
            submitLabel="Save Changes"
            onSubmit={onSubmit}
            isLoading={isUpdating}
        />
    );
}
