/**
 * Admin login — native form + SSO via shared session cookie (prod).
 */

'use client';

export const dynamic = 'force-dynamic';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useDispatch } from 'react-redux';
import { Spinner } from '@/lib/heroui';
import AdminSignIn from '@/components/auth/AdminSignIn';
import { canAccessAdminPortal } from '@/utils/permissions';
import { refreshAccessToken, canRefreshSession } from '@/services/sessionApi';
import apiClient from '@/lib/apiClient';
import { usePlatformHost } from '@/lib/platformHost';
import { setAccessTokenCookie, getAccessTokenCookie, removeAccessTokenCookie } from '@/lib/authCookies';
import { setLoading } from '@/redux/slices/authSlice';

function resolveReturnTo(searchParams) {
  const raw = searchParams.get('returnTo');
  if (raw?.startsWith('/') && !raw.startsWith('//') && raw !== '/login') {
    return raw;
  }
  return '/';
}

function LoginContent() {
  const router = useRouter();
  const dispatch = useDispatch();
  const searchParams = useSearchParams();
  const [phase, setPhase] = useState('checking');
  const [accessDenied, setAccessDenied] = useState(false);

  const returnTo = resolveReturnTo(searchParams);
  const onPlatformHost = usePlatformHost();

  const showLoginForm = useCallback(() => {
    dispatch(setLoading(false));
    setPhase('form');
  }, [dispatch]);

  const enterDashboard = useCallback(() => {
    router.replace(returnTo);
  }, [router, returnTo]);

  const trySsoBootstrap = useCallback(async () => {
    setPhase('checking');
    setAccessDenied(false);

    let accessToken = getAccessTokenCookie();
    if (!accessToken && canRefreshSession()) {
      try {
        const refreshed = await refreshAccessToken();
        accessToken = refreshed?.tokens?.access_token;
        if (accessToken) {
          setAccessTokenCookie(accessToken);
        }
      } catch {
        accessToken = null;
      }
    }

    if (!accessToken) {
      showLoginForm();
      return;
    }

    try {
      const { data: user } = await apiClient.get('/auth/me', {
        headers: { Authorization: `Bearer ${accessToken}` },
        skipAuthRedirect: true,
      });

      if (!canAccessAdminPortal(user)) {
        removeAccessTokenCookie();
        setAccessDenied(true);
        showLoginForm();
        return;
      }

      enterDashboard();
    } catch {
      removeAccessTokenCookie();
      showLoginForm();
    }
  }, [enterDashboard, showLoginForm]);

  useEffect(() => {
    // The console has its own sign-in.
    if (onPlatformHost) router.replace('/platform/brands');
    else if (onPlatformHost === false) trySsoBootstrap();
  }, [onPlatformHost, router, trySsoBootstrap]);

  const handleSignInSuccess = async (signInResult) => {
    const user = signInResult?.user;
    if (!user) {
      setAccessDenied(false);
      return;
    }

    if (!canAccessAdminPortal(user)) {
      removeAccessTokenCookie();
      setAccessDenied(true);
      return;
    }

    enterDashboard();
  };

  if (phase === 'checking') {
    return (
      <div className="min-h-dvh bg-gray-50 flex items-center justify-center">
        <div className="text-center space-y-4">
          <Spinner size="lg" color="primary" />
          <p className="text-gray-600">Checking your session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-gray-50 flex items-start sm:items-center justify-center px-4 py-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-5 sm:p-8 shadow-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-gray-900">Aetlier Admin</h1>
          <p className="mt-1 text-sm text-gray-500">Sign in to the staff portal</p>
        </div>

        {accessDenied && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            This account does not have admin portal access. Contact your
            administrator if you believe this is an error.
          </div>
        )}

        <AdminSignIn onSuccess={handleSignInSuccess} />
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-gray-50 flex items-center justify-center">
          <Spinner size="lg" color="primary" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
