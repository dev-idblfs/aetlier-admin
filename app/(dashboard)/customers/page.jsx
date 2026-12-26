/**
 * Customers List Page
 * Mobile-first responsive with CRUD operations
 */

'use client';

// Force dynamic rendering - no SSR/static optimization needed for admin
export const dynamic = 'force-dynamic';

import { bookingHref } from '@/features/appointments/bookingLink';
import { useState } from 'react';
import { useDebounce } from '@/hooks/useDebounce';
import { Contact, Search, Eye, Edit, Trash2, Plus, Building, User, Mail, Phone, Coins, Calendar } from '@/lib/icons';
import {
    Button,
    Select,
    SelectItem,
    useDisclosure,
    Chip,
    Input,
    Textarea,
    RadioGroup,
    Radio,
    Pagination,
    Avatar,
} from '@/lib/heroui';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { Alert, EntityLink, ListPageLayout, SearchInput, ResponsiveTable, MobileCard, ConfirmModal, FormModal, DetailModal, BulkActionBar } from '@/components/ui';
import {
    useGetCustomersQuery,
    useCreateCustomerMutation,
    useUpdateCustomerMutation,
    useDeleteCustomerMutation,
    useBulkDeleteCustomersMutation,
} from '@/redux/services/api';
import { customerListModalSchema } from '@/lib/validation';
import { useSelector } from 'react-redux';
import { canReadAppointments, hasPermission, PERMISSIONS } from '@/utils/permissions';
import useBrandFeatures from '@/hooks/useBrandFeatures';
import useBulkSelection from '@/hooks/useBulkSelection';
import useBulkDeleteAction from '@/hooks/useBulkDeleteAction';
import { WalletSummaryModal } from '@/components/wallet/WalletSummary';
import SideDrawer from '@/components/ui/SideDrawer';
import CustomerPackages from '@/features/packages/components/CustomerPackages';
import { PACKAGE_FEATURE } from '@/features/packages/packageUtils';
import { toCoinNumber } from '@/utils/wallet';

const customerTypeOptions = [
    { value: 'all', label: 'All Types' },
    { value: 'business', label: 'Business' },
    { value: 'individual', label: 'Individual' },
];

