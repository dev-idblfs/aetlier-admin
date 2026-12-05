/**
 * After changing roles/permissions, reload the signed-in admin's own profile
 * when the change could affect them, so the sidebar and page guards update
 * without a sign-out.
 */
'use client';

import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchUserProfile } from '@/redux/slices/authSlice';

export default function useRefreshOwnAccess() {
    const dispatch = useDispatch();
    const me = useSelector((state) => state.auth.user);

    const refreshIf = useCallback((affectsMe) => {
        if (affectsMe) dispatch(fetchUserProfile());
    }, [dispatch]);

    return { me, refreshIf };
}
