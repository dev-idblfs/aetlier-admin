'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Spinner } from '@/lib/heroui';
import RoleEditor from '@/features/roles/RoleEditor';

function NewRole() {
    const from = useSearchParams().get('from');
    return <RoleEditor key={from || 'blank'} startFromRoleId={from} />;
}

export default function NewRolePage() {
    return (
        <Suspense fallback={<div className="flex justify-center py-24"><Spinner size="lg" /></div>}>
            <NewRole />
        </Suspense>
    );
}
