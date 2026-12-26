'use client';

import CustomPackageDrawer from '@/features/packages/components/CustomPackageDrawer';

export default function QuickPackage({ options, onDone, onClose }) {
    return (
        <CustomPackageDrawer
            isOpen
            reusable={options.reusable}
            title={options.reusable ? 'New package' : 'Custom package'}
            onClose={onClose}
            onCreated={onDone}
        />
    );
}
