'use client';

import { useParams } from 'next/navigation';
import RoleEditor from '@/features/roles/RoleEditor';

export default function RolePage() {
    const { id } = useParams();
    return <RoleEditor key={id} roleId={id} />;
}
