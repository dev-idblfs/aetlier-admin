/**
 * Invoices List Page
 * Mobile-first responsive with filtering and quick actions
 */

'use client';

// Force dynamic rendering - no SSR/static optimization needed for admin
export const dynamic = 'force-dynamic';

import { Suspense, useState } from 'react';
import config from '@/config';
import { downloadInvoicePdfDirect } from '@/utils/invoiceDownload';
import { useDebounce } from '@/hooks/useDebounce';
import {
    Search,
    Eye,
    Edit,
    Trash2,
    Send,
    Download,
    Plus,
} from '@/lib/icons';
import {
    Button,
    Select,
    SelectItem,
    useDisclosure,
    Pagination,
} from '@/lib/heroui';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { ListPageLayout, SearchInput, ResponsiveTable, MobileCard, ConfirmModal, FormModal, LinkButton, BulkActionBar, EntityLink, StatusBadge } from '@/components/ui';
import {
    useGetInvoicesQuery,
    useCancelInvoiceMutation,
    useBulkCancelInvoicesMutation,
    useSendInvoiceMutation,
    useLazyGetInvoicePdfUrlQuery,
} from '@/redux/services/api';
import { formatDate, formatCurrency } from '@/utils/dateFormatters';
import { useSelector } from 'react-redux';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import useBulkSelection from '@/hooks/useBulkSelection';
import useBulkDeleteAction from '@/hooks/useBulkDeleteAction';

const statusOptions = [
    { value: 'all', label: 'All Status' },
    { value: 'DRAFT', label: 'Draft' },
    { value: 'SENT', label: 'Sent' },
    { value: 'PAID', label: 'Paid' },
    { value: 'PARTIALLY_PAID', label: 'Partially Paid' },
    { value: 'OVERDUE', label: 'Overdue' },
    { value: 'CANCELLED', label: 'Cancelled' },
];

export default function InvoicesPage() {
    return (
        <Suspense fallback={null}>
            <InvoicesList />
        </Suspense>
    );
}