export default function CustomersPage() {
    const router = useRouter();
    const [page, setPage] = useState(1);
    const searchParams = useSearchParams();
    // Deep link: /customers?search=<name|email|phone>
    const [search, setSearch] = useState(() => searchParams.get('search') || '');
    const debouncedSearch = useDebounce(search, 350);
    const [typeFilter, setTypeFilter] = useState('');
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [formMode, setFormMode] = useState('create'); // 'create' or 'edit'
    const [walletCustomer, setWalletCustomer] = useState(null);
    const [packagesCustomer, setPackagesCustomer] = useState(null);

    const { isOpen: isFormOpen, onOpen: onFormOpen, onOpenChange: onFormOpenChange, onClose: onFormClose } = useDisclosure();
    const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onOpenChange: onDeleteOpenChange, onClose: onDeleteClose } = useDisclosure();
    const { isOpen: isDetailOpen, onOpen: onDetailOpen, onOpenChange: onDetailOpenChange } = useDisclosure();
    const { isOpen: isWalletOpen, onOpen: onWalletOpen, onOpenChange: onWalletOpenChange } = useDisclosure();

    const [formData, setFormData] = useState({
        customer_type: 'individual',
        salutation: '',
        first_name: '',
        last_name: '',
        company_name: '',
        display_name: '',
        email: '',
        phone: '',
        mobile: '',
        age: '',
        gst_number: '',
        pan_number: '',
        billing_address: '',
        shipping_address: '',
        payment_terms: 'DUE_ON_RECEIPT',
        currency: 'INR',
        notes: '',
    });

    const authUser = useSelector((s) => s.auth.user);
    const canView = hasPermission(authUser, PERMISSIONS.CUSTOMER_VIEW_ANY);
    const canCreate = hasPermission(authUser, PERMISSIONS.CUSTOMER_CREATE);
    const canUpdate = hasPermission(authUser, PERMISSIONS.CUSTOMER_UPDATE);
    const canDelete = hasPermission(authUser, PERMISSIONS.CUSTOMER_DELETE);
    const canBook = hasPermission(authUser, PERMISSIONS.APPOINTMENT_CREATE);
    const { isOn } = useBrandFeatures();
    const canViewWallet = hasPermission(authUser, PERMISSIONS.COIN_WALLET_READ_ANY) && isOn('coins');
    const canViewInvoices = hasPermission(authUser, PERMISSIONS.INVOICE_VIEW_ANY);
    const canCreateInvoice = hasPermission(authUser, PERMISSIONS.INVOICE_CREATE);
    const canViewUsers = hasPermission(authUser, PERMISSIONS.USER_READ_ANY);
    const canViewAppointments = canReadAppointments(authUser);
    const canUsePackages = isOn(PACKAGE_FEATURE)
        && (hasPermission(authUser, PERMISSIONS.PAYMENT_RECORD_ANY) || hasPermission(authUser, PERMISSIONS.APPOINTMENT_CREATE));

    const { data, isLoading, isError, error, refetch } = useGetCustomersQuery({
        page,
        page_size: 20,
        search: debouncedSearch || undefined,
        customer_type: typeFilter || undefined,
    }, { skip: !canView });

    const [createCustomer, { isLoading: isCreating }] = useCreateCustomerMutation();
    const [updateCustomer, { isLoading: isUpdating }] = useUpdateCustomerMutation();
    const [deleteCustomer, { isLoading: isDeleting }] = useDeleteCustomerMutation();
    const [formErrors, setFormErrors] = useState({});

    const customers = data?.items || [];
    const totalPages = data?.total_pages || 1;
    const pageSize = 20;

    const {
        selectedIds,
        onSelectionChange,
        clearSelection,
        selectedCount,
        pageItems: pageCustomers,
    } = useBulkSelection(customers, 1, customers.length || pageSize);
    const {
        isBulkOpen,
        onBulkOpen,
        onBulkOpenChange,
        handleBulkConfirm,
        isBulkLoading,
    } = useBulkDeleteAction(useBulkDeleteCustomersMutation, 'customers');

    const resetForm = () => {
        setFormData({
            customer_type: 'individual',
            salutation: '',
            first_name: '',
            last_name: '',
            company_name: '',
            display_name: '',
            email: '',
            phone: '',
            mobile: '',
        age: '',
            gst_number: '',
            pan_number: '',
            billing_address: '',
            shipping_address: '',
            payment_terms: 'DUE_ON_RECEIPT',
            currency: 'INR',
            notes: '',
        });
        setFormErrors({});
    };

    const handleAddCustomer = () => {
        setFormMode('create');
        resetForm();
        setFormErrors({});
        onFormOpen();
    };

    const handleEditCustomer = (customer) => {
        setFormMode('edit');
        setFormErrors({});
        setSelectedCustomer(customer);
        setFormData({
            customer_type: customer.customer_type || 'individual',
            salutation: customer.salutation || '',
            first_name: customer.first_name || '',
            last_name: customer.last_name || '',
            company_name: customer.company_name || '',
            display_name: customer.display_name || '',
            email: customer.email || '',
            phone: customer.phone || '',
            mobile: customer.mobile || '',
            age: customer.age ?? '',
            gst_number: customer.gst_number || '',
            pan_number: customer.pan_number || '',
            billing_address: customer.billing_address || '',
            shipping_address: customer.shipping_address || '',
            payment_terms: customer.payment_terms || 'DUE_ON_RECEIPT',
            currency: customer.currency || 'INR',
            notes: customer.notes || '',
        });
        onFormOpen();
    };

    const handleViewCustomer = (customer) => {
        setSelectedCustomer(customer);
        onDetailOpen();
    };

    const handleDeleteClick = (customer) => {
        setSelectedCustomer(customer);
        onDeleteOpen();
    };

    const handleViewWallet = (customer) => {
        setWalletCustomer(customer);
        onWalletOpen();
    };

    const handleFormSubmit = async () => {
        const parsed = customerListModalSchema.safeParse({
            display_name: formData.display_name,
            email: formData.email || '',
            phone: formData.phone || '',
            mobile: formData.mobile || '',
        });
        if (!parsed.success) {
            const errors = {};
            parsed.error.issues.forEach((issue) => {
                const key = issue.path[0];
                if (key && !errors[key]) errors[key] = issue.message;
            });
            setFormErrors(errors);
            return;
        }
        setFormErrors({});

        try {
            // Helper to sanitize empty strings to null
            const sanitize = (val) => val && val.trim() !== '' ? val.trim() : null;

            const payload = {
                customer_type: formData.customer_type,
                display_name: formData.display_name.trim(),
                salutation: sanitize(formData.salutation),
                first_name: sanitize(formData.first_name),
                last_name: sanitize(formData.last_name),
                company_name: sanitize(formData.company_name),
                email: sanitize(formData.email),
                phone: sanitize(formData.phone),
                mobile: sanitize(formData.mobile),
                age: formData.age === '' ? null : Number(formData.age),
                billing_address_line1: sanitize(formData.billing_address), // Map textarea to line1
                shipping_address_line1: sanitize(formData.shipping_address), // Map textarea to line1
                // Map frontend names to backend names
                gstin: sanitize(formData.gst_number),
                pan: sanitize(formData.pan_number),
                // Fix Enum Case (Frontend uppercase -> Backend lowercase)
                payment_terms: (formData.payment_terms || 'DUE_ON_RECEIPT').toLowerCase(),
                currency: formData.currency || 'INR',
                        notes: sanitize(formData.notes),
            };

            if (formMode === 'create') {
                await createCustomer(payload).unwrap();
                toast.success('Customer created successfully');
            } else {
                await updateCustomer({ id: selectedCustomer.id, ...payload }).unwrap();
                toast.success('Customer updated successfully');
            }
            onFormClose();
            refetch();
        } catch (error) {
            toast.error(error.data?.detail || `Failed to ${formMode} customer`);
        }
    };

    const handleDeleteConfirm = async () => {
        if (!selectedCustomer) return;
        try {
            await deleteCustomer(selectedCustomer.id).unwrap();
            toast.success('Customer deleted successfully');
            onDeleteClose();
            refetch();
        } catch (error) {
            toast.error(error.data?.detail || 'Failed to delete customer');
        }
    };

    const columns = [
        {
            key: 'customer',
            label: 'Customer',
            render: (row) => (
                <div className="flex items-center gap-3">
                    <Avatar
                        name={row.display_name}
                        size="sm"
                        icon={row.customer_type === 'business' ? <Building className="w-4 h-4" /> : <User className="w-4 h-4" />}
                    />
                    <div>
                        <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleViewCustomer(row); }}
                            className="min-h-11 text-left font-medium text-primary-600 hover:underline underline-offset-2 sm:min-h-0"
                        >
                            {row.display_name}
                        </button>
                        {row.company_name && <p className="text-sm text-gray-500">{row.company_name}</p>}
                    </div>
                </div>
            ),
        },
        {
            key: 'contact',
            label: 'Contact',
            render: (row) => (
                <div className="text-sm">
                    {row.email && <p className="text-gray-600">{row.email}</p>}
                    {row.phone && <p className="text-gray-500">{row.phone}</p>}
                </div>
            ),
        },
        {
            key: 'type',
            label: 'Type',
            render: (row) => (
                <Chip
                    size="sm"
                    variant="flat"
                    startContent={row.customer_type === 'business' ? <Building className="w-3 h-3" /> : <User className="w-3 h-3" />}
                >
                    {row.customer_type === 'business' ? 'Business' : 'Individual'}
                </Chip>
            ),
        },
        canViewWallet && {
            key: 'coins',
            label: 'Coins',
            render: (row) => (
                <span className="inline-flex items-center gap-1 text-sm font-medium text-warning-700">
                    <Coins className="w-3.5 h-3.5" />
                    {toCoinNumber(row.coin_balance).toLocaleString('en-IN')}
                </span>
            ),
        },
    ].filter(Boolean);

    return (
        <ListPageLayout
            title="Customers"
            breadcrumbs={[
                { label: 'Customers' },
            ]}
            actions={
                canCreate && (
                    <Button color="primary" size="sm" className="min-h-11" startContent={<Plus className="w-4 h-4" />} onPress={handleAddCustomer}>
                        New Customer
                    </Button>
                )
            }
            toolbar={(
                <>
                    <SearchInput
                        value={search}
                        onChange={setSearch}
                        placeholder="Search customers..."
                        className="w-full sm:flex-1"
                    />
                    <div className="flex w-full sm:w-auto gap-2">
                        <Select
                            placeholder="Type"
                            selectedKeys={typeFilter ? [typeFilter] : ['all']}
                            onSelectionChange={(keys) => {
                                const value = Array.from(keys)[0] || 'all';
                                setTypeFilter(value === 'all' ? '' : value);
                            }}
                            className="min-w-0 flex-1 sm:flex-none sm:w-36"
                            size="sm"
                            classNames={{ trigger: 'bg-white' }}
                        >
                            {customerTypeOptions.map((option) => (
                                <SelectItem key={option.value} value={option.value} textValue={option.label}>
                                    {option.label}
                                </SelectItem>
                            ))}
                        </Select>
                        {(search || typeFilter) && (
                            <Button variant="flat" size="sm" className="min-h-11 shrink-0" onPress={() => { setSearch(''); setTypeFilter(''); }}>
                                Clear
                            </Button>
                        )}
                    </div>
                </>
            )}
        >
            {isError ? (
                <Alert
                    variant="danger"
                    title="Could not load customers"
                    message={typeof error?.data?.detail === 'string' ? error.data.detail : 'Please try again.'}
                />
            ) : null}

            {/* Results count */}
            <div className="text-sm text-gray-500">
                {data?.total || 0} customer{data?.total !== 1 ? 's' : ''}
            </div>

            <BulkActionBar
                count={selectedCount}
                onDelete={onBulkOpen}
                onClear={clearSelection}
                canDelete={canDelete}
            />

            {/* Table */}
            <ResponsiveTable
                columns={columns}
                data={pageCustomers}
                isLoading={isLoading}
                selectable={canDelete}
                selectedIds={selectedIds}
                onSelectionChange={onSelectionChange}
                emptyState={{
                    icon: 'users',
                    title: 'No customers found',
                    description: search || typeFilter ? 'Try adjusting your filters' : 'Add your first customer',
                    ...(search || typeFilter
                        ? { action: true, actionLabel: 'Clear filters', onAction: () => { setSearch(''); setTypeFilter(''); } }
                        : canCreate
                            ? { action: true, actionLabel: 'New Customer', onAction: handleAddCustomer }
                            : {}),
                }}
                actions={[
                    { label: 'View Details', icon: <Eye className="w-4 h-4" />, onClick: handleViewCustomer },
                    canBook && { label: 'Book appointment', icon: <Calendar className="w-4 h-4" />, onClick: (row) => router.push(bookingHref(row.id)) },
                    canUsePackages && { label: 'Packages and sittings', onClick: setPackagesCustomer },
                    canViewWallet && { label: 'Coin wallet', icon: <Coins className="w-4 h-4" />, onClick: handleViewWallet },
                    canUpdate && { label: 'Edit', icon: <Edit className="w-4 h-4" />, onClick: handleEditCustomer },
                    canDelete && { label: 'Delete', icon: <Trash2 className="w-4 h-4" />, onClick: handleDeleteClick, danger: true },
                ].filter(Boolean)}
                renderMobileCard={(customer, { actions }) => (
                    <CustomerMobileCard customer={customer} actions={actions} onClick={() => handleViewCustomer(customer)} />
                )}
            />

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="flex justify-center mt-4 max-w-full overflow-x-auto">
                    <Pagination
                        total={totalPages}
                        page={page}
                        onChange={setPage}
                        showControls
                        size="sm"
                    />
                </div>
            )}

            <SideDrawer
                isOpen={Boolean(packagesCustomer)}
                onOpenChange={(open) => !open && setPackagesCustomer(null)}
                title={packagesCustomer?.display_name || 'Packages'}
            >
                {packagesCustomer ? (
                    <CustomerPackages customerId={packagesCustomer.id} customerName={packagesCustomer.display_name} />
                ) : null}
            </SideDrawer>

            {/* Create/Edit Form Modal */}
            <FormModal
                isOpen={isFormOpen}
                onOpenChange={onFormOpenChange}
                onClose={onFormClose}
                onSubmit={handleFormSubmit}
                title={formMode === 'create' ? 'New Customer' : 'Edit Customer'}
                submitLabel={formMode === 'create' ? 'Create Customer' : 'Save Changes'}
                isLoading={isCreating || isUpdating}
                size="2xl"
            >
                <div className="space-y-6">
                    {/* Customer Type */}
                    <RadioGroup
                        label="Customer Type"
                        orientation="horizontal"
                        value={formData.customer_type}
                        onValueChange={(val) => setFormData({ ...formData, customer_type: val })}
                    >
                        <Radio value="business" description="Company or organization">
                            <Building className="w-4 h-4 inline mr-1" /> Business
                        </Radio>
                        <Radio value="individual" description="Individual person">
                            <User className="w-4 h-4 inline mr-1" /> Individual
                        </Radio>
                    </RadioGroup>

                    {/* Name fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <Select
                            label="Salutation"
                            labelPlacement="outside"
                            selectedKeys={formData.salutation ? [formData.salutation] : []}
                            onSelectionChange={(keys) => setFormData({ ...formData, salutation: Array.from(keys)[0] || '' })}
                        >
                            <SelectItem key="Mr.">Mr.</SelectItem>
                            <SelectItem key="Mrs.">Mrs.</SelectItem>
                            <SelectItem key="Ms.">Ms.</SelectItem>
                            <SelectItem key="Dr.">Dr.</SelectItem>
                        </Select>
                        <Input
                            label="First Name"
                            labelPlacement="outside"
                            value={formData.first_name}
                            onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                            className="col-span-1 sm:col-span-2"
                        />
                        <Input
                            label="Last Name"
                            labelPlacement="outside"
                            value={formData.last_name}
                            onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                        />
                    </div>

                    {formData.customer_type === 'business' && (
                        <Input
                            label="Company Name"
                            labelPlacement="outside"
                            value={formData.company_name}
                            onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                        />
                    )}

                    <Input
                        label="Display Name"
                        labelPlacement="outside"
                        placeholder="Name to display on invoices"
                        value={formData.display_name}
                        onChange={(e) => {
                            setFormData({ ...formData, display_name: e.target.value });
                            if (formErrors.display_name) {
                                setFormErrors((prev) => ({ ...prev, display_name: undefined }));
                            }
                        }}
                        isRequired
                        isInvalid={!!formErrors.display_name}
                        errorMessage={formErrors.display_name}
                        description="This name will appear on invoices and documents"
                    />

                    {/* Contact */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Input
                            label="Email"
                            labelPlacement="outside"
                            type="email"
                            value={formData.email}
                            onChange={(e) => {
                                setFormData({ ...formData, email: e.target.value });
                                if (formErrors.email) {
                                    setFormErrors((prev) => ({ ...prev, email: undefined }));
                                }
                            }}
                            isInvalid={!!formErrors.email}
                            errorMessage={formErrors.email}
                            description="Email, phone, or both — at least one is required."
                            startContent={<Mail className="w-4 h-4 text-gray-400" />}
                        />
                        <Input
                            label="Phone"
                            labelPlacement="outside"
                            type="tel"
                            value={formData.phone}
                            onChange={(e) => {
                                setFormData({ ...formData, phone: e.target.value });
                                if (formErrors.phone || formErrors.email) {
                                    setFormErrors((prev) => ({ ...prev, phone: undefined, email: undefined }));
                                }
                            }}
                            isInvalid={!!formErrors.phone}
                            errorMessage={formErrors.phone}
                            startContent={<Phone className="w-4 h-4 text-gray-400" />}
                        />
                        <Input
                            label="Age (years)"
                            labelPlacement="outside"
                            inputMode="numeric"
                            type="number"
                            min={0}
                            max={120}
                            step={1}
                            value={formData.age}
                            onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                        />
                    </div>

                    {/* Tax Info */}
                    {formData.customer_type === 'business' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <Input
                                label="GST Number"
                                labelPlacement="outside"
                                value={formData.gst_number}
                                onChange={(e) => setFormData({ ...formData, gst_number: e.target.value })}
                            />
                            <Input
                                label="PAN Number"
                                labelPlacement="outside"
                                value={formData.pan_number}
                                onChange={(e) => setFormData({ ...formData, pan_number: e.target.value })}
                            />
                        </div>
                    )}

                    {/* Address */}
                    <Textarea
                        label="Billing Address"
                        labelPlacement="outside"
                        value={formData.billing_address}
                        onChange={(e) => setFormData({ ...formData, billing_address: e.target.value })}
                        minRows={2}
                    />

                    <Textarea
                        label="Notes"
                        labelPlacement="outside"
                        value={formData.notes}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        minRows={2}
                    />
                </div>
            </FormModal>

            {/* Detail Modal */}
            <DetailModal
                isOpen={isDetailOpen}
                onOpenChange={onDetailOpenChange}
                title="Customer Details"
                actions={
                    <>
                    {canBook && selectedCustomer ? (
                        <Button variant="flat" className="w-full sm:w-auto" startContent={<Calendar className="w-4 h-4" />} onPress={() => router.push(bookingHref(selectedCustomer.id))}>
                            Book appointment
                        </Button>
                    ) : null}
                    {canUpdate ? (
                        <Button
                            color="primary"
                            startContent={<Edit className="w-4 h-4" />}
                            onPress={() => { onDetailOpenChange(false); handleEditCustomer(selectedCustomer); }}
                            className="w-full sm:w-auto"
                        >
                            Edit Customer
                        </Button>
                    ) : null}
                    </>
                }
            >
                {selectedCustomer && (
                    <div className="space-y-4">
                        <div className="flex items-center gap-3 sm:gap-4">
                            <Avatar
                                name={selectedCustomer.display_name}
                                size="lg"
                                icon={selectedCustomer.customer_type === 'business' ? <Building className="w-6 h-6" /> : <User className="w-6 h-6" />}
                            />
                            <div className="min-w-0">
                                <h3 className="text-lg font-semibold break-words">{selectedCustomer.display_name}</h3>
                                {selectedCustomer.company_name && (
                                    <p className="text-gray-500 break-words">{selectedCustomer.company_name}</p>
                                )}
                                <Chip size="sm" variant="flat" className="mt-1">
                                    {selectedCustomer.customer_type === 'business' ? 'Business' : 'Individual'}
                                </Chip>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <DetailRow label="Email" value={selectedCustomer.email} />
                            <DetailRow label="Phone" value={selectedCustomer.phone} />
                            <DetailRow label="GST Number" value={selectedCustomer.gst_number} />
                            <DetailRow label="PAN Number" value={selectedCustomer.pan_number} />
                        </div>

                        <DetailRow label="Billing Address" value={selectedCustomer.billing_address} />
                        <DetailRow label="Notes" value={selectedCustomer.notes} />

                        {(canViewInvoices || canCreateInvoice || canViewAppointments || (canViewUsers && selectedCustomer.user_id)) && (
                            <div className="rounded-lg bg-gray-50 p-3">
                                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Related</p>
                                <div className="flex flex-col gap-1">
                                    {canViewInvoices && (
                                        <EntityLink href={`/invoices?customer_id=${selectedCustomer.id}`} className="text-sm">Invoices</EntityLink>
                                    )}
                                    {canCreateInvoice && (
                                        <EntityLink href={`/invoices/new?customer_id=${selectedCustomer.id}`} className="text-sm">New invoice</EntityLink>
                                    )}
                                    {canViewAppointments && (selectedCustomer.user_id || selectedCustomer.email || selectedCustomer.phone) && (
                                        <EntityLink href={selectedCustomer.user_id ? `/appointments?patient_id=${selectedCustomer.user_id}` : `/appointments?q=${encodeURIComponent(selectedCustomer.email || selectedCustomer.phone)}`} className="text-sm">Appointments</EntityLink>
                                    )}
                                    {canViewUsers && selectedCustomer.user_id && (
                                        <EntityLink href={`/users/${selectedCustomer.user_id}`} className="text-sm">User account</EntityLink>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </DetailModal>

            {canViewWallet && (
                <WalletSummaryModal
                    isOpen={isWalletOpen}
                    onOpenChange={onWalletOpenChange}
                    userId={walletCustomer?.user_id}
                    customerName={walletCustomer?.display_name}
                />
            )}

            {/* Delete Confirmation Modal */}
            <ConfirmModal
                isOpen={isDeleteOpen}
                onOpenChange={onDeleteOpenChange}
                onConfirm={handleDeleteConfirm}
                title="Delete Customer"
                message={`Are you sure you want to delete "${selectedCustomer?.display_name}"? This action cannot be undone.`}
                confirmLabel="Delete"
                type="danger"
                isLoading={isDeleting}
            />

            <ConfirmModal
                isOpen={isBulkOpen}
                onClose={() => onBulkOpenChange(false)}
                onConfirm={() => handleBulkConfirm(selectedIds, clearSelection)}
                title={`Delete ${selectedCount} customers?`}
                message="Selected customers will be soft-deleted and hidden from listings."
                confirmLabel="Delete"
                type="danger"
                isLoading={isBulkLoading}
            />
        </ListPageLayout>
    );
}

// Detail Row
function DetailRow({ label, value }) {
    return (
        <div className="min-w-0">
            <span className="block text-sm text-gray-500 mb-1">{label}</span>
            <span className="text-gray-900 break-words">{value || 'N/A'}</span>
        </div>
    );
}

// Mobile Customer Card
function CustomerMobileCard({ customer, actions, onClick }) {
    return (
        <MobileCard onClick={onClick} actions={actions}>
            <MobileCard.Header>
                <Avatar
                    name={customer.display_name}
                    size="sm"
                    icon={customer.customer_type === 'business' ? <Building className="w-4 h-4" /> : <User className="w-4 h-4" />}
                />
                <div className="flex-1 min-w-0">
                    <MobileCard.Title>{customer.display_name}</MobileCard.Title>
                    <MobileCard.Subtitle>{customer.company_name || customer.email || 'No contact'}</MobileCard.Subtitle>
                </div>
                <Chip size="sm" variant="flat">
                    {customer.customer_type === 'business' ? 'Business' : 'Individual'}
                </Chip>
            </MobileCard.Header>
            <MobileCard.Meta>
                {customer.phone && <span className="text-gray-500">{customer.phone}</span>}
            </MobileCard.Meta>
        </MobileCard>
    );
}
