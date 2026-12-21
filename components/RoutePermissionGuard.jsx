'use client';

import { useEffect, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import AccessDenied from '@/components/AccessDenied';
import {
  canViewDashboardHome,
  findFirstAccessibleHref,
  resolveAdminRouteAccess,
} from '@/utils/routeAccess';
import { filterNavItemsByPermission, withUserPermissions } from '@/utils/navAccess';
import { useGetNavigationQuery } from '@/redux/services/api';

export default function RoutePermissionGuard({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useSelector((state) => state.auth.user);
  const permissions = useSelector((state) => state.auth.permissions);
  const authUser = withUserPermissions(user, permissions);

  const access = useMemo(
    () => resolveAdminRouteAccess(pathname, authUser),
    [pathname, authUser],
  );

  const isHome = !pathname || pathname === '/';
  const lacksHome = Boolean(authUser) && isHome && !canViewDashboardHome(authUser);

  // Only needed to pick a landing page for users without dashboard access.
  const { data: navItems } = useGetNavigationQuery(undefined, {
    skip: !lacksHome,
  });

  const landingHref = useMemo(() => {
    if (!lacksHome || !navItems?.length) return null;
    return findFirstAccessibleHref(
      filterNavItemsByPermission(navItems, authUser),
      authUser,
    );
  }, [lacksHome, navItems, authUser]);

  useEffect(() => {
    if (landingHref) router.replace(landingHref);
  }, [landingHref, router]);

  if (!user) {
    return null;
  }

  if (!access.allowed) {
    return <AccessDenied />;
  }

  // Redirecting to the first permitted module instead of an empty dashboard.
  if (landingHref) {
    return null;
  }

  return children;
}
