'use client';

import { useUnsavedChangesGuard } from '@/components/layout/NavigationGuard';
import { use, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Save, AlertCircle } from '@/lib/icons';
import { Button, Spinner } from '@/lib/heroui';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { calculateAge } from '@/lib/age';
import { normalizeApiList } from '@/utils/normalizeApiList';
import { invoiceSchema } from '@/lib/validation';
import { Form, FormErrorSummary } from '@/components/ui/Form';
import {
    useGetInvoiceQuery,
    useUpdateInvoiceMutation,
    useGetServicesQuery,
    useGetInvoiceSettingsQuery,
    useGetDoctorsQuery,
    useGetUserWalletQuery,
} from '@/redux/services/api';
import {
    InvoiceLayout,
    LineItemsTable,
    CalculationSummary,
    CoinsRedemption,
    InvoiceDetailsFields,
    InvoiceNotesFields,
    CustomerSelector,
    InvoiceCustomerBillingFields,
    InvoiceDoctorSelect,
} from '@/components/invoice';
import { InvoiceSection, InvoiceAlert, InvoiceEmptyState, RelatedLinks } from '@/components/ui';
import { useSelector } from 'react-redux';
import { calculateInvoiceTotal } from '@/utils/invoice/calculations';
import AccessDenied from '@/components/AccessDenied';
import { canReadAppointments, hasPermission, PERMISSIONS } from '@/utils/permissions';
import useBrandFeatures from '@/hooks/useBrandFeatures';
import { toCoinNumber } from '@/utils/wallet';
import { formatCurrency } from '@/utils/dateFormatters';
import { getDefaultDueDate } from '@/utils/invoice/paymentTerms';
import { formatLocalDateYmd } from '@/utils/dateFormatters';
import {
    useInvoiceCustomerSearch,
    formatCustomerAddressForForm,
    parseCustomerAddressForPayload,
} from '@/hooks/useInvoiceCustomerSearch';

const EDITABLE_STATUSES = ['DRAFT', 'SENT'];