function InvoicesList() {
    const router = useRouter();
    // Deep links: ?search=, ?status=, ?customer_id= (dashboard, user and customer pages).
    const searchParams = useSearchParams();
    const customerId = searchParams.get('customer_id') || undefined;
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState(() => searchParams.get('search') || '');
    const debouncedSearch = useDebounce(search, 350);
    const [statusFilter, setStatusFilter] = useState(() => {
        const fromUrl = (searchParams.get('status') || '').toUpperCase();
        return statusOptions.some((o) => o.value === fromUrl) ? fromUrl : '';
    });
    const [selectedInvoice, setSelectedInvoice] = useState(null);

    const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onOpenChange: onDeleteOpenChange, onClose: onDeleteClose } = useDisclosure();
    const { isOpen: isSendOpen, onOpen: onSendOpen, onOpenChange: onSendOpenChange, onClose: onSendClose } = useDisclosure();

    const authUser = useSelector((s) => s.auth.user);
    const canView = hasPermission(authUser, PERMISSIONS.INVOICE_VIEW_ANY);
    const canDelete = hasPermission(authUser, PERMISSIONS.INVOICE_DELETE);
    const canCreate = hasPermission(authUser, PERMISSIONS.INVOICE_CREATE);
    const canUpdate = hasPermission(authUser, PERMISSIONS.INVOICE_UPDATE);
    const canSend = hasPermission(authUser, PERMISSIONS.INVOICE_SEND);
    const canViewCustomerEdit = hasPermission(authUser, PERMISSIONS.CUSTOMER_UPDATE);

    const { data, isLoading, refetch } = useGetInvoicesQuery({
        page,
        page_size: 20,
        status: statusFilter || undefined,
        search: debouncedSearch || undefined,
        customer_id: customerId,
    }, { skip: !canView });

    const [cancelInvoice, { isLoading: isCancelling }] = useCancelInvoiceMutation();
    const [sendInvoice, { isLoading: isSending }] = useSendInvoiceMutation();
    const [getInvoicePdf] = useLazyGetInvoicePdfUrlQuery();

    const invoices = data?.invoices || [];
    const totalPages = data?.total_pages || 1;
    const pageSize = 20;
    const {
        selectedIds,
        onSelectionChange,
        clearSelection,
        selectedCount,
        pageItems: pageInvoices,
    } = useBulkSelection(invoices, 1, invoices.length || pageSize);
    const {
        isBulkOpen,
        onBulkOpen,
        onBulkOpenChange,
        handleBulkConfirm,
        isBulkLoading,
    } = useBulkDeleteAction(useBulkCancelInvoicesMutation, 'invoices');

    const handleDeleteClick = (invoice) => {
        setSelectedInvoice(invoice);
        onDeleteOpen();
    };

    const handleDeleteConfirm = async () => {
        if (!selectedInvoice) return;
        try {
            await cancelInvoice(selectedInvoice.id).unwrap();
            toast.success('Invoice cancelled successfully');
            onDeleteClose();
        } catch (error) {
            toast.error(error.data?.detail || 'Failed to cancel invoice');
        }
    };

    const handleSendClick = (invoice) => {
        setSelectedInvoice(invoice);
        onSendOpen();
    };

    const handleSendConfirm = async () => {
        if (!selectedInvoice) return;
        try {
            await sendInvoice({
                id: selectedInvoice.id,
                send_via: 'email',
                recipient_email: selectedInvoice.customer_email
            }).unwrap();
            toast.success('Invoice sent successfully');
            onSendClose();
        } catch (error) {
            toast.error(error.data?.detail || 'Failed to send invoice');
        }
    };

    const handleDownloadPdf = async (invoice) => {
        if (!invoice?.id) return;
        console.log('[Invoice List] Downloading PDF for invoice:', invoice.id);
        try {
            await downloadInvoicePdfDirect(invoice.id, invoice.invoice_number);
            toast.success('Invoice PDF downloaded successfully');
        } catch (error) {
            console.error('[Invoice List] PDF download error:', error);
            toast.error(error?.message || error?.data?.detail || 'Failed to download PDF');
        }
    };

    const columns = [
        {
            key: 'invoice',
            label: 'Invoice',
            render: (row) => (
                <div>
                    <EntityLink href={`/invoices/${row.id}`}>{row.invoice_number}</EntityLink>
                    <p className="text-sm text-gray-500">{formatDate(row.invoice_date)}</p>
                </div>
            ),
        },
        {
            key: 'customer',
            label: 'Customer',
            render: (row) => (
                <div>
                    {row.customer_id && canViewCustomerEdit ? (
                        <EntityLink
                            href={`/customers/${row.customer_id}/edit`}
                            label={row.customer_name || 'N/A'}
                        />
                    ) : (
                        <p className="font-medium text-gray-900">{row.customer_name || 'N/A'}</p>
                    )}
                    <p className="text-sm text-gray-500 break-all">{row.customer_email}</p>
                </div>
            ),
        },
        {
            key: 'amount',
            label: 'Amount',
            render: (row) => (
                <div className="text-right">
                    <p className="font-medium text-gray-900">{formatCurrency(row.grand_total)}</p>
                    {row.amount_paid > 0 && row.amount_paid < row.grand_total && (
                        <p className="text-sm text-green-600">Paid: {formatCurrency(row.amount_paid)}</p>
                    )}
                </div>
            ),
        },
        {
            key: 'status',
            label: 'Status',
            render: (row) => <StatusBadge status={row.status} type="invoice" />,
        },
        {
            key: 'dueDate',
            label: 'Due Date',
            render: (row) => (
                <span className={`text-sm ${isOverdue(row) ? 'text-red-600 font-medium' : 'text-gray-600'}`}>
                    {row.due_date ? formatDate(row.due_date) : 'N/A'}
                </span>
            ),
        },
    ];

    return (
        <ListPageLayout
            title="Invoices"
            breadcrumbs={[
                { label: 'Invoices' },
            ]}
            actions={
                canCreate ? (
                    <LinkButton
                        href="/invoices/new"
                        color="primary"
                        size="sm"
                        startContent={<Plus className="w-4 h-4" />}
                        className="min-h-11 w-full sm:w-auto"
                    >
                        New Invoice
                    </LinkButton>
                ) : null
            }
            toolbar={(
                <>
                    <SearchInput
                        value={search}
                        onChange={setSearch}
                        placeholder="Search invoices..."
                        className="flex-1"
                    />
                    <div className="flex items-center gap-2">
                        <Select
                            placeholder="Status"
                            selectedKeys={statusFilter ? [statusFilter] : ['all']}
                            onSelectionChange={(keys) => {
                                const value = Array.from(keys)[0] || 'all';
                                setStatusFilter(value === 'all' ? '' : value);
                            }}
                            className="w-full sm:w-40"
                            size="sm"
                            classNames={{ trigger: 'bg-white min-h-11 sm:min-h-8' }}
                        >
                            {statusOptions.map((option) => (
                                <SelectItem key={option.value} value={option.value} textValue={option.label}>
                                    {option.label}
                                </SelectItem>
                            ))}
                        </Select>
                        {(search || statusFilter || customerId) && (
                            <Button
                                variant="flat"
                                size="sm"
                                className="min-h-11 shrink-0 sm:min-h-8"
                                onPress={() => {
                                    setSearch('');
                                    setStatusFilter('');
                                    if (customerId) router.replace('/invoices');
                                }}
                            >
                                Clear
                            </Button>
                        )}
                    </div>
                </>
            )}
        >
            {/* Results count */}
            <div className="text-sm text-gray-500">
                {data?.total || 0} invoice{data?.total !== 1 ? 's' : ''}
                {customerId ? ' for this customer' : ''}
            </div>

            <BulkActionBar
                count={selectedCount}
                onDelete={onBulkOpen}
                onClear={clearSelection}
                canDelete={canDelete}
                deleteLabel="Cancel"
            />

            {/* Table */}
            <ResponsiveTable
                columns={columns}
                data={pageInvoices}
                isLoading={isLoading}
                selectable={canDelete}
                selectedIds={selectedIds}
                onSelectionChange={onSelectionChange}
                onRowClick={(row) => router.push(`/invoices/${row.id}`)}
                emptyState={{
                    icon: 'file',
                    title: 'No invoices found',
                    description: search || statusFilter ? 'Try adjusting your filters' : 'Create your first invoice',
                    ...(search || statusFilter || customerId
                        ? {
                            action: true,
                            actionLabel: 'Clear filters',
                            onAction: () => {
                                setSearch('');
                                setStatusFilter('');
                                if (customerId) router.replace('/invoices');
                            },
                        }
                        : canCreate
                            ? { action: true, actionLabel: 'New Invoice', onAction: () => router.push('/invoices/new') }
                            : {}),
                }}
                actions={[
                    { label: 'View Details', icon: <Eye className="w-4 h-4" />, onClick: (row) => router.push(`/invoices/${row.id}`) },
                    {
                        label: 'Preview HTML', icon: <Eye className="w-4 h-4" />, onClick: (row) => {
                            const rawApiUrl = config?.apiUrl || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';
                            const base = rawApiUrl.replace(/\/+$/, '').replace(/\/api$/, '');
                            window.open(`${base}/api/invoices/${row.id}/preview`, '_blank');
                        }
                    },
                    canUpdate && { label: 'Edit', icon: <Edit className="w-4 h-4" />, onClick: (row) => router.push(`/invoices/${row.id}/edit`) },
                    { label: 'Download PDF', icon: <Download className="w-4 h-4" />, onClick: handleDownloadPdf },
                    canSend && { label: 'Send', icon: <Send className="w-4 h-4" />, onClick: handleSendClick },
                    canDelete && { label: 'Cancel', icon: <Trash2 className="w-4 h-4" />, onClick: handleDeleteClick, danger: true },
                ].filter(Boolean)}
                renderMobileCard={(invoice, { actions }) => (
                    <InvoiceMobileCard invoice={invoice} actions={actions} onClick={() => router.push(`/invoices/${invoice.id}`)} />
                )}
            />

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="flex justify-center mt-4">
                    <Pagination
                        total={totalPages}
                        page={page}
                        onChange={setPage}
                        showControls
                        size="sm"
                    />
                </div>
            )}

            {/* Cancel Confirmation Modal */}
            <ConfirmModal
                isOpen={isDeleteOpen}
                onOpenChange={onDeleteOpenChange}
                onConfirm={handleDeleteConfirm}
                title="Cancel Invoice"
                message={`Are you sure you want to cancel invoice "${selectedInvoice?.invoice_number}"? This action cannot be undone.`}
                confirmLabel="Cancel Invoice"
                type="danger"
                isLoading={isCancelling}
            />

            <ConfirmModal
                isOpen={isBulkOpen}
                onClose={() => onBulkOpenChange(false)}
                onConfirm={() => handleBulkConfirm(selectedIds, clearSelection)}
                title={`Cancel ${selectedCount} invoices?`}
                message="Selected invoices will be cancelled and kept as soft-deleted records."
                confirmLabel="Cancel Invoices"
                type="danger"
                isLoading={isBulkLoading}
            />

            {/* Send Confirmation Modal */}
            <FormModal
                isOpen={isSendOpen}
                onOpenChange={onSendOpenChange}
                onSubmit={handleSendConfirm}
                title="Send Invoice"
                submitLabel="Send Email"
                isLoading={isSending}
                isDisabled={!selectedInvoice?.customer_email}
                size="md"
            >
                <div>
                    <p>Send invoice <strong>{selectedInvoice?.invoice_number}</strong> to:</p>
                    <p className="text-gray-600 mt-2">{selectedInvoice?.customer_email || 'No email address'}</p>
                </div>
            </FormModal>
        </ListPageLayout>
    );
}

