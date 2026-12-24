'use client';

import { useUnsavedChangesGuard } from '@/components/layout/NavigationGuard';
// Force dynamic rendering - no SSR/static optimization needed for admin
export const dynamic = 'force-dynamic';

import { useState, useEffect, useMemo, useRef } from 'react';
import { Save } from '@/lib/icons';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { calculateAge } from '@/lib/age';
import { invoiceSchema } from '@/lib/validation';
import { Form } from '@/components/ui/Form';
import {
    useCreateInvoiceMutation,
    useGetServicesQuery,
    useGetDoctorsQuery,
    useGetInvoiceSettingsQuery,
    useCreateInvoiceFromAppointmentMutation,
    useGetUserWalletQuery,
    useGetCustomerQuery,
} from '@/redux/services/api';
import {
    useInvoiceCustomerSearch,
    formatCustomerAddressForForm,
    parseCustomerAddressForPayload,
    mapCustomerSearchRow,
} from '@/hooks/useInvoiceCustomerSearch';
import {
    InvoiceLayout,
    CustomerSelector,
    InvoiceCustomerBillingFields,
    InvoiceDoctorSelect,
    LineItemsTable,
    CalculationSummary,
    InvoiceDetailsFields,
    InvoiceNotesFields,
    CoinsRedemption,
} from '@/components/invoice';
import { InvoiceSection } from '@/components/ui';
import { calculateInvoiceTotal } from '@/utils/invoice/calculations';
import { getDefaultDueDate } from '@/utils/invoice/paymentTerms';
import { formatLocalDateYmd } from '@/utils/dateFormatters';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import useBrandFeatures from '@/hooks/useBrandFeatures';
import { toCoinNumber } from '@/utils/wallet';

