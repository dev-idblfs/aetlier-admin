/**
 * Invoice Detail View Page
 */

'use client';

export const dynamic = 'force-dynamic';

import { use, useState } from 'react';
import Link from 'next/link';
import {
    downloadInvoicePdfDirect,
    openInvoiceHtmlPreview,
} from '@/utils/invoiceDownload';
import {
    Edit,
    Download,
    Send,
    Trash2,
    DollarSign,
    AlertCircle,
    Eye,
    CheckCircle,
} from '@/lib/icons';
import { Button, Spinner, useDisclosure, Select, SelectItem } from '@/lib/heroui';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { ConfirmModal, FormModal, InvoiceSection, InvoiceAlert, RelatedLinks } from '@/components/ui';
import useEntityHref from '@/hooks/useEntityHref';
import {
    InvoiceLayout,
    LineItemsTable,
    CalculationSummary,
    RecordPaymentModal,
    InvoiceDetailOverview,
    InvoiceDetailNotes,
    InvoicePaymentPanel,
} from '@/components/invoice';
import {
    useGetInvoiceQuery,
    useCancelInvoiceMutation,
    useSendInvoiceMutation,
    useMarkInvoiceSentMutation,
    useLazyGetInvoicePdfUrlQuery,
    useRecordInvoicePaymentMutation,
    useGetUserWalletQuery,
} from '@/redux/services/api';
import { formatDate } from '@/utils/dateFormatters';
import { resolveInvoiceBalance } from '@/utils/invoice/calculations';
import { canReadAppointments, hasPermission, PERMISSIONS } from '@/utils/permissions';
import useBrandFeatures from '@/hooks/useBrandFeatures';

const ISSUE_CHANNELS = [
    { key: 'in_person', label: 'Handed over in person' },
    { key: 'print', label: 'Printed' },
    { key: 'whatsapp', label: 'Shared on WhatsApp' },
    { key: 'other', label: 'Other' },
];