export default function EditInvoicePage({ params }) {
    const unwrappedParams = use(params);
    const router = useRouter();

    const authUser = useSelector((state) => state.auth.user);
    const canEditInvoice = hasPermission(authUser, PERMISSIONS.INVOICE_UPDATE);
    const canViewCustomerEdit = hasPermission(authUser, PERMISSIONS.CUSTOMER_UPDATE);
    const canViewAppointment = canReadAppointments(authUser);

    // API Hooks
    const { data: invoice, isLoading, error } = useGetInvoiceQuery(unwrappedParams.id, { skip: !canEditInvoice });
    const [updateInvoice, { isLoading: isUpdating }] = useUpdateInvoiceMutation();
    const { data: servicesData } = useGetServicesQuery();
    const { data: settings } = useGetInvoiceSettingsQuery();
    const { data: doctorsData, isLoading: isLoadingDoctors } = useGetDoctorsQuery({ is_active: true });
    const services = useMemo(() => normalizeApiList(servicesData), [servicesData]);
    const {
        handleSearchCustomers,
        handleCreateCustomer,
        isCreatingCustomer,
        isSearchingCustomers,
    } = useInvoiceCustomerSearch();

    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const { isOn } = useBrandFeatures();
    const canViewWallet = hasPermission(authUser, PERMISSIONS.COIN_WALLET_READ_ANY) && (isOn('coins') || Number(invoice?.coins_redeemed ?? 0) > 0);
    const invoiceFormSyncedId = useRef(null);
    const customerLocked =
        Number(invoice?.amount_paid ?? 0) > 0 ||
        Number(invoice?.coins_redeemed ?? 0) > 0;

    // Fetch wallet data if invoice has a user
    const { data: walletData, isLoading: isLoadingWallet } = useGetUserWalletQuery(
        invoice?.user_id,
        { skip: !invoice?.user_id || !canViewWallet }
    );

    const methods = useForm({
        resolver: zodResolver(invoiceSchema),
        defaultValues: {
            customer_id: '',
            customer_name: '',
            customer_email: '',
            customer_phone: '',
            customer_address: '',
            customer_date_of_birth: '',
            customer_age: '',
            customer_gender: '',
            customer_city: '',
            doctor_user_id: '',
            invoice_date: formatLocalDateYmd(),
            due_date: formatLocalDateYmd(),
            payment_terms: 'DUE_ON_RECEIPT',
            notes: '',
            terms_conditions: '',
            discount_type: 'PERCENTAGE',
            discount_value: 0,
            coins_redeemed: 0,
            line_items: [{ id: 1, service_id: null, description: '', quantity: 1, unit_price: 0, tax_rate: 18 }],
        },
    });
    useUnsavedChangesGuard(methods.formState.isDirty);

    const { control, watch, setValue, handleSubmit, reset, setError, clearErrors } = methods;

    const onInvalid = () => {
        // Field errors render inline via RHF + FormFields
    };

    const lineItems = watch('line_items');
    const paymentTerms = watch('payment_terms');
    const invoiceDate = watch('invoice_date');
    const discountType = watch('discount_type');
    const discountValue = watch('discount_value');
    const coinsRedeemed = watch('coins_redeemed');

    const onCustomerSelect = useCallback(
        (customer) => {
            setSelectedCustomer(customer);
            if (customer) {
                setValue('customer_id', customer.id ? String(customer.id) : '');
                setValue('customer_name', customer.display_name || customer.name || '');
                setValue('customer_email', customer.email || '');
                setValue('customer_phone', customer.phone || '');
                setValue(
                    'customer_address',
                    customer.address || formatCustomerAddressForForm(customer.billing_address)
                );
                setValue('customer_date_of_birth', customer.date_of_birth ? String(customer.date_of_birth).slice(0, 10) : '');
                setValue('customer_age', calculateAge(customer.date_of_birth, customer.age) ?? '');
                setValue('customer_gender', customer.gender || '');
                setValue('customer_city', customer.city || '');
            } else {
                setValue('customer_id', '');
                setValue('customer_name', '');
                setValue('customer_email', '');
                setValue('customer_phone', '');
                setValue('customer_address', '');
                setValue('customer_date_of_birth', '');
                setValue('customer_age', '');
                setValue('customer_gender', '');
                setValue('customer_city', '');
            }
        },
        [setValue]
    );

    // Initialize form once per invoice load (do not reset after user picks another customer)
    useEffect(() => {
        if (!invoice?.id) return;
        if (invoiceFormSyncedId.current === invoice.id) return;
        invoiceFormSyncedId.current = invoice.id;

        const linkedId = invoice.customer_id || invoice.user_id;
        reset({
            customer_id: linkedId ? String(linkedId) : '',
            customer_name: invoice.customer_name || '',
            customer_email: invoice.customer_email || '',
            customer_phone: invoice.customer_phone || '',
            customer_address: formatCustomerAddressForForm(invoice.customer_address),
            customer_age: invoice.customer_age ?? calculateAge(invoice.customer_date_of_birth) ?? '',
            customer_date_of_birth: invoice.customer_date_of_birth
                ? String(invoice.customer_date_of_birth).slice(0, 10)
                : '',
            customer_gender: invoice.customer_gender || '',
            customer_city: invoice.customer_city || '',
            doctor_user_id: invoice.doctor_user_id ? String(invoice.doctor_user_id) : '',
            invoice_date: invoice.invoice_date
                ? String(invoice.invoice_date).slice(0, 10)
                : formatLocalDateYmd(),
            due_date: invoice.due_date
                ? String(invoice.due_date).slice(0, 10)
                : formatLocalDateYmd(),
            payment_terms: invoice.payment_terms || 'DUE_ON_RECEIPT',
            notes: invoice.notes || '',
            terms_conditions: invoice.terms || '',
            discount_type: (invoice.discount_type === 'FIXED' ? 'FIXED' : 'PERCENTAGE'),
            // API Decimals arrive as strings ("10.00"); keep form state numeric.
            discount_value: Number(invoice.discount_value) || 0,
            coins_redeemed: Number(invoice.coins_redeemed) || 0,
            line_items: Array.isArray(invoice.line_items)
                ? invoice.line_items.filter(Boolean).map((item) => ({
                    id: item.id != null ? String(item.id) : undefined,
                    service_id: item.service_id != null ? String(item.service_id) : null,
                    service_name: item.service_name || null,
                    description: item.description || '',
                    quantity: Number(item.quantity) || 1,
                    unit_price: Number(item.unit_price) || 0,
                    tax_rate: Number(item.tax_rate) || 0,
                }))
                : [],
        });
        if (linkedId || invoice.customer_name) {
            setSelectedCustomer({
                id: linkedId,
                display_name: invoice.customer_name || '',
                email: invoice.customer_email || '',
                phone: invoice.customer_phone || '',
            });
        }
    }, [invoice?.id, invoice, reset]);

    // Calculate totals using utility function
    const calculations = useMemo(() => {
        return calculateInvoiceTotal({
            lineItems: lineItems || [],
            discountType: discountType || 'PERCENTAGE',
            discountValue: discountValue || 0,
            coinsRedeemed: coinsRedeemed || 0,
        });
    }, [lineItems, discountType, discountValue, coinsRedeemed]);

    // Payment terms / invoice date drive the due date once the user edits either.
    useEffect(() => {
        if (methods.formState.dirtyFields.payment_terms || methods.formState.dirtyFields.invoice_date) {
            const dueDate = getDefaultDueDate(paymentTerms, invoiceDate);
            // Skip when the invoice date is cleared/invalid (would yield "NaN-NaN-NaN").
            if (/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) setValue('due_date', dueDate);
        }
    }, [paymentTerms, invoiceDate, methods.formState.dirtyFields, setValue]);


    // Submit handler
    const onSubmit = async (data) => {
        clearErrors('root');

        if (invoice && invoice.status === 'PAID') {
            setError('root', {
                type: 'manual',
                message: 'Cannot edit a paid invoice',
            });
            return;
        }

        try {
            const payload = {
                customer_id: data.customer_id || undefined,
                user_id: data.customer_id || undefined,
                customer_name: data.customer_name,
                customer_email: data.customer_email || undefined,
                customer_phone: data.customer_phone || undefined,
                customer_address: parseCustomerAddressForPayload(
                    data.customer_address
                ),
                customer_age: data.customer_age,
                customer_gender: data.customer_gender || undefined,
                customer_city: data.customer_city || undefined,
                doctor_user_id: data.doctor_user_id || undefined,
                invoice_date: data.invoice_date,
                due_date: data.due_date,
                payment_terms: data.payment_terms,
                notes: data.notes || undefined,
                terms: data.terms_conditions || undefined,
                discount_type: data.discount_type,
                discount_value: data.discount_value,
                coins_redeemed: data.coins_redeemed || 0,
                line_items: (data.line_items || []).map(item => ({
                    service_id: item.service_id || undefined,
                    description: item.description,
                    quantity: item.quantity,
                    unit_price: item.unit_price,
                    tax_rate: item.tax_rate,
                })),
            };

            await updateInvoice({ id: unwrappedParams.id, ...payload }).unwrap();
            toast.success('Invoice updated successfully');
            router.push(`/invoices/${unwrappedParams.id}`);
        } catch (error) {
            toast.error(error?.data?.detail || 'Failed to update invoice');
        }
    };

    const handleUpdateInvoice = handleSubmit(onSubmit, onInvalid);

    if (!canEditInvoice) {
        return <AccessDenied title="Access denied" message="You need invoice update permission to edit invoices." />;
    }

    if (isLoading) {
        return (
            <InvoiceEmptyState
                icon={<Spinner size="lg" />}
                title="Loading Invoice"
                message="Please wait while we fetch the invoice details..."
                minHeight="min-h-[60dvh]"
            />
        );
    }

    if (error || !invoice) {
        return (
            <InvoiceEmptyState
                icon={<AlertCircle className="w-16 h-16 text-danger" />}
                title="Invoice Not Found"
                message="The invoice you're trying to edit doesn't exist."
                actions={[
                    {
                        label: 'Back to Invoices',
                        href: '/invoices',
                        variant: 'flat',
                    },
                ]}
            />
        );
    }

    // Backend accepts edits only while DRAFT or SENT (no payment recorded, not cancelled).
    if (!EDITABLE_STATUSES.includes(invoice.status)) {
        return (
            <InvoiceEmptyState
                icon={<AlertCircle className="w-16 h-16 text-warning" />}
                title="This invoice can no longer be edited"
                message={invoice.status === 'CANCELLED'
                    ? 'Cancelled invoices are read-only.'
                    : 'A payment has been recorded on this invoice, so its line items and totals are locked.'}
                actions={[
                    {
                        label: 'View Invoice',
                        href: `/invoices/${invoice.id}`,
                        variant: 'flat',
                    },
                    {
                        label: 'Back to Invoices',
                        href: '/invoices',
                        variant: 'flat',
                    },
                ]}
            />
        );
    }

    const actions = [{
        label: 'Save changes',
        color: 'primary',
        icon: <Save className="w-4 h-4" />,
        onPress: handleUpdateInvoice,
        loading: isUpdating,
    }];

    return (
        <InvoiceLayout
            title={`Edit Invoice ${invoice.invoice_number}`}
            status={invoice.status}
            compact
            breadcrumbs={[
                { label: 'Invoices', href: '/invoices' },
                { label: invoice.invoice_number, href: `/invoices/${invoice.id}` },
                { label: 'Edit' },
            ]}
            actions={actions}
        >
            <Form methods={methods} onSubmit={onSubmit} className="contents">
                <FormErrorSummary error={methods.formState.errors.root?.message} className="mb-3" />

                <RelatedLinks
                    title="Related"
                    className="mb-3"
                    items={[
                        {
                            label: 'View invoice',
                            href: `/invoices/${invoice.id}`,
                            meta: 'Detail',
                        },
                        ...(invoice.customer_id && canViewCustomerEdit
                            ? [
                                {
                                    label:
                                        invoice.customer_name ||
                                        selectedCustomer?.name ||
                                        'Customer',
                                    href: `/customers/${invoice.customer_id}/edit`,
                                    meta: 'Customer',
                                },
                            ]
                            : []),
                        ...(invoice.appointment_id && canViewAppointment
                            ? [
                                {
                                    label: 'Appointment',
                                    href: `/appointments/${invoice.appointment_id}`,
                                    meta: 'Visit',
                                },
                            ]
                            : []),
                    ]}
                />

                {Number(invoice.amount_paid) > 0 && (
                    <InvoiceAlert
                        variant="warning"
                        icon={<AlertCircle className="w-4 h-4" />}
                        title="Payment recorded"
                        message={`${formatCurrency(invoice.amount_paid)} paid — line item edits change balance due.`}
                        compact
                        className="mb-3"
                    />
                )}

                <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_20rem] gap-3 items-start">
                    <div className="space-y-3 min-w-0">
                        <InvoiceSection title="Customer & invoice" compact>
                            <div className="space-y-3">
                                <CustomerSelector
                                    value={selectedCustomer}
                                    onChange={onCustomerSelect}
                                    searchCustomers={handleSearchCustomers}
                                    createCustomer={handleCreateCustomer}
                                    isLoadingSearch={isSearchingCustomers}
                                    isLoadingCreate={isCreatingCustomer}
                                    readonly={customerLocked}
                                    showCreateButton={!customerLocked}
                                    hideSelectedPreview
                                    compact
                                />
                                <InvoiceCustomerBillingFields
                                    nameDisabled={customerLocked}
                                    fieldsDisabled={customerLocked}
                                />
                                <InvoiceDoctorSelect
                                    doctorsData={doctorsData}
                                    isLoading={isLoadingDoctors}
                                    disabled={customerLocked || Boolean(invoice.appointment_id)}
                                    currentDoctor={invoice.doctor_user_id ? { id: invoice.doctor_user_id, name: invoice.doctor_name } : null}
                                />
                                <div className="border-t border-gray-100 pt-3">
                                    <InvoiceDetailsFields compact />
                                </div>
                            </div>
                        </InvoiceSection>

                        <InvoiceSection title="Line Items" compact>
                            <Controller
                                name="line_items"
                                control={control}
                                render={({ field }) => (
                                    <LineItemsTable
                                        items={Array.isArray(field.value) ? field.value : []}
                                        onChange={field.onChange}
                                        services={services}
                                        defaultTaxRate={settings?.default_tax_rate ?? 18}
                                        compact
                                    />
                                )}
                            />
                        </InvoiceSection>

                        <InvoiceSection title="Notes" compact>
                            <InvoiceNotesFields
                                compact
                                notesLabel="Customer Notes"
                                notesPlaceholder="Add notes for the customer"
                                termsPlaceholder="Add terms and conditions"
                            />
                        </InvoiceSection>
                    </div>

                    <aside className="min-w-0">
                        <div className="xl:sticky xl:top-20 space-y-3">
                            {invoice?.user_id && canViewWallet && (
                                <CoinsRedemption
                                    value={coinsRedeemed}
                                    onChange={(value) => setValue('coins_redeemed', value)}
                                    walletBalance={toCoinNumber(walletData?.balance)}
                                    subtotal={calculations.subtotal}
                                    discount={calculations.discount}
                                    isLoadingWallet={isLoadingWallet}
                                    compact
                                />
                            )}
                            <CalculationSummary
                                lineItems={lineItems || []}
                                discountType={discountType}
                                discountValue={discountValue}
                                coinsRedeemed={coinsRedeemed}
                                onDiscountTypeChange={(type) => setValue('discount_type', type, { shouldDirty: true })}
                                onDiscountValueChange={(value) => setValue('discount_value', value, { shouldDirty: true })}
                                compact
                            />
                        </div>
                    </aside>
                </div>
            </Form>
        </InvoiceLayout>
    );
}
