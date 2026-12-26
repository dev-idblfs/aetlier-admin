/** Sell a package at the desk: pick it, say how it was paid, record the sale in full. */

'use client';

import { useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input, SearchableSelect, Select, SelectItem } from '@/lib/heroui';
import SideDrawer from '@/components/ui/SideDrawer';
import CustomerSelector from '@/components/invoice/CustomerSelector';
import { CreateNewButton } from '@/features/quick-create/QuickCreate';
import {
    useCreateCustomerMutation,
    useGetPackagesQuery,
    useLazySearchCustomersQuery,
    useSellPackageMutation,
} from '@/redux/services/api';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { useSelector } from 'react-redux';
import { getApiErrorMessage } from '@/lib/apiErrors';
import { describeServices, formatInr } from '../packageUtils';

// Desk sales are recorded as offline payments; the API refuses other methods.
const METHODS = [
    { value: 'cash', label: 'Cash' },
    { value: 'offline_upi', label: 'UPI' },
    { value: 'bank_transfer', label: 'Bank transfer' },
];

// crypto.randomUUID is undefined on non-secure (plain http) origins.
const newKey = () =>
    globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function SellContent({ customerId: fixedCustomerId, customerName: fixedCustomerName, initialPackage, attempts, onClose, onSold }) {
    const authUser = useSelector((s) => s.auth.user);
    const [customer, setCustomer] = useState(null);
    const [added, setAdded] = useState(null); // package created from this drawer
    const [searchCustomers, { isFetching: searching }] = useLazySearchCustomersQuery();
    const [createCustomer, { isLoading: creatingCustomer }] = useCreateCustomerMutation();
    const customerId = fixedCustomerId || customer?.id;
    const customerName = fixedCustomerName || customer?.display_name;
    const [packageId, setPackageId] = useState(initialPackage?.id || '');
    const [method, setMethod] = useState('cash');
    const [reference, setReference] = useState('');
    const { data, isLoading: loadingList } = useGetPackagesQuery({ is_active: true, is_template: true, size: 100 });
    const [sellPackage, { isLoading }] = useSellPackageMutation();

    const packages = useMemo(() => {
        const list = data?.packages || [];
        // A just-created one-off may not be listed (not yet refetched, or hidden from this user).
        const extra = [added, initialPackage].filter((pkg) => pkg && !list.some((p) => p.id === pkg.id));
        return [...extra, ...list];
    }, [data, initialPackage, added]);
    const items = useMemo(
        () => packages.map((p) => ({
            id: p.id,
            label: p.name,
            description: `${formatInr(p.final_price)} · ${describeServices(p.services)}`,
        })),
        [packages],
    );
    const selected = packages.find((p) => p.id === packageId);

    const sell = async () => {
        const body = {
            customer_id: customerId,
            package_id: packageId,
            method,
            reference: reference.trim() || undefined,
        };
        // A retry of an unconfirmed sale reuses its key, even after the drawer was closed.
        const signature = `${customerId}:${packageId}:${method}`;
        const idempotencyKey = attempts.current.get(signature) || newKey();
        attempts.current.set(signature, idempotencyKey);
        try {
            const sale = await sellPackage({ ...body, idempotencyKey }).unwrap();
            attempts.current.delete(signature);
            toast.success(`Sold — order ${sale.order_number}`);
            onClose();
            onSold?.(sale, customerId);
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Failed to sell package'));
        }
    };

    return (
        <SideDrawer
            isOpen
            onOpenChange={(open) => !open && onClose()}
            title={customerName ? `Sell package to ${customerName}` : 'Sell package'}
            footer={(
                <>
                    <Button variant="flat" type="button" onPress={onClose}>Cancel</Button>
                    <Button color="primary" type="button" isDisabled={!selected || !customerId} isLoading={isLoading} onPress={sell}>
                        {selected ? `Record ${formatInr(selected.final_price)} and sell` : 'Record payment and sell'}
                    </Button>
                </>
            )}
        >
            <div className="space-y-4">
                {fixedCustomerId ? null : customer ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-primary-200 bg-primary-50/40 px-3 py-2">
                        <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{customer.display_name}</p>
                            <p className="truncate text-xs text-gray-500">{[customer.email, customer.phone].filter(Boolean).join(' · ')}</p>
                        </div>
                        <Button size="sm" variant="light" type="button" onPress={() => setCustomer(null)}>Change</Button>
                    </div>
                ) : (
                    <CustomerSelector
                        onCustomerSelect={setCustomer}
                        searchCustomers={(q) => searchCustomers({ q, limit: 10 }).unwrap()}
                        createCustomer={(body) => createCustomer(body).unwrap()}
                        isLoadingSearch={searching}
                        isLoadingCreate={creatingCustomer}
                        showCreateButton={hasPermission(authUser, PERMISSIONS.CUSTOMER_CREATE)}
                        hideSelectedPreview
                        patientMode
                        placeholder="Search customer by name, email, or phone"
                    />
                )}
                <SearchableSelect
                    label="Package"
                    placeholder={loadingList ? 'Loading…' : 'Search package'}
                    items={items}
                    selectedKey={packageId}
                    onSelectionChange={(key) => setPackageId(key || '')}
                    emptyLabel="No active packages"
                    isRequired
                />
                <CreateNewButton type="package" onCreated={(pkg) => { setAdded(pkg); setPackageId(pkg.id); }} />
                {selected ? (
                    <div className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm">
                        <p className="text-gray-700">{describeServices(selected.services)}</p>
                        <p className="mt-1 text-xs text-gray-500">
                            {selected.valid_for_days ? `Valid for ${selected.valid_for_days} days` : 'No expiry'}
                        </p>
                    </div>
                ) : null}
                <Select
                    label="Paid by"
                    selectedKeys={[method]}
                    onSelectionChange={(keys) => setMethod(Array.from(keys)[0] || 'cash')}
                >
                    {METHODS.map((m) => <SelectItem key={m.value}>{m.label}</SelectItem>)}
                </Select>
                <Input label="Payment reference (optional)" value={reference} onValueChange={setReference} maxLength={100} />
                <p className="text-xs text-gray-500">The full amount must be received; sittings are granted on payment.</p>
            </div>
        </SideDrawer>
    );
}

export default function SellPackageDrawer({ isOpen, ...props }) {
    return isOpen ? <SellContent {...props} /> : null;
}
