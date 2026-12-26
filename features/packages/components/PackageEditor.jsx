/** Full-page create/edit form for a package. */

'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { Save } from '@/lib/icons';
import { Button } from '@/lib/heroui';
import { FormActions, FormCompactCard, FormPageLayout } from '@/components/ui';
import { useUnsavedChangesGuard } from '@/components/layout/NavigationGuard';
import { useCreatePackageMutation, useUpdatePackageMutation } from '@/redux/services/api';
import { getApiErrorMessage } from '@/lib/apiErrors';
import PackageFields, { usePackageForm } from './PackageFields';
import PackageSummary from './PackageSummary';
import { packagePayload } from '../packageUtils';

export default function PackageEditor({ pkg, readOnly = false }) {
    const router = useRouter();
    const { methods, services } = usePackageForm(pkg);
    const [createPackage, { isLoading: creating }] = useCreatePackageMutation();
    const [updatePackage, { isLoading: updating }] = useUpdatePackageMutation();
    useUnsavedChangesGuard(methods.formState.isDirty);

    const onSubmit = async (values) => {
        const payload = packagePayload(values, services);
        try {
            if (pkg) await updatePackage({ id: pkg.id, ...payload }).unwrap();
            else await createPackage(payload).unwrap();
            toast.success(pkg ? 'Package updated' : 'Package created');
            router.push('/packages');
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Failed to save package'));
        }
    };

    const title = pkg ? pkg.name : 'New package';
    return (
        <FormPageLayout
            title={title}
            breadcrumbs={[{ label: 'Packages', href: '/packages' }, { label: title }]}
            cancelHref="/packages"
            maxWidth="xl"
        >
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <form noValidate onSubmit={methods.handleSubmit(onSubmit)}>
                <FormCompactCard
                    footer={readOnly ? null : (
                        <FormActions inline>
                            <Button color="primary" type="submit" isLoading={creating || updating} startContent={<Save className="h-4 w-4" />} className="w-full sm:w-auto">
                                {pkg ? 'Save changes' : 'Create package'}
                            </Button>
                        </FormActions>
                    )}
                >
                    <fieldset disabled={readOnly} className="min-w-0">
                        <PackageFields methods={methods} services={services} />
                    </fieldset>
                </FormCompactCard>
            </form>
            <div className="order-first lg:order-none lg:sticky lg:top-20 lg:self-start">
                <PackageSummary control={methods.control} services={services} />
            </div>
            </div>
        </FormPageLayout>
    );
}
