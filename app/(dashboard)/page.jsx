/**
 * Dashboard — one home for operations and finance.
 *
 * Every section is gated by the same rules as the sidebar and route guard
 * (canAccessNavHref → nav_permission_presets): a section shows only when its
 * user can open the page it summarises, and its queries are skipped otherwise.
 *   Appointments stats/list   → /appointments
 *   Users / Doctors counts    → /users, /doctors
 *   Finance overview          → /reports   (reports.view.any)
 *   Recent invoices           → /invoices  (invoice.view.any)
 *   Recent expenses           → /expenses  (expense.view.any)
 * Quick actions: page links gated the same way; "New …" actions need the
 * matching create permission.
 */
'use client';

export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { useSelector } from 'react-redux';
import {
    BarChart3,
    Briefcase,
    Calendar,
    Clock,
    Contact,
    FileText,
    Plus,
    Receipt,
    Shield,
    Target,
    UserCog,
    Users,
} from '@/lib/icons';
import { ListPageLayout, SectionCard, StatsCard, StatusBadge } from '@/components/ui';
import FinanceOverview from '@/features/dashboard/FinanceOverview';
import RecentListCard from '@/features/dashboard/RecentListCard';
import {
    useGetAppointmentsQuery,
    useGetDoctorsQuery,
    useGetExpensesQuery,
    useGetInvoicesQuery,
    useGetUsersQuery,
} from '@/redux/services/api';
import { canAccessNavHref, withUserPermissions } from '@/utils/navAccess';
import { formatCurrency, formatDate } from '@/utils/dateFormatters';
import { getAppointmentListScope, hasPermission, PERMISSIONS } from '@/utils/permissions';
import { cn } from '@/utils/cn';

const CREATE_ACTIONS = [
    { href: '/appointments/new', label: 'New appointment', icon: Calendar, permission: PERMISSIONS.APPOINTMENT_CREATE },
    { href: '/invoices/new', label: 'New invoice', icon: FileText, permission: PERMISSIONS.INVOICE_CREATE },
    { href: '/expenses/new', label: 'New expense', icon: Receipt, permission: PERMISSIONS.EXPENSE_CREATE },
    { href: '/customers/new', label: 'New customer', icon: Contact, permission: PERMISSIONS.CUSTOMER_CREATE },
    { href: '/users/new', label: 'New user', icon: Users, permission: PERMISSIONS.USER_CREATE },
    { href: '/doctors/new', label: 'New doctor', icon: UserCog, permission: PERMISSIONS.DOCTOR_CREATE },
    { href: '/services/new', label: 'New service', icon: Briefcase, permission: PERMISSIONS.SERVICE_CREATE },
];

const PAGE_LINKS = [
    { href: '/appointments', label: 'Appointments', icon: Calendar },
    { href: '/appointments?status=pending', label: 'Pending appointments', icon: Clock, showPending: true, gateHref: '/appointments' },
    { href: '/verification?status_filter=pending', label: 'Pending verifications', icon: Shield, gateHref: '/verification' },
    { href: '/invoices', label: 'Invoices', icon: FileText },
    { href: '/expenses', label: 'Expenses', icon: Receipt },
    { href: '/customers', label: 'Customers', icon: Contact },
    { href: '/reports', label: 'Reports', icon: BarChart3 },
    { href: '/users', label: 'Users', icon: Users },
    { href: '/doctors', label: 'Doctors', icon: UserCog },
    { href: '/services', label: 'Services', icon: Briefcase },
    { href: '/verification', label: 'Verification', icon: Shield },
    { href: '/leads', label: 'Leads', icon: Target },
];

const APPOINTMENT_STATUS_TONE = {
    confirmed: 'text-success-600',
    pending: 'text-warning-600',
};

function StatLink({ href, children }) {
    return (
        <Link href={href} className="block rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500">
            {children}
        </Link>
    );
}