export default function NewInvoicePage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const appointmentId = searchParams.get('appointment_id');
    const prefillCustomerId = searchParams.get('customer_id');
    const prefillAppliedRef = useRef(false);
    const appointmentCreateStartedRef = useRef(false);

    // API Hooks
    const [createInvoice, { isLoading: isCreating }] = useCreateInvoiceMutation();
    const [createFromAppointment, { isLoading: isCreatingFromAppointment }] = useCreateInvoiceFromAppointmentMutation();
    const { data: servicesData, isLoading: isLoadingServices } = useGetServicesQuery(undefined, {
        refetchOnMountOrArgChange: 600,
        keepUnusedDataFor: 600,
    });
    const { data: settings } = useGetInvoiceSettingsQuery();
    const { data: doctorsData, isLoading: isLoadingDoctors } = useGetDoctorsQuery({ is_active: true });
    const {
        handleSearchCustomers,
        handleCreateCustomer,
        isCreatingCustomer,
        isSearchingCustomers,
    } = useInvoiceCustomerSearch();

    const services = servicesData || [];
    const authUser = useSelector((state) => state.auth.user);
    const { isOn } = useBrandFeatures();
    const canViewWallet = hasPermission(authUser, PERMISSIONS.COIN_WALLET_READ_ANY) && isOn('coins');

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
            line_items: [{
                id: crypto.randomUUID(),
                service_id: null,
                description: '',
                quantity: 1,
                unit_price: 0,
                tax_rate: 0,
            }],
        },
    });
    useUnsavedChangesGuard(methods.formState.isDirty);

    const { control, watch, setValue, handleSubmit } = methods;

    // Local state for external components
    const [selectedCustomer, setSelectedCustomer] = useState(null);

    // Watch fields for calculations and side effects
    const lineItems = watch('line_items');
    const paymentTerms = watch('payment_terms');
    const discountType = watch('discount_type');
    const discountValue = watch('discount_value');
    const coinsRedeemed = watch('coins_redeemed');
    const invoiceDate = watch('invoice_date');

    // Customer's coin wallet for redemption. Customer id is the linked user id on invoices.
    const walletUserId = selectedCustomer?.id;
    const { data: walletData, isLoading: isLoadingWallet } = useGetUserWalletQuery(walletUserId, {
        skip: !walletUserId || !canViewWallet,
    });

    const calculations = useMemo(() => calculateInvoiceTotal({
        lineItems: lineItems || [],
        discountType: discountType || 'PERCENTAGE',
        discountValue: discountValue || 0,
        coinsRedeemed: coinsRedeemed || 0,
    }), [lineItems, discountType, discountValue, coinsRedeemed]);

    // Update settings defaults
    useEffect(() => {
        if (!settings || methods.formState.isDirty) return;
        setValue('terms_conditions', settings.default_terms || '');
        const defaultTax = Number(settings.default_tax_rate ?? 18);
        const items = methods.getValues('line_items') || [];
        if (items.length === 1 && Number(items[0]?.tax_rate) === 0 && !items[0]?.description) {
            setValue('line_items.0.tax_rate', defaultTax);
        }
    }, [settings, setValue, methods]);

    // Handle payment terms change side effect
    useEffect(() => {
        if (paymentTerms && invoiceDate) {
            const dueDate = getDefaultDueDate(paymentTerms, invoiceDate);
            setValue('due_date', dueDate);
        }
    }, [paymentTerms, invoiceDate, setValue]);



    // Handle appointment-based creation
    useEffect(() => {
        if (!appointmentId || appointmentCreateStartedRef.current) return;
        appointmentCreateStartedRef.current = true;

        const createFromAppointmentHandler = async () => {
            try {
                const result = await createFromAppointment(appointmentId).unwrap();
                toast.success('Invoice ready for this appointment');
                router.replace(`/invoices/${result.id}`);
            } catch (error) {
                toast.error(error.data?.detail || 'Failed to create invoice from appointment');
                router.replace('/invoices');
            }
        };
        createFromAppointmentHandler();
    }, [appointmentId, createFromAppointment, router]);


    const { data: prefillCustomer } = useGetCustomerQuery(prefillCustomerId, {
        skip: !prefillCustomerId || Boolean(appointmentId),
    });

    const onCustomerSelect = (customer) => {
        setSelectedCustomer(customer);
        // Coins were redeemed against the previous customer's wallet.
        setValue('coins_redeemed', 0);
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
    };

    // Prefill the customer from ?customer_id= (once)
    useEffect(() => {
        if (!prefillCustomer || prefillAppliedRef.current) return;
        const mapped = mapCustomerSearchRow({ ...prefillCustomer, id: prefillCustomer.id ?? prefillCustomerId });
        if (!mapped) return;
        prefillAppliedRef.current = true;
        onCustomerSelect(mapped);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [prefillCustomer]);

    const onSubmit = async (data) => {
        try {
            const payload = {
                user_id: data.customer_id || undefined,
                customer_id: data.customer_id || undefined,
                customer_name: data.customer_name,
                customer_email: data.customer_email || undefined,
                customer_phone: data.customer_phone || undefined,
                customer_address: parseCustomerAddressForPayload(data.customer_address),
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
                coins_redeemed: data.coins_redeemed,
                status: 'DRAFT',
                line_items: data.line_items.map(item => ({
                    service_id: item.service_id || undefined,
                    description: item.description,
                    quantity: item.quantity,
                    unit_price: item.unit_price,
                    tax_rate: item.tax_rate,
                })),
            };

            const result = await createInvoice(payload).unwrap();
            toast.success('Invoice created as draft — send it or record a payment next');
            router.push(`/invoices/${result.id}`);
        } catch (error) {
            toast.error(error.data?.detail || 'Failed to create invoice');
        }
    };

    const handleCreate = () => {
        handleSubmit(onSubmit, () => toast.error('Please fix the highlighted fields'))();
    };

    if (appointmentId) {
        return (
            <div className="flex items-center justify-center min-h-96">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
                    <p className="text-gray-600">Creating invoice from appointment...</p>
                </div>
            </div>
        );
    }

    return (
        <InvoiceLayout
            title="New Invoice"
            compact
            breadcrumbs={[
                { label: 'Invoices', href: '/invoices' },
                { label: 'New Invoice' },
            ]}
            actions={[
                {
                    label: 'Create Invoice',
                    color: 'primary',
                    icon: <Save className="w-4 h-4" />,
                    onClick: handleCreate,
                    loading: isCreating,
                },
            ]}
        >
            <Form methods={methods} onSubmit={onSubmit} className="contents">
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
                                    hideSelectedPreview
                                    compact
                                    isRequired={false}
                                    placeholder="Find an existing customer, or enter a walk-in below"
                                />
                                <InvoiceCustomerBillingFields />
                                <InvoiceDoctorSelect
                                    doctorsData={doctorsData}
                                    isLoading={isLoadingDoctors}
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
                                        key="new-invoice-line-items"
                                        items={field.value}
                                        onChange={field.onChange}
                                        services={services}
                                        isLoadingServices={isLoadingServices}
                                        defaultTaxRate={settings?.default_tax_rate ?? 18}
                                        compact
                                    />
                                )}
                            />
                        </InvoiceSection>

                        <InvoiceSection title="Notes" compact>
                            <InvoiceNotesFields compact />
                        </InvoiceSection>
                    </div>

                    <aside className="min-w-0">
                        <div className="xl:sticky xl:top-20 space-y-3">
                            {selectedCustomer?.id && canViewWallet && (
                                <CoinsRedemption
                                    value={coinsRedeemed}
                                    onChange={(val) => setValue('coins_redeemed', val, { shouldDirty: true })}
                                    walletBalance={toCoinNumber(walletData?.balance)}
                                    subtotal={calculations.subtotal}
                                    discount={calculations.discount}
                                    isLoadingWallet={isLoadingWallet}
                                    compact
                                />
                            )}
                            <CalculationSummary
                                lineItems={lineItems}
                                discountType={discountType}
                                discountValue={discountValue}
                                coinsRedeemed={coinsRedeemed}
                                onDiscountTypeChange={(val) => setValue('discount_type', val, { shouldDirty: true })}
                                onDiscountValueChange={(val) => setValue('discount_value', val, { shouldDirty: true })}
                                compact
                            />
                        </div>
                    </aside>
                </div>
            </Form>
        </InvoiceLayout>
    );
}
