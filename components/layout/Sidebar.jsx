/**
 * Admin Sidebar Navigation
 * Desktop: fixed left rail. Mobile: left drawer overlay opened from the header menu.
 * Dynamic navigation fetched from backend API based on user permissions
 */

'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
    LayoutDashboard,
    Calendar,
    Users,
    UserCog,
    Briefcase,
    Settings,
    Shield,
    Key,
    ChevronLeft,
    ChevronRight,
    LogOut,
    Wallet,
    FileText,
    Receipt,
    Contact,
    BarChart3,
    ChevronDown,
    Menu,
    X,
    AlertCircle,
    Target,
    MessageSquare,
    FlaskConical,
    TestTubes,
    Building2,
    CreditCard,
    Landmark,
    Ticket,
    Bell,
    Folder,
    Globe,
    Inbox,
    Zap,
    Tag,
    Banknote,
    Coins,
    Activity,
    TrendingUp,
    PieChart,
    ShieldCheck,
    BadgeCheck,
    Layout,
    Image,
    Mail,
    Send,
    Percent,
} from '@/lib/icons';
import { useDispatch, useSelector } from 'react-redux';
import { logout } from '@/redux/slices/authSlice';
import { useGetBrandBootstrapQuery, useGetNavigationQuery, useGetOnboardingQuery } from '@/redux/services/api';
import { filterNavItemsByPermission, filterNavItemsByPlan, withUserPermissions } from '@/utils/navAccess';
import { filterNavItemsByFeature } from '@/lib/features';
import useBrandFeatures from '@/hooks/useBrandFeatures';
import { usePlatformHost } from '@/lib/platformHost';
import { PLATFORM_NAV_ITEMS } from '@/constants/platformNav';
import { addSettingsNavItems, BRAND_NAV_ITEMS, SETUP_NAV_ITEM } from '@/constants/brandNav';
import { getDisplayRole } from '@/utils/permissions';
import { useSidebar } from './AdminLayout';

/**
 * Icon mapping - Maps Lucide-style string keys from the backend to
 * Solar Bold components exported from `@/lib/icons`.
 *
 * HOW TO ADD A NEW MODULE'S ICON:
 * 1. Export the Lucide-named icon from `@/lib/icons` (wrap Solar via createIcon)
 * 2. Import it in the block above
 * 3. Add it to ICON_MAP with the EXACT same string used in
 *    Alembic: add_nav_item(..., icon='YourIconName', ...)
 *
 * If you skip this step, the sidebar silently falls back to LayoutDashboard.
 */
const ICON_MAP = {
    MessageSquare,
    LayoutDashboard,
    Calendar,
    CalendarDays: Calendar,
    Users,
    UserCog,
    Briefcase,
    Settings,
    Shield,
    Key,
    Wallet,
    FileText,
    Receipt,
    Contact,
    BarChart3,
    Menu,
    Target,
    // Marketplace (diagnostics, partners, payments)
    FlaskConical,
    TestTubes,
    Building2,
    CreditCard,
    Landmark,
    Ticket,
    // Extra Lucide-style names the grouped menu may use
    Bell,
    Folder,
    Globe,
    Inbox,
    Zap,
    Tag,
    Banknote,
    Coins,
    Activity,
    TrendingUp,
    PieChart,
    ShieldCheck,
    BadgeCheck,
    Layout,
    Image,
    Mail,
    Send,
    Percent,
    // Aliases for Lucide names that have no Solar export
    BarChart: BarChart3,
    ChartBar: BarChart3,
    Stethoscope: UserCog,
    Doctor: UserCog,
    Package: Briefcase,
    Handshake: Building2,
    Partners: Building2,
    Megaphone: Target,
    Campaign: Target,
    ScrollText: FileText,
    Scroll: FileText,
    ClipboardList: FileText,
    Sparkles: Zap,
    Lock: Shield,
    Home: LayoutDashboard,
    Dashboard: LayoutDashboard,
    User: Users,
    Cog: Settings,
    Bolt: Zap,
    Flask: FlaskConical,
    Percentage: Percent,
    ListChecks: FileText,
    CheckCheck: BadgeCheck,
    Plug: Zap,
};

const ICON_MAP_LOWER = Object.fromEntries(
    Object.entries(ICON_MAP).map(([key, value]) => [key.toLowerCase(), value]),
);

/**
 * Get icon component from string name (exact, then case/separator-insensitive).
 */
const getIcon = (iconName) => {
    if (!iconName || typeof iconName !== 'string') return LayoutDashboard;
    return (
        ICON_MAP[iconName] ||
        ICON_MAP_LOWER[iconName.replace(/[-_\s]/g, '').toLowerCase()] ||
        LayoutDashboard
    );
};

