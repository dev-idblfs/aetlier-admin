/**
 * Admin Header — mobile-first; page-level FilterBar owns search.
 */

'use client';

import { useSelector, useDispatch } from 'react-redux';
import { useNavigationGuard } from './NavigationGuard';
import { User, LogOut, ChevronRight, ArrowLeft, Menu, Settings } from '@/lib/icons';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import {
  Avatar,
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
} from '@/lib/heroui';
import { logout } from '@/redux/slices/authSlice';
import { getDisplayRole } from '@/utils/permissions';
import { useSidebar } from './AdminLayout';

function getBackHref(breadcrumbs) {
  for (let i = breadcrumbs.length - 1; i >= 0; i -= 1) {
    if (breadcrumbs[i]?.href) {
      return breadcrumbs[i].href;
    }
  }
  return null;
}

function getDisplayTitle(pageTitle, breadcrumbs) {
  if (pageTitle) return pageTitle;
  if (breadcrumbs.length > 0) {
    return breadcrumbs[breadcrumbs.length - 1].label;
  }
  return '';
}

export default function Header() {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const { pageTitle, breadcrumbs, headerActions, isMobileOpen, setIsMobileOpen } = useSidebar();
  const { guardNavigation } = useNavigationGuard();
  const isRoot = pathname === '/';
  const backHref = getBackHref(breadcrumbs);
  const displayTitle = getDisplayTitle(pageTitle, breadcrumbs);

  const handleBack = () => {
    guardNavigation(() => {
      if (backHref) router.push(backHref);
      else router.back();
    });
  };

  const handleLogout = () => {
    dispatch(logout({ returnPath: pathname }));
  };

  return (
    <header className="h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] bg-white border-b border-gray-200 flex items-center justify-between gap-2 px-3 md:px-4 sticky top-0 z-30">
      <div className="flex items-center gap-1 lg:hidden shrink-0">
        <button
          type="button"
          onClick={() => setIsMobileOpen(!isMobileOpen)}
          className="min-w-11 min-h-11 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors -ml-1"
          aria-label={isMobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={isMobileOpen}
        >
          <Menu className="w-5 h-5 text-gray-700" />
        </button>
        {!isRoot && (
          <button
            type="button"
            onClick={handleBack}
            className="min-w-11 min-h-11 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors md:hidden"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-gray-700" />
          </button>
        )}
      </div>

      <p className="md:hidden absolute left-1/2 -translate-x-1/2 text-sm font-semibold text-gray-900 truncate max-w-[38vw] pointer-events-none">
        {displayTitle || 'Admin'}
      </p>

      <div className="hidden md:flex items-center gap-1 min-w-0 flex-1">
        {!isRoot && (
          <button
            type="button"
            onClick={handleBack}
            className="min-w-10 min-h-10 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors shrink-0 mr-1"
            aria-label="Go back"
          >
            <ArrowLeft className="w-4 h-4 text-gray-600" />
          </button>
        )}
        <div className="flex flex-col justify-center min-w-0">
          {breadcrumbs.length > 0 && (
            <nav className="flex items-center gap-1 mb-0.5" aria-label="Breadcrumb">
              {breadcrumbs.map((crumb, i) => (
                <span key={i} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="w-3 h-3 text-gray-300" />}
                  {crumb.href ? (
                    <Link
                      href={crumb.href}
                      className="text-[11px] text-gray-400 hover:text-gray-700 transition-colors truncate max-w-[120px]"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="text-[11px] text-gray-400 truncate max-w-[120px]">
                      {crumb.label}
                    </span>
                  )}
                </span>
              ))}
            </nav>
          )}
          {displayTitle && (
            <p className="text-sm font-semibold text-gray-900 leading-tight truncate">
              {displayTitle}
            </p>
          )}
        </div>
      </div>

      <div className="hidden md:flex items-center gap-3">
        {headerActions && (
          <div className="flex items-center gap-2 shrink-0">{headerActions}</div>
        )}
      </div>

      <div className="flex items-center gap-1 md:gap-2 md:ml-3">
        <Dropdown placement="bottom-end">
          <DropdownTrigger>
            <button
              type="button"
              className="flex items-center gap-2 md:gap-3 min-h-11 px-1.5 rounded-lg hover:bg-gray-100 transition-colors"
              aria-label="Open account menu"
            >
              <Avatar
                src={user?.avatar}
                name={user?.name?.charAt(0).toUpperCase() || 'A'}
                size="sm"
                className="bg-primary-100"
                classNames={{
                  name: 'text-primary-700 font-semibold',
                }}
              />
              <div className="hidden md:block text-left">
                <p className="text-sm font-medium text-gray-900">{user?.name || 'Admin'}</p>
                <p className="text-xs text-gray-500 capitalize">{getDisplayRole(user)}</p>
              </div>
            </button>
          </DropdownTrigger>
          <DropdownMenu aria-label="User menu">
            <DropdownItem key="info" className="md:hidden" textValue="User info" isReadOnly>
              <div className="py-1">
                <p className="font-medium text-gray-900">{user?.name}</p>
                <p className="text-xs text-gray-500">{user?.email}</p>
              </div>
            </DropdownItem>
            <DropdownItem
              key="settings"
              startContent={<Settings className="w-4 h-4" />}
              onPress={() => router.push('/settings')}
            >
              Settings
            </DropdownItem>
            <DropdownItem
              key="profile"
              startContent={<User className="w-4 h-4" />}
              onPress={() => router.push('/settings')}
            >
              Profile
            </DropdownItem>
            <DropdownItem
              key="logout"
              color="danger"
              className="text-red-600"
              startContent={<LogOut className="w-4 h-4" />}
              onPress={handleLogout}
            >
              Logout
            </DropdownItem>
          </DropdownMenu>
        </Dropdown>
      </div>
    </header>
  );
}