export default function InvoiceDetailPage({ params }) {
    const unwrappedParams = use(params);
    const router = useRouter();
    const user = useSelector((state) => state.auth.user);
    const hrefFor = useEntityHref();
    const canView = hasPermission(user, PERMISSIONS.INVOICE_VIEW_ANY);
    const canEdit = hasPermission(user, PERMISSIONS.INVOICE_UPDATE);
    const canSend = hasPermission(user, PERMISSIONS.INVOICE_SEND);
    const canRecordPayment = hasPermission(user, PERMISSIONS.INVOICE_PAYMENT_RECORD);
    const canCancel = hasPermission(user, PERMISSIONS.INVOICE_DELETE);
    const { isOn } = useBrandFeatures();
    const canViewWallet = hasPermission(user, PERMISSIONS.COIN_WALLET_READ_ANY) && isOn('coins');

    const [cancelInvoice, { isLoading: isCancelling }] = useCancelInvoiceMutation();
    const [sendInvoice, { isLoading: isSending }] = useSendInvoiceMutation();
    const [markInvoiceSent, { isLoading: isMarkingSent }] = useMarkInvoiceSentMutation();
    const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
    const [issueChannel, setIssueChannel] = useState('in_person');
    const [getPdfUrl, { isLoading: isDownloading }] = useLazyGetInvoicePdfUrlQuery();
    const [recordPayment, { isLoading: isRecordingPayment }] =
        useRecordInvoicePaymentMutation();
    const [isOpeningPreview, setIsOpeningPreview] = useState(false);

    const {
        isOpen: isPaymentModalOpen,
        onOpen: onPaymentModalOpen,
        onClose: onPaymentModalClose,
    } = useDisclosure();
    const {
        isOpen: isCancelModalOpen,
        onOpen: onCancelModalOpen,
        onClose: onCancelModalClose,
    } = useDisclosure();
    const [isDownloadingDirect, setIsDownloadingDirect] = useState(false);

    const { data: invoice, isLoading, error, refetch } = useGetInvoiceQuery(
        unwrappedParams.id,
        { skip: !canView || !unwrappedParams?.id }
    );

    // Customer's coin balance, shown for context on the invoice.
    const { data: walletData } = useGetUserWalletQuery(invoice?.user_id, {
        skip: !invoice?.user_id || !canViewWallet,
    });

    if (!canView) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60dvh] gap-4">
                <AlertCircle className="w-16 h-16 text-warning" />
                <h2 className="text-xl font-semibold">Access denied</h2>
                <p className="text-gray-600">You do not have permission to view invoices.</p>
            </div>
        );
    }

    if (isLoading) {
        return (
            <div className="flex justify-center items-center min-h-[60dvh]">
                <Spinner size="lg" />
            </div>
        );
    }

    if (error || !invoice) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60dvh] gap-4">
                <AlertCircle className="w-16 h-16 text-danger" />
                <h2 className="text-xl font-semibold">Invoice Not Found</h2>
                <p className="text-gray-600">
                    The invoice you&apos;re looking for doesn&apos;t exist.
                </p>
                <Button as={Link} href="/invoices" variant="flat">
                    Back to Invoices
                </Button>
            </div>
        );
    }

    const isOverdue = invoice.status === 'OVERDUE';
    const statusAllowsEdit = ['DRAFT', 'SENT'].includes(invoice.status);
    const statusAllowsCancel = !['PAID', 'CANCELLED'].includes(invoice.status);
    // Nothing to collect when coins (or a zero total) already cover the invoice.
    const statusAllowsPayment = ['DRAFT', 'SENT', 'PARTIALLY_PAID', 'OVERDUE'].includes(
        invoice.status
    ) && Number(invoice.grand_total ?? 0) - Number(invoice.amount_paid ?? 0) > 0;
    const showEdit = canEdit && statusAllowsEdit;
    const showCancel = canCancel && statusAllowsCancel;
    const showRecordPayment = canRecordPayment && statusAllowsPayment;
    const showSend = canSend && ['DRAFT', 'SENT', 'PARTIALLY_PAID', 'OVERDUE'].includes(
        invoice.status
    );
    const emailFailed = invoice.email_delivery_status === 'failed';
    const showMarkIssued = canSend && invoice.status === 'DRAFT';

    const handleMarkIssued = async () => {
        try {
            await markInvoiceSent({ id: invoice.id, sent_via: issueChannel }).unwrap();
            toast.success('Invoice marked as issued');
            setIsIssueModalOpen(false);
        } catch (err) {
            toast.error(err?.data?.detail || 'Failed to mark invoice as issued');
        }
    };

    const lineItems =
        invoice.line_items?.map((item, index) => ({
            id: item.id || index,
            service_id: item.service_id,
            service_name: item.service_name || null,
            description: item.description,
            quantity: Number(item.quantity) || 0,
            unit_price: Number(item.unit_price) || 0,
            tax_rate: Number(item.tax_rate) || 0,
            line_total: Number(item.line_total) || 0,
        })) || [];

    const { balanceDue: remainingBalance, amountPaid } = resolveInvoiceBalance(
        invoice,
        lineItems
    );
    const showBalanceDue = remainingBalance > 0 && statusAllowsPayment;

    const handleDownloadPdf = async () => {
        if (!invoice?.id) return;
        setIsDownloadingDirect(true);
        console.log('[Invoice Detail] Triggering PDF download for invoice:', invoice.id);
        try {
            await downloadInvoicePdfDirect(invoice.id, invoice.invoice_number);
            toast.success('Invoice PDF downloaded successfully');
        } catch (err) {
            console.error('[Invoice Detail] PDF download failed:', err);
            toast.error(err?.message || err?.data?.detail || 'Failed to download PDF');
        } finally {
            setIsDownloadingDirect(false);
        }
    };

    const handleViewInvoice = async () => {
        if (!invoice?.id) return;
        setIsOpeningPreview(true);
        try {
            await openInvoiceHtmlPreview(invoice.id);
        } catch (err) {
            toast.error(err?.message || 'Failed to open invoice preview');
        } finally {
            setIsOpeningPreview(false);
        }
    };

    const handleSendEmail = async () => {
        try {
            await sendInvoice({
                id: invoice.id,
                send_via: 'email',
                recipient_email: invoice.customer_email,
            }).unwrap();
            toast.success('Invoice sent successfully');
            refetch();
        } catch (err) {
            toast.error(err?.data?.detail || 'Failed to send invoice');
        }
    };

    const handleCancelInvoice = async () => {
        try {
            await cancelInvoice(invoice.id).unwrap();
            toast.success('Invoice cancelled successfully');
            onCancelModalClose();
            refetch();
        } catch (err) {
            toast.error(err?.data?.detail || 'Failed to cancel invoice');
        }
    };

    const handleRecordPayment = async (data) => {
        try {
            await recordPayment({
                id: invoice.id,
                amount: data.amount,
                payment_method: data.payment_method,
                notes: data.notes,
            }).unwrap();
            toast.success('Payment recorded successfully');
            onPaymentModalClose();
            refetch();
        } catch (err) {
            toast.error(err?.data?.detail || 'Failed to record payment');
        }
    };

    const actions = [];
    if (showEdit) {
        actions.push({
            label: 'Edit',
            variant: 'flat',
            icon: <Edit className="w-4 h-4" />,
            onClick: () => router.push(`/invoices/${invoice.id}/edit`),
        });
    }
    actions.push({
        label: 'View Invoice',
        variant: 'bordered',
        icon: <Eye className="w-4 h-4" />,
        onClick: handleViewInvoice,
        loading: isOpeningPreview,
    });
    actions.push({
        label: 'PDF',
        variant: 'flat',
        icon: <Download className="w-4 h-4" />,
        onClick: handleDownloadPdf,
        loading: isDownloadingDirect || isDownloading,
    });
    if (showSend) {
        actions.push({
            label: emailFailed ? 'Resend email' : 'Send email',
            variant: 'flat',
            icon: <Send className="w-4 h-4" />,
            onClick: handleSendEmail,
            loading: isSending,
        });
    }
    if (showMarkIssued) {
        actions.push({
            label: 'Mark as issued',
            variant: 'flat',
            icon: <CheckCircle className="w-4 h-4" />,
            onClick: () => setIsIssueModalOpen(true),
            loading: isMarkingSent,
        });
    }
    if (showRecordPayment) {
        actions.push({
            label: 'Record Payment',
            color: 'primary',
            icon: <DollarSign className="w-4 h-4" />,
            onClick: onPaymentModalOpen,
        });
    }
    if (showCancel) {
        actions.push({
            label: 'Cancel',
            color: 'danger',
            variant: 'flat',
            icon: <Trash2 className="w-4 h-4" />,
            onClick: onCancelModalOpen,
        });
    }

    return (
        <InvoiceLayout
            title={invoice.invoice_number}
            status={invoice.status}
            compact
            breadcrumbs={[
                { label: 'Invoices', href: '/invoices' },
                { label: invoice.invoice_number },
            ]}
            actions={actions}
        >
            {isOverdue && (
                <InvoiceAlert
                    variant="danger"
                    icon={<AlertCircle className="w-4 h-4" />}
                    title="Overdue"
                    message={`Due date was ${formatDate(invoice.due_date)}`}
                    compact
                />
            )}

            {invoice.email_delivery_status && invoice.email_delivery_status !== 'not_sent' ? (
                <InvoiceAlert
                    variant={emailFailed ? 'danger' : 'success'}
                    icon={<AlertCircle className="w-4 h-4" />}
                    title={emailFailed ? 'Invoice email failed' : 'Invoice email accepted'}
                    message={
                        emailFailed
                            ? `${invoice.email_last_error || 'The email provider could not accept this message.'}${invoice.email_last_recipient ? ` Recipient: ${invoice.email_last_recipient}.` : ''}`
                            : `${invoice.email_last_recipient ? `Sent to ${invoice.email_last_recipient}` : 'Email accepted by the provider'}${invoice.email_last_attempt_at ? ` · ${formatDate(invoice.email_last_attempt_at)}` : ''}`
                    }
                    compact
                />
            ) : null}

            <RelatedLinks
                title="Related"
                items={[
                    ...(invoice.customer_id
                        ? [{ label: 'All invoices for this customer', href: `/invoices?customer_id=${invoice.customer_id}`, meta: 'List' }]
                        : []),
                    ...(invoice.appointment_id && canReadAppointments(user)
                        ? [{ label: 'Appointment', href: `/appointments/${invoice.appointment_id}`, meta: 'Visit' }]
                        : []),
                    ...(invoice.user_id && hasPermission(user, PERMISSIONS.USER_READ_ANY)
                        ? [{ label: invoice.customer_name || 'User account', href: `/users/${invoice.user_id}`, meta: 'User' }]
                        : []),
                    ...(hrefFor('customers', invoice.customer_id)
                        ? [{ label: invoice.customer_name || 'Customer', href: hrefFor('customers', invoice.customer_id), meta: 'Customer' }]
                        : []),
                    ...(hrefFor('commerce_order', invoice.commerce_order_id)
                        ? [{ label: 'Order and packages', href: hrefFor('commerce_order', invoice.commerce_order_id), meta: 'Order' }]
                        : []),
                    { label: 'All invoices', href: '/invoices', meta: 'List' },
                ]}
            />

            <InvoiceDetailOverview
                invoice={invoice}
                isOverdue={isOverdue}
                coinBalance={invoice.user_id && canViewWallet && walletData ? walletData.balance : undefined}
            />

            <InvoiceSection title="Line items" compact>
                <LineItemsTable
                    items={lineItems}
                    onChange={() => { }}
                    services={[]}
                    readonly
                    compact
                />
            </InvoiceSection>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <InvoiceDetailNotes notes={invoice.notes} terms={invoice.terms} />

                <div
                    className={`space-y-3 ${!(invoice.notes || invoice.terms) ? 'lg:col-span-2' : ''}`}
                >
                    <CalculationSummary
                        lineItems={lineItems}
                        discountType={invoice.discount_type || 'FIXED'}
                        discountValue={
                            Number(invoice.discount_value ?? invoice.discount_amount) || 0
                        }
                        coinsRedeemed={Number(invoice.coins_redeemed) || 0}
                        readonly
                        compact
                    />
                    <InvoicePaymentPanel
                        amountPaid={amountPaid}
                        balanceDue={remainingBalance}
                        showBalanceDue={showBalanceDue}
                        payments={invoice.payments}
                    />
                </div>
            </div>

            <RecordPaymentModal
                isOpen={isPaymentModalOpen}
                onClose={onPaymentModalClose}
                invoiceNumber={invoice.invoice_number}
                balanceDue={remainingBalance}
                onSubmit={handleRecordPayment}
                isLoading={isRecordingPayment}
            />

            <FormModal
                isOpen={isIssueModalOpen}
                onOpenChange={setIsIssueModalOpen}
                onSubmit={handleMarkIssued}
                title="Mark invoice as issued"
                submitLabel="Mark as issued"
                isLoading={isMarkingSent}
                size="sm"
            >
                <div className="space-y-3">
                    <p className="text-sm text-gray-600">
                        Use this when the invoice was handed over without the email action. It moves from Draft to Sent.
                    </p>
                    <Select
                        label="How was it delivered?"
                        selectedKeys={[issueChannel]}
                        onSelectionChange={(keys) => setIssueChannel(Array.from(keys)[0] || 'in_person')}
                    >
                        {ISSUE_CHANNELS.map((option) => (
                            <SelectItem key={option.key} textValue={option.label}>{option.label}</SelectItem>
                        ))}
                    </Select>
                </div>
            </FormModal>
            <ConfirmModal
                isOpen={isCancelModalOpen}
                onClose={onCancelModalClose}
                onConfirm={handleCancelInvoice}
                title="Cancel Invoice"
                message="Are you sure you want to cancel this invoice? This action cannot be undone."
                confirmText="Yes, Cancel Invoice"
                confirmColor="danger"
                isLoading={isCancelling}
            />
        </InvoiceLayout>
    );
}
