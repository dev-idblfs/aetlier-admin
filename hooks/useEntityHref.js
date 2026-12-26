'use client';

import { useCallback } from 'react';
import { useSelector } from 'react-redux';
import { entityHref } from '@/components/audit/entityRoutes';
import useBrandFeatures from '@/hooks/useBrandFeatures';
import { featureForPath } from '@/lib/features';
import { withUserPermissions } from '@/utils/navAccess';

/** `(entityType, id) => href | null`, null when the user may not open it or its feature is off. */
export default function useEntityHref() {
    const { user, permissions } = useSelector((state) => state.auth);
    const { isOn } = useBrandFeatures();
    return useCallback(
        (entityType, id) => {
            const href = entityHref(withUserPermissions(user, permissions), entityType, id);
            const feature = featureForPath(href);
            return feature && !isOn(feature) ? null : href;
        },
        [user, permissions, isOn],
    );
}