// Check if invoice is overdue
function isOverdue(invoice) {
    if (invoice.status === 'PAID' || invoice.status === 'CANCELLED') return false;
    if (!invoice.due_date) return false;
    return new Date(invoice.due_date) < new Date();
}

// Mobile Invoice Card
function InvoiceMobileCard({ invoice, actions, onClick }) {
    return (
        <MobileCard onClick={onClick} actions={actions}>
            <MobileCard.Header>
                <div className="flex-1 min-w-0">
                    <MobileCard.Title>{invoice.invoice_number}</MobileCard.Title>
                    <MobileCard.Subtitle>{invoice.customer_name || 'No customer'}</MobileCard.Subtitle>
                </div>
                <div className="shrink-0 text-right">
                    <p className="font-semibold text-gray-900">{formatCurrency(invoice.grand_total)}</p>
                    <StatusBadge status={invoice.status} type="invoice" />
                </div>
            </MobileCard.Header>
            <MobileCard.Meta>
                <span className="text-gray-500">Date: {formatDate(invoice.invoice_date)}</span>
                {invoice.due_date && (
                    <span className={isOverdue(invoice) ? 'text-red-600' : 'text-gray-500'}>
                        Due: {formatDate(invoice.due_date)}
                    </span>
                )}
            </MobileCard.Meta>
        </MobileCard>
    );
}
