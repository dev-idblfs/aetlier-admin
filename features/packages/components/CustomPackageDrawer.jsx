/**
 * "Custom package" — the quickest way to build a one-off package while at the desk.
 * Pick services, adjust the price, create. `onCreated(package)` continues the flow.
 */

'use client';

import { toast } from 'react-hot-toast';
import { Button } from '@/lib/heroui';
import SideDrawer from '@/components/ui/SideDrawer';
import { useCreatePackageMutation } from '@/redux/services/api';
import { getApiErrorMessage } from '@/lib/apiErrors';
import PackageFields, { usePackageForm } from './PackageFields';
import { packagePayload } from '../packageUtils';

const ONE_OFF = { is_template: false };
const REUSABLE = { is_template: true };

function CustomPackageContent({ onClose, onCreated, submitLabel, reusable, title }) {
    const { methods, services } = usePackageForm(null, reusable ? REUSABLE : ONE_OFF);
    const [createPackage, { isLoading }] = useCreatePackageMutation();

    const submit = methods.handleSubmit(async (values) => {
        try {
            const created = await createPackage(packagePayload(values, services)).unwrap();
            toast.success('Package created');
            onClose();
            onCreated?.(created);
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Failed to create package'));
        }
    });

    return (
        <SideDrawer
            isOpen
            onOpenChange={(open) => !open && onClose()}
            title={title}
            footer={(
                <>
                    <Button variant="flat" type="button" onPress={onClose}>Cancel</Button>
                    <Button color="primary" type="button" isLoading={isLoading} onPress={() => submit()}>
                        {submitLabel}
                    </Button>
                </>
            )}
        >
            <PackageFields methods={methods} services={services} compact />
        </SideDrawer>
    );
}

export default function CustomPackageDrawer({ isOpen, onClose, onCreated, submitLabel = 'Create package', reusable = false, title = 'Custom package' }) {
    // Mounted only while open, so every use starts from a clean form.
    return isOpen ? <CustomPackageContent onClose={onClose} onCreated={onCreated} submitLabel={submitLabel} reusable={reusable} title={title} /> : null;
}
