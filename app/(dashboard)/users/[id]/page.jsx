/**
 * User detail — profile summary and the Access tab (roles, page access,
 * permission overrides). Open with ?tab=access to land on Access.
 */
'use client';

import { bookingHref } from '@/features/appointments/bookingLink';
import { Suspense, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { Avatar, Button, Spinner, Tab, Tabs } from '@/lib/heroui';
import { Edit, Shield, User as UserIcon, Calendar } from '@/lib/icons';
import {
    Alert,
    DetailRow,
    EntityLink,
    FormPageLayout,
    SectionCard,
    StatusBadge,
} from '@/components/ui';
import AccessDenied from '@/components/AccessDenied';
import UserAccessPanel from '@/features/users/UserAccessPanel';
import CustomerPackages from '@/features/packages/components/CustomerPackages';
import { useGetUserQuery } from '@/redux/services/api';
import { formatDate } from '@/utils/dateFormatters';
import { canReadAppointments, hasAnyPermission, hasPermission, PERMISSIONS } from '@/utils/permissions';

function ProfileTab({ user, canViewAppointments, canViewInvoices, canCreateAppointment, canCreateInvoice, canViewOrders }) {
    const showRelated = canViewAppointments || canViewInvoices || canCreateAppointment || canCreateInvoice || canViewOrders;
    return (
        <div className="space-y-4">
            <SectionCard title="Profile">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <DetailRow label="Email" value={user.email} />
                    <DetailRow label="Phone" value={user.phone} />
                    <DetailRow label="Status" value={<StatusBadge status={user.is_active !== false ? 'active' : 'inactive'} />} />
                    <DetailRow label="Type" value={<StatusBadge status={user.user_type || 'PATIENT'} showIcon={false} />} />
                    <DetailRow label="Joined" value={formatDate(user.created_at)} />
                    <DetailRow
                        label="Roles"
                        value={(user.roles || []).length
                            ? <div className="flex flex-wrap gap-1">{user.roles.map((r) => <StatusBadge key={r.id} status={r.name} showIcon={false} />)}</div>
                            : 'No roles'}
                    />
                </div>
            </SectionCard>
            {user.user_type === 'DOCTOR' ? null : <CustomerPackages customerId={user.id} customerName={user.name} />}
            {showRelated ? (
                <SectionCard title="Related records">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {canViewAppointments ? (
                            <div className="rounded-lg bg-gray-50 p-3">
                                <p className="mb-1 text-xs text-gray-500">Appointments</p>
                                <EntityLink href={`/appointments?patient_id=${user.id}`} className="text-sm">
                                    View appointments
                                </EntityLink>
                            </div>
                        ) : null}
                        {canViewInvoices ? (
                            <div className="rounded-lg bg-gray-50 p-3">
                                <p className="mb-1 text-xs text-gray-500">Invoices</p>
                                <EntityLink href={user.email ? `/invoices?search=${encodeURIComponent(user.email)}` : '/invoices'} className="text-sm">
                                    View invoices
                                </EntityLink>
                            </div>
                        ) : null}
                        {canViewOrders ? (
                            <div className="rounded-lg bg-gray-50 p-3">
                                <p className="mb-1 text-xs text-gray-500">Lab orders</p>
                                <EntityLink href={`/lab-orders?user_id=${user.id}`} className="text-sm">View lab orders</EntityLink>
                            </div>
                        ) : null}
                        {canCreateInvoice ? (
                            <div className="rounded-lg bg-gray-50 p-3">
                                <p className="mb-1 text-xs text-gray-500">Billing</p>
                                <EntityLink href={`/invoices/new?customer_id=${user.id}`} className="text-sm">New invoice</EntityLink>
                            </div>
                        ) : null}
                        {canCreateAppointment ? (
                            <div className="rounded-lg bg-gray-50 p-3">
                                <p className="mb-1 text-xs text-gray-500">Book a visit</p>
                                <EntityLink href={bookingHref(user.id)} className="text-sm">Book appointment</EntityLink>
                            </div>
                        ) : null}
                    </div>
                </SectionCard>
            ) : null}
        </div>
    );
}

function UserDetail() {
    const { id } = useParams();
    const router = useRouter();
    const searchParams = useSearchParams();
    const authUser = useSelector((s) => s.auth.user);
    const canView = hasPermission(authUser, PERMISSIONS.USER_READ_ANY);
    const canEdit = hasPermission(authUser, PERMISSIONS.USER_UPDATE_ANY);
    const canViewAppointments = canReadAppointments(authUser);
    const canViewInvoices = hasPermission(authUser, PERMISSIONS.INVOICE_VIEW_ANY);
    const canCreateInvoice = hasPermission(authUser, PERMISSIONS.INVOICE_CREATE);
    const canViewOrders = hasPermission(authUser, PERMISSIONS.ORDER_READ_ANY);
    const canCreateAppointment = hasPermission(authUser, PERMISSIONS.APPOINTMENT_CREATE);
    const canSeeAccess = hasAnyPermission(authUser, [
        PERMISSIONS.USER_MANAGE_ROLES,
        PERMISSIONS.PERMISSION_READ,
        PERMISSIONS.PERMISSION_ASSIGN,
    ]);
    const [tab, setTab] = useState(searchParams.get('tab') === 'access' && canSeeAccess ? 'access' : 'profile');

    const { data: user, isLoading, isError } = useGetUserQuery(id, { skip: !canView });

    if (!canView) {
        return <AccessDenied title="Access denied" message="You need user read permission to open this page." />;
    }

    if (isLoading) return <div className="flex justify-center py-24"><Spinner size="lg" /></div>;
    if (isError || !user) {
        return (
            <FormPageLayout title="User" breadcrumbs={[{ label: 'Users', href: '/users' }, { label: 'Not found' }]}>
                <Alert variant="warning" title="User not found" message="They may have been deleted." />
            </FormPageLayout>
        );
    }

    const changeTab = (key) => {
        setTab(key);
        router.replace(key === 'access' ? `/users/${id}?tab=access` : `/users/${id}`, { scroll: false });
    };

    return (
        <FormPageLayout
            title={user.name || user.email}
            breadcrumbs={[{ label: 'Users', href: '/users' }, { label: user.name || user.email }]}
            cancelHref="/users"
            actions={(
                <>
                    {canCreateAppointment && user.user_type !== 'DOCTOR' ? (
                        <Button size="sm" color="primary" className="min-h-11" startContent={<Calendar className="h-4 w-4" />} onPress={() => router.push(bookingHref(user.id))}>
                            Book appointment
                        </Button>
                    ) : null}
                    {canEdit ? (
                        <Button size="sm" variant="flat" className="min-h-11" startContent={<Edit className="h-4 w-4" />} onPress={() => router.push(`/users/${id}/edit`)}>
                            Edit profile
                        </Button>
                    ) : null}
                </>
            )}
        >
            <div className="mb-4 flex items-center gap-3 sm:gap-4">
                <Avatar src={user.picture || undefined} name={user.name || user.email} className="h-14 w-14 shrink-0" />
                <div className="min-w-0">
                    <p className="truncate text-lg font-semibold text-gray-900">{user.name || 'Unnamed user'}</p>
                    <p className="truncate text-sm text-gray-500">{user.email}</p>
                </div>
            </div>

            <Tabs
                aria-label="User sections"
                selectedKey={tab}
                onSelectionChange={changeTab}
                variant="underlined"
                classNames={{ tabList: 'w-full overflow-x-auto', tab: 'min-h-11', panel: 'pt-4' }}
            >
                <Tab key="profile" title={<span className="flex items-center gap-2"><UserIcon className="h-4 w-4" />Profile</span>}>
                    <ProfileTab user={user} canViewAppointments={canViewAppointments} canViewInvoices={canViewInvoices} canCreateAppointment={canCreateAppointment} canCreateInvoice={canCreateInvoice} canViewOrders={canViewOrders} />
                </Tab>
                {canSeeAccess ? (
                    <Tab key="access" title={<span className="flex items-center gap-2"><Shield className="h-4 w-4" />Access</span>}>
                        <UserAccessPanel userId={id} />
                    </Tab>
                ) : null}
            </Tabs>
        </FormPageLayout>
    );
}

export default function UserDetailPage() {
    return (
        <Suspense fallback={<div className="flex justify-center py-24"><Spinner size="lg" /></div>}>
            <UserDetail />
        </Suspense>
    );
}