/** True when `href` is `pathname` or an ancestor of it ('/' only matches exactly). */
const matchesPath = (href, pathname) => {
    if (!href || href === '#') return false;
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
};

/** Every href in the nav tree (used to pick the most specific active item). */
const collectHrefs = (items, out = []) => {
    (items || []).forEach((item) => {
        if (item.href) out.push(item.href);
        collectHrefs(item.children, out);
    });
    return out;
};

/**
 * Loading skeleton for navigation items
 */
const NavSkeleton = () => (
    <div className="space-y-2 px-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-10 bg-gray-100 rounded-xl animate-pulse" />
        ))}
    </div>
);

/**
 * Error state for navigation
 */
const NavError = ({ onRetry }) => (
    <div className="px-3 py-4 text-center">
        <AlertCircle className="w-8 h-8 text-red-400 mx-auto mb-2" />
        <p className="text-sm text-gray-600 mb-2">Failed to load navigation</p>
        <button
            onClick={onRetry}
            className="text-sm text-primary-600 hover:text-primary-700 font-medium"
        >
            Try again
        </button>
    </div>
);

export default function Sidebar() {
    const { isMobileOpen, setIsMobileOpen, isCollapsed, setIsCollapsed } = useSidebar();
    const pathname = usePathname();
    const dispatch = useDispatch();
    const { user, permissions, isAuthenticated } = useSelector((state) => state.auth);
    const [expandedSections, setExpandedSections] = useState({});

    // Fetch navigation from API
    const {
        data: navItems = [],
        isLoading,
        isError,
        refetch
    } = useGetNavigationQuery(undefined, {
        skip: !isAuthenticated || !user,
    });

    const onPlatformHost = usePlatformHost() === true;
    // enabled plan modules come from the brand bootstrap; absent until the backend provides them
    const { data: bootstrap } = useGetBrandBootstrapQuery(undefined, { skip: !isAuthenticated || !user });

    // 404 for the default brand and 403 without onboarding access: no Setup item then.
    const { data: onboarding, error: onboardingError } = useGetOnboardingQuery(undefined, { skip: !isAuthenticated || !user });
    const hasSetup = Boolean(onboarding) && !onboardingError;
    const { features } = useBrandFeatures();

    const visibleNavItems = useMemo(() => {
        const authUser = withUserPermissions(user, permissions);
        const extras = hasSetup ? [SETUP_NAV_ITEM, ...BRAND_NAV_ITEMS] : BRAND_NAV_ITEMS;
        const permitted = addSettingsNavItems(
            filterNavItemsByPermission(navItems, authUser),
            // wait for the server menu so these are not shown on their own while it loads
            navItems.length ? filterNavItemsByPermission(extras, authUser) : [],
        );
        const inPlan = filterNavItemsByFeature(filterNavItemsByPlan(permitted, bootstrap?.plan_modules), features);
        return onPlatformHost ? [...inPlan, ...PLATFORM_NAV_ITEMS] : inPlan;
    }, [navItems, user, permissions, bootstrap, onPlatformHost, hasSetup, features]);

    // The most specific matching href wins, so /settings is not active on /settings/payments
    // when both are menu items, and "/" is only active on the dashboard itself.
    const activeHref = useMemo(() => {
        const matches = collectHrefs(visibleNavItems).filter((h) => matchesPath(h, pathname));
        return matches.sort((x, y) => y.length - x.length)[0] || null;
    }, [visibleNavItems, pathname]);
    const isHrefActive = (href) => Boolean(href) && href === activeHref;
    const isItemActive = (item) =>
        isHrefActive(item.href) || Boolean(item.children?.some((c) => isItemActive(c)));

    const handleLogout = () => {
        dispatch(logout({ returnPath: pathname }));
    };

    const handleNavClick = () => {
        setIsMobileOpen(false);
    };

    const toggleSection = (label) => {
        setExpandedSections(prev => ({
            ...prev,
            [label]: !prev[label]
        }));
    };

    // Auto-expand sections that contain the active route
    useEffect(() => {
        if (!visibleNavItems || visibleNavItems.length === 0) return;
        const toOpen = visibleNavItems
            .filter((item) => item.children?.length && item.children.some((c) => isItemActive(c)))
            .map((item) => item.label);
        if (toOpen.length === 0) return;
        setExpandedSections((prev) => {
            if (toOpen.every((label) => prev[label])) return prev;
            const next = { ...prev };
            toOpen.forEach((label) => { next[label] = true; });
            return next;
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pathname, visibleNavItems]);

    // Close mobile drawer when viewport crosses to desktop
    useEffect(() => {
        const media = window.matchMedia('(min-width: 1024px)');
        const handleChange = (event) => {
            if (event.matches) setIsMobileOpen(false);
        };
        media.addEventListener('change', handleChange);
        return () => media.removeEventListener('change', handleChange);
    }, [setIsMobileOpen]);

    // Lock body scroll while the mobile drawer is open
    useEffect(() => {
        if (!isMobileOpen) return undefined;
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previous;
        };
    }, [isMobileOpen]);

    // Close mobile drawer on Escape
    useEffect(() => {
        if (!isMobileOpen) return undefined;
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') setIsMobileOpen(false);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isMobileOpen, setIsMobileOpen]);

    const showLabels = !isCollapsed || isMobileOpen;

    const renderSidebarContent = () => (
        <>
            {/* Logo */}
            <div className="h-16 shrink-0 flex items-center justify-between px-4 border-b border-gray-200">
                <AnimatePresence mode="wait">
                    {showLabels && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex items-center gap-2"
                        >
                            <div className="w-8 h-8 rounded-lg bg-primary-600 flex items-center justify-center">
                                <span className="text-white font-bold text-lg">A</span>
                            </div>
                            <span className="font-bold text-xl text-gray-900">Admin</span>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Close drawer on mobile */}
                <button
                    type="button"
                    onClick={() => setIsMobileOpen(false)}
                    className="lg:hidden flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors min-w-11 min-h-11"
                    aria-label="Close navigation menu"
                >
                    <X className="w-5 h-5 text-gray-500" />
                </button>

                {/* Collapse button for desktop */}
                <button
                    type="button"
                    onClick={() => setIsCollapsed(!isCollapsed)}
                    className="hidden lg:flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors min-w-11 min-h-11"
                    aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                >
                    {isCollapsed ? (
                        <ChevronRight className="w-5 h-5 text-gray-500" />
                    ) : (
                        <ChevronLeft className="w-5 h-5 text-gray-500" />
                    )}
                </button>
            </div>

            {/* Navigation */}
            <nav className="flex-1 min-h-0 py-4 px-3 overflow-y-auto overscroll-contain">
                {isLoading ? (
                    <NavSkeleton />
                ) : isError ? (
                    <NavError onRetry={refetch} />
                ) : (
                    <ul className="space-y-1">
                        {visibleNavItems.map((item) => {
                            const hasChildren = item.children && item.children.length > 0;
                            const isExpanded = Boolean(expandedSections[item.label]);
                            const IconComponent = getIcon(item.icon);
                            const isActive = isItemActive(item);
                            const rowClass = (active) => `
                                flex items-center gap-3 px-2 py-1.5 min-h-11 lg:min-h-0 rounded-lg transition-all
                                ${active
                                    ? 'bg-primary-50 text-primary-700'
                                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                }
                            `;

                            if (hasChildren) {
                                // Collapsed rail: show children as icon-only links under a divider
                                if (!showLabels) {
                                    return (
                                        <li key={item.id || item.label} className="pt-1 mt-1 border-t border-gray-100 first:border-t-0 first:mt-0 first:pt-0">
                                            <ul className="space-y-1">
                                                {item.children.map((child) => {
                                                    const ChildIcon = getIcon(child.icon);
                                                    const active = isItemActive(child);
                                                    return (
                                                        <li key={child.id || child.href || child.label}>
                                                            <Link
                                                                href={child.href || '#'}
                                                                onClick={handleNavClick}
                                                                title={child.label}
                                                                aria-label={child.label}
                                                                className={rowClass(active)}
                                                            >
                                                                <ChildIcon className={`w-4 h-4 shrink-0 ${active ? 'text-primary-600' : ''}`} />
                                                            </Link>
                                                        </li>
                                                    );
                                                })}
                                            </ul>
                                        </li>
                                    );
                                }

                                return (
                                    <li key={item.id || item.label}>
                                        <div className={`${rowClass(isActive)} !p-0`}>
                                            {item.href ? (
                                                <Link
                                                    href={item.href}
                                                    onClick={handleNavClick}
                                                    className="flex flex-1 items-center gap-3 px-2 py-1.5 min-h-11 lg:min-h-0 min-w-0"
                                                >
                                                    <IconComponent className={`w-4 h-4 shrink-0 ${isActive ? 'text-primary-600' : ''}`} />
                                                    <span className="flex-1 font-medium whitespace-nowrap text-left truncate">{item.label}</span>
                                                </Link>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => toggleSection(item.label)}
                                                    aria-expanded={isExpanded}
                                                    className="flex flex-1 items-center gap-3 px-2 py-1.5 min-h-11 lg:min-h-0 min-w-0 text-left"
                                                >
                                                    <IconComponent className={`w-4 h-4 shrink-0 ${isActive ? 'text-primary-600' : ''}`} />
                                                    <span className="flex-1 font-medium whitespace-nowrap truncate">{item.label}</span>
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => toggleSection(item.label)}
                                                aria-expanded={isExpanded}
                                                aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${item.label}`}
                                                className="flex items-center justify-center min-w-11 min-h-11 lg:min-w-8 lg:min-h-8 shrink-0"
                                            >
                                                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                                            </button>
                                        </div>
                                        <AnimatePresence initial={false}>
                                            {isExpanded && (
                                                <motion.ul
                                                    initial={{ height: 0, opacity: 0 }}
                                                    animate={{ height: 'auto', opacity: 1 }}
                                                    exit={{ height: 0, opacity: 0 }}
                                                    className="mt-1 ml-4 pl-4 border-l border-gray-200 space-y-1 overflow-hidden"
                                                >
                                                    {item.children.map((child) => {
                                                        const ChildIcon = getIcon(child.icon);
                                                        const isChildActive = isItemActive(child);
                                                        return (
                                                            <li key={child.id || child.href || child.label}>
                                                                <Link
                                                                    href={child.href || '#'}
                                                                    onClick={handleNavClick}
                                                                    className={`
                                                                        flex items-center gap-3 px-2 py-1.5 min-h-11 lg:min-h-0 rounded-lg transition-all text-xs
                                                                        ${isChildActive
                                                                            ? 'bg-primary-50 text-primary-700 font-medium'
                                                                            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                                                        }
                                                                    `}
                                                                >
                                                                    <ChildIcon className={`w-3.5 h-3.5 shrink-0 ${isChildActive ? 'text-primary-600' : ''}`} />
                                                                    <span>{child.label}</span>
                                                                </Link>
                                                            </li>
                                                        );
                                                    })}
                                                </motion.ul>
                                            )}
                                        </AnimatePresence>
                                    </li>
                                );
                            }

                            // Regular nav item (no children)
                            return (
                                <li key={item.id || item.href || item.label}>
                                    <Link
                                        href={item.href || '#'}
                                        onClick={handleNavClick}
                                        title={showLabels ? undefined : item.label}
                                        aria-label={item.label}
                                        className={rowClass(isActive)}
                                    >
                                        <IconComponent className={`w-4 h-4 shrink-0 ${isActive ? 'text-primary-600' : ''}`} />
                                        <AnimatePresence mode="wait">
                                            {showLabels && (
                                                <motion.span
                                                    initial={{ opacity: 0, width: 0 }}
                                                    animate={{ opacity: 1, width: 'auto' }}
                                                    exit={{ opacity: 0, width: 0 }}
                                                    className="font-medium whitespace-nowrap text-sm"
                                                >
                                                    {item.label}
                                                </motion.span>
                                            )}
                                        </AnimatePresence>
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </nav>

            {/* User & Logout */}
            <div className="p-3 border-t border-gray-200 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <AnimatePresence mode="wait">
                    {showLabels && user && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="px-3 py-2 mb-2"
                        >
                            <p className="font-medium text-gray-900 truncate">{user.name}</p>
                            <p className="text-xs text-gray-500 truncate">{user.email}</p>
                            <p className="text-xs text-primary-600 capitalize mt-1">
                                {getDisplayRole(user)}
                            </p>
                        </motion.div>
                    )}
                </AnimatePresence>

                <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-2 py-1.5 min-h-11 lg:min-h-0 rounded-lg text-gray-600 hover:bg-red-50 hover:text-red-600 transition-colors text-sm"
                >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <AnimatePresence mode="wait">
                        {showLabels && (
                            <motion.span
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="font-medium"
                            >
                                Logout
                            </motion.span>
                        )}
                    </AnimatePresence>
                </button>
            </div>
        </>
    );

    return (
        <>
            {/* Desktop fixed sidebar */}
            <motion.aside
                initial={false}
                animate={{ width: isCollapsed ? 80 : 280 }}
                className="hidden lg:flex fixed left-0 top-0 h-dvh z-40 flex-col bg-white border-r border-gray-200"
            >
                {renderSidebarContent()}
            </motion.aside>

            {/* Mobile left drawer */}
            <AnimatePresence>
                {isMobileOpen && (
                    <>
                        <motion.button
                            type="button"
                            aria-label="Close navigation overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="lg:hidden fixed inset-0 z-40 bg-black/40"
                            onClick={() => setIsMobileOpen(false)}
                        />
                        <motion.aside
                            role="dialog"
                            aria-modal="true"
                            aria-label="Navigation menu"
                            initial={{ x: -280 }}
                            animate={{ x: 0 }}
                            exit={{ x: -280 }}
                            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                            className="lg:hidden fixed left-0 top-0 h-dvh w-[min(280px,85vw)] z-50 flex flex-col shadow-xl bg-white border-r border-gray-200"
                        >
                            {renderSidebarContent()}
                        </motion.aside>
                    </>
                )}
            </AnimatePresence>
        </>
    );
}