function QuickLink({ href, icon: Icon, label, count, accent = false }) {
    return (
        <Link
            href={href}
            className={cn(
                'group flex min-h-12 items-center justify-between gap-3 rounded-xl border p-3 transition-colors',
                accent
                    ? 'border-primary-100 bg-primary-50/60 hover:bg-primary-50'
                    : 'border-gray-100 hover:border-primary-200 hover:bg-primary-50',
            )}
        >
            <span className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 group-hover:bg-primary-100">
                    {accent ? <Plus className="h-4 w-4 text-primary-600" /> : <Icon className="h-4 w-4 text-gray-600 group-hover:text-primary-600" />}
                </span>
                <span className="truncate text-sm font-medium text-gray-900">{label}</span>
            </span>
            {count > 0 ? (
                <span className="shrink-0 rounded-full bg-warning-100 px-2 py-0.5 text-xs font-medium text-warning-700">{count}</span>
            ) : null}
        </Link>
    );
}

export default function DashboardPage() {
    const { user, permissions } = useSelector((state) => state.auth);
    const authUser = withUserPermissions(user, permissions);
    const can = (href) => canAccessNavHref(href, authUser);

    const canViewAppointments = can('/appointments');
    const canViewUsers = can('/users');
    const canViewDoctors = can('/doctors');
    const canViewReports = can('/reports');
    const canViewInvoices = can('/invoices');
    const canViewExpenses = can('/expenses');

    const appointmentScope = getAppointmentListScope(authUser);
    const scopeParam = appointmentScope ? { scope: appointmentScope } : {};

    const appointments = useGetAppointmentsQuery({ page_size: 5, ...scopeParam }, { skip: !canViewAppointments });
    const pending = useGetAppointmentsQuery({ page_size: 1, status: 'pending', ...scopeParam }, { skip: !canViewAppointments });
    const users = useGetUsersQuery({ limit: 1, skip: 0 }, { skip: !canViewUsers });
    const doctors = useGetDoctorsQuery(undefined, { skip: !canViewDoctors });
    const invoices = useGetInvoicesQuery({ page: 1, page_size: 5 }, { skip: !canViewInvoices });
    const expenses = useGetExpensesQuery({ page: 1, page_size: 5 }, { skip: !canViewExpenses });

    const pendingCount = pending.data?.total || 0;
    const doctorCount = Array.isArray(doctors.data) ? doctors.data.length : doctors.data?.doctors?.length || 0;

    const createActions = CREATE_ACTIONS.filter((a) => hasPermission(authUser, a.permission) && can(a.href));
    const pageLinks = PAGE_LINKS.filter((l) => can(l.gateHref || l.href));
    const hasQuickActions = createActions.length + pageLinks.length > 0;
    const hasStats = canViewAppointments || canViewUsers || canViewDoctors;
    const hasAnything = hasStats || canViewReports || canViewInvoices || canViewExpenses || hasQuickActions;

    return (
        <ListPageLayout
            title="Dashboard"
            description="Here's an overview of what you have access to."
            showDescription
            breadcrumbs={[{ label: 'Dashboard' }]}
        >
            <div className="space-y-4 md:space-y-6">
                {hasStats ? (
                    <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
                        {canViewAppointments ? (
                            <>
                                <StatLink href="/appointments">
                                    <StatsCard title="Appointments" value={appointments.data?.total || 0} icon={Calendar} iconBg="bg-blue-100" iconColor="text-blue-600" />
                                </StatLink>
                                <StatLink href="/appointments?status=pending">
                                    <StatsCard title="Pending" value={pendingCount} icon={Clock} iconBg="bg-amber-100" iconColor="text-amber-600" />
                                </StatLink>
                            </>
                        ) : null}
                        {canViewUsers ? (
                            <StatLink href="/users">
                                <StatsCard title="Users" value={users.data?.total || 0} icon={Users} iconBg="bg-green-100" iconColor="text-green-600" />
                            </StatLink>
                        ) : null}
                        {canViewDoctors ? (
                            <StatLink href="/doctors">
                                <StatsCard title="Doctors" value={doctorCount} icon={UserCog} iconBg="bg-purple-100" iconColor="text-purple-600" />
                            </StatLink>
                        ) : null}
                    </div>
                ) : null}

                {canViewReports ? <FinanceOverview canOpenInvoices={canViewInvoices} canOpenExpenses={canViewExpenses} /> : null}

                {canViewAppointments || hasQuickActions ? (
                    <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-3">
                        {canViewAppointments ? (
                            <RecentListCard
                                className="lg:col-span-2"
                                title="Recent appointments"
                                viewAllHref="/appointments"
                                items={appointments.data?.appointments || []}
                                isLoading={appointments.isLoading}
                                isError={appointments.isError}
                                emptyIcon={Calendar}
                                emptyLabel="No appointments yet"
                                getHref={(apt) => `/appointments/${apt.id}`}
                                renderItem={(apt) => (
                                    <>
                                        <span className="min-w-0">
                                            <span className="block truncate text-sm font-medium text-gray-900">
                                                {apt.service_name || apt.service?.name || 'Service'}
                                            </span>
                                            <span className="block truncate text-xs text-gray-500">
                                                {apt.patient_info?.full_name || apt.user?.name || 'Patient'}
                                            </span>
                                        </span>
                                        <span className="shrink-0 text-right">
                                            <span className="block text-xs font-medium text-gray-900">
                                                {formatDate(apt.appointment_date || apt.preferred_date)}
                                            </span>
                                            <span className={cn('block text-xs capitalize', APPOINTMENT_STATUS_TONE[apt.status] || 'text-gray-500')}>
                                                {apt.status}
                                            </span>
                                        </span>
                                    </>
                                )}
                            />
                        ) : null}

                        {hasQuickActions ? (
                            <SectionCard title="Quick actions" className={canViewAppointments ? undefined : 'lg:col-span-3'}>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                                    {createActions.map((a) => <QuickLink key={a.href} href={a.href} icon={a.icon} label={a.label} accent />)}
                                    {pageLinks.map((l) => (
                                        <QuickLink key={l.href} href={l.href} icon={l.icon} label={l.label} count={l.showPending ? pendingCount : 0} />
                                    ))}
                                </div>
                            </SectionCard>
                        ) : null}
                    </div>
                ) : null}

                {canViewInvoices || canViewExpenses ? (
                    <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-2">
                        {canViewInvoices ? (
                            <RecentListCard
                                className={canViewExpenses ? undefined : 'lg:col-span-2'}
                                title="Recent invoices"
                                viewAllHref="/invoices"
                                items={invoices.data?.invoices || []}
                                isLoading={invoices.isLoading}
                                isError={invoices.isError}
                                emptyIcon={FileText}
                                emptyLabel="No invoices yet"
                                getHref={(invoice) => `/invoices/${invoice.id}`}
                                renderItem={(invoice) => (
                                    <>
                                        <span className="min-w-0">
                                            <span className="block truncate text-sm font-medium text-gray-900">{invoice.invoice_number}</span>
                                            <span className="block truncate text-xs text-gray-500">{invoice.customer_name}</span>
                                        </span>
                                        <span className="flex shrink-0 flex-col items-end gap-1">
                                            <span className="text-sm font-medium text-gray-900">{formatCurrency(invoice.grand_total)}</span>
                                            <StatusBadge status={invoice.status} showIcon={false} />
                                        </span>
                                    </>
                                )}
                            />
                        ) : null}
                        {canViewExpenses ? (
                            <RecentListCard
                                className={canViewInvoices ? undefined : 'lg:col-span-2'}
                                title="Recent expenses"
                                viewAllHref="/expenses"
                                items={expenses.data?.expenses || []}
                                isLoading={expenses.isLoading}
                                isError={expenses.isError}
                                emptyIcon={Receipt}
                                emptyLabel="No expenses yet"
                                getHref={(expense) => `/expenses/${expense.id}`}
                                renderItem={(expense) => (
                                    <>
                                        <span className="min-w-0">
                                            <span className="block truncate text-sm font-medium text-gray-900">{expense.vendor || expense.description}</span>
                                            <span className="block truncate text-xs text-gray-500">{expense.category_name || expense.description}</span>
                                        </span>
                                        <span className="shrink-0 text-right">
                                            <span className="block text-sm font-medium text-danger-600">-{formatCurrency(expense.total_amount ?? expense.amount)}</span>
                                            <span className="block text-xs text-gray-500">{formatDate(expense.expense_date)}</span>
                                        </span>
                                    </>
                                )}
                            />
                        ) : null}
                    </div>
                ) : null}

                {!hasAnything ? (
                    <SectionCard title="Nothing to show yet">
                        <p className="text-sm text-gray-500">
                            Your role does not include any dashboard sections. Ask an administrator for access.
                        </p>
                    </SectionCard>
                ) : null}
            </div>
        </ListPageLayout>
    );
}
