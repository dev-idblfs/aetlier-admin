'use client';

import { useCallback } from 'react';
import { useSelector } from 'react-redux';
import { entityHref } from '@/components/audit/entityRoutes';
import { withUserPermissions } from '@/utils/navAccess';

/** `(entityType, id) => href | null`, null when the signed-in user may not open that record. */
export default function useEntityHref() {
    const { user, permissions } = useSelector((state) => state.auth);
    return useCallback(
        (entityType, id) => entityHref(withUserPermissions(user, permissions), entityType, id),
        [user, permissions],
    );
}
