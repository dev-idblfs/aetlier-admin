/**
 * The platform console: its own sign-in, authenticator set-up and frame, apart from the clinic admin.
 * Rendered only on the platform host.
 */

'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useDispatch } from 'react-redux';
import { Button, Spinner } from '@/lib/heroui';
import { Alert, MobileActionBar } from '@/components/ui';
import { SidebarContext } from '@/components/layout/AdminLayout';
import { NavigationGuardProvider } from '@/components/layout/NavigationGuard';
import { PLATFORM_NAV_ITEMS } from '@/constants/platformNav';
import { usePlatformHost } from '@/lib/platformHost';
import { api } from '@/redux/services/api';
import { loadPlatformAccount, platformSignOut } from '@/services/platformSession';
import MfaEnrollment from './MfaEnrollment';
import PlatformSignIn from './PlatformSignIn';

const Centered = ({ children }) => (
  <div className="min-h-dvh flex items-center justify-center bg-gray-50 px-4">{children}</div>
);

export default function PlatformShell({ children }) {
  const onPlatformHost = usePlatformHost();
  const pathname = usePathname();
  const dispatch = useDispatch();
  // undefined: not looked up yet; null: signed out.
  const [account, setAccount] = useState(undefined);
  const [failed, setFailed] = useState(false);
  const [pageTitle, setPageTitle] = useState('');
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  const [headerActions, setHeaderActions] = useState(null);
  const [mobileActions, setMobileActions] = useState(null);

  const load = useCallback(() => {
    loadPlatformAccount()
      .then((found) => {
        setFailed(false);
        setAccount(found);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    if (onPlatformHost) load();
  }, [onPlatformHost, load]);

  const signOut = async () => {
    await platformSignOut().catch(() => {});
    dispatch(api.util.resetApiState());
    setAccount(null);
  };

  if (onPlatformHost === false) {
    return (
      <Centered>
        <Alert variant="warning" title="Not available here" message="The platform console is only available on the platform host." />
      </Centered>
    );
  }
  if (failed) {
    return (
      <Centered>
        <div className="space-y-3 text-center">
          <Alert variant="danger" title="Platform console unavailable" message="The server could not be reached." />
          <Button color="primary" onPress={load}>Try again</Button>
        </div>
      </Centered>
    );
  }
  if (onPlatformHost === null || account === undefined) return <Centered><Spinner size="lg" /></Centered>;
  if (account === null) return <PlatformSignIn onSignedIn={setAccount} />;

  return (
    <SidebarContext.Provider
      value={{
        isMobileOpen: false, setIsMobileOpen: () => {}, isCollapsed: false, setIsCollapsed: () => {},
        pageTitle, setPageTitle, breadcrumbs, setBreadcrumbs, headerActions, setHeaderActions,
        mobileActions, setMobileActions,
      }}
    >
      <NavigationGuardProvider>
        <div className="min-h-dvh bg-gray-50">
          <header className="border-b border-gray-200 bg-white px-4 py-2">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <span className="font-semibold text-gray-900">Peqla Platform</span>
              <nav className="flex flex-wrap gap-1">
                {PLATFORM_NAV_ITEMS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-md px-3 py-1.5 text-sm ${pathname.startsWith(item.href) ? 'bg-gray-100 font-medium text-gray-900' : 'text-gray-600 hover:text-gray-900'}`}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
              <div className="ml-auto flex items-center gap-3">
                <span className="hidden text-sm text-gray-500 sm:inline">{account.email}</span>
                <Button size="sm" variant="flat" onPress={signOut}>Sign out</Button>
              </div>
            </div>
          </header>
          <main className={`px-3 py-3 md:px-4 md:py-4 ${mobileActions?.length ? 'max-md:pb-[calc(5rem+env(safe-area-inset-bottom))]' : ''}`}>
            {!account.mfa_enabled ? (
              <MfaEnrollment onEnabled={load} />
            ) : (
              <>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h1 className="text-lg font-semibold text-gray-900">{pageTitle}</h1>
                  {headerActions && <div className="flex flex-wrap items-center gap-2">{headerActions}</div>}
                </div>
                {children}
              </>
            )}
          </main>
          <MobileActionBar actions={mobileActions || []} />
        </div>
      </NavigationGuardProvider>
    </SidebarContext.Provider>
  );
}
