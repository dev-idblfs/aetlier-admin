/**
 * Admin Layout Component
 * Desktop sidebar + mobile left-drawer navigation
 */

'use client';

import { useEffect, useState, useRef, createContext, useContext } from 'react';
import { QuickCreateProvider } from '@/features/quick-create/QuickCreate';
import { useDispatch, useSelector } from 'react-redux';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Spinner } from '@/lib/heroui';
import Cookies from 'js-cookie';
import Sidebar from './Sidebar';
import Header from './Header';
import RoutePermissionGuard from '@/components/RoutePermissionGuard';
import MobileActionBar from '@/components/ui/MobileActionBar';
import { NavigationGuardProvider } from './NavigationGuard';
import { fetchUserProfile, setLoading } from '@/redux/slices/authSlice';
import { useGetNavigationPermissionPresetsQuery, api } from '@/redux/services/api';
import { canAccessAdminPortal } from '@/utils/permissions';
import { setDynamicRouteRules } from '@/utils/routeAccess';
import config from '@/config';
import { canRefreshSession, refreshAccessToken } from '@/services/sessionApi';
import { setAccessTokenCookie } from '@/lib/authCookies';
import useKeyboardInset from '@/hooks/useKeyboardInset';
import SetupBanner from '@/components/onboarding/SetupBanner';
import { usePlatformHost } from '@/lib/platformHost';

// Context for sidebar state + page title + breadcrumbs
export const SidebarContext = createContext({
    isMobileOpen: false,
    setIsMobileOpen: () => { },
    isCollapsed: false,
    setIsCollapsed: () => { },
    pageTitle: '',
    setPageTitle: () => { },
    breadcrumbs: [],
    setBreadcrumbs: () => { },
    headerActions: null,
    setHeaderActions: () => { },
    mobileActions: null,
    setMobileActions: () => { },
});

export const useSidebar = () => useContext(SidebarContext);

export default function AdminLayout({ children }) {
    const dispatch = useDispatch();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const redirectedRef = useRef(false);
    // The platform host has no clinic admin: it only serves the console, which signs in on its own.
    const onPlatformHost = usePlatformHost();
    const { user, permissions, isLoading, isAuthenticated } = useSelector((state) => state.auth);
    const { data: navPresets } = useGetNavigationPermissionPresetsQuery(undefined, {
        skip: !isAuthenticated,
    });

    useEffect(() => {
        if (navPresets?.route_rules?.length) {
            setDynamicRouteRules(navPresets.route_rules);
        }
    }, [navPresets]);

    const [isMobileOpen, setIsMobileOpen] = useState(false);
    useKeyboardInset();
    const [isCollapsed, setIsCollapsed] = useState(false);

    // iPad landscape / small laptops (1024–1279px): start with the 80px icon rail so
    // tables get ~200px more width. Users can still expand it; crossing the
    // breakpoint (e.g. rotating the iPad) re-applies the default.
    useEffect(() => {
        const media = window.matchMedia('(min-width: 1024px) and (max-width: 1279px)');
        const apply = () => setIsCollapsed(media.matches);
        apply();
        media.addEventListener('change', apply);
        return () => media.removeEventListener('change', apply);
    }, []);
    const [pageTitle, setPageTitle] = useState('');
    const [breadcrumbs, setBreadcrumbs] = useState([]);
    const [headerActions, setHeaderActions] = useState(null);
    const [mobileActions, setMobileActions] = useState(null);

    useEffect(() => {
        if (onPlatformHost) router.replace('/platform/brands');
    }, [onPlatformHost, router]);

    // Fetch user profile on mount only when a token exists
    useEffect(() => {
        if (onPlatformHost !== false) return;
        const token = Cookies.get(config.tokenKey);
        if (token) {
            dispatch(fetchUserProfile());
            return;
        }
        // Access cookie gone (e.g. user returns after a long absence): the
        // refresh session may still be valid — restore silently.
        if (!canRefreshSession()) {
            dispatch(setLoading(false));
            return;
        }
        refreshAccessToken()
            .then((refreshed) => {
                const next = refreshed?.tokens?.access_token;
                if (!next) throw new Error('no token');
                setAccessTokenCookie(next);
                dispatch(fetchUserProfile());
            })
            .catch(() => dispatch(setLoading(false)));
    }, [dispatch, onPlatformHost]);

    // Hydrate permissions via /auth/me (works for doctors). Admin-only
    // GET /admin/users/:id/permissions is not available to staff roles.
    useEffect(() => {
        const hasPerms = Boolean(user?.permissions?.length || permissions?.length);
        if (user?.id && !hasPerms) {
            dispatch(fetchUserProfile())
                .unwrap()
                .then(() => {
                    dispatch(api.util.invalidateTags(['Navigation']));
                })
                .catch((error) => {
                    console.error('Failed to refresh user permissions:', error);
                });
        }
    }, [user?.id, user?.permissions?.length, permissions?.length, dispatch]);

    // Check authentication and role — redirect once
    useEffect(() => {
        if (isLoading || onPlatformHost !== false) return;

        if (!isAuthenticated) {
            if (redirectedRef.current) return;
            redirectedRef.current = true;
            const query = searchParams.toString();
            const returnTo = encodeURIComponent(
                `${pathname}${query ? `?${query}` : ''}`
            );
            router.replace(`/login?returnTo=${returnTo}`);
            return;
        }

        if (user && !canAccessAdminPortal(user)) {
            router.replace('/unauthorized');
        }
    }, [isLoading, isAuthenticated, user, router, pathname, searchParams, onPlatformHost]);

    if (isLoading || onPlatformHost !== false) {
        return (
            <div className="min-h-dvh flex items-center justify-center bg-gray-50">
                <div className="text-center">
                    <Spinner size="lg" color="primary" />
                    <p className="mt-4 text-gray-600">Loading...</p>
                </div>
            </div>
        );
    }

    if (!isAuthenticated || !user) {
        return null;
    }

    return (
        <SidebarContext.Provider value={{ isMobileOpen, setIsMobileOpen, isCollapsed, setIsCollapsed, pageTitle, setPageTitle, breadcrumbs, setBreadcrumbs, headerActions, setHeaderActions, mobileActions, setMobileActions }}>
            <NavigationGuardProvider>
            <QuickCreateProvider>
            <div className="min-h-dvh bg-gray-50">
                <Sidebar />

                {/* Main content - responsive margin */}
                <div className={`
                    min-h-dvh flex flex-col transition-all duration-300
                    ${isCollapsed ? 'lg:ml-[80px]' : 'lg:ml-[280px]'}
                `}>
                    <Header />
                    <main className={`flex-1 px-3 py-3 md:px-4 md:py-4 ${mobileActions?.length ? 'max-md:pb-[calc(5rem+env(safe-area-inset-bottom))]' : ''}`}>
                        <SetupBanner />
                        <RoutePermissionGuard>{children}</RoutePermissionGuard>
                    </main>
                    <MobileActionBar actions={mobileActions || []} />
                </div>
            </div>
            </QuickCreateProvider>
            </NavigationGuardProvider>
        </SidebarContext.Provider>
    );
}
