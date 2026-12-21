/**
 * Customer Selector Component
 * Autocomplete search with create modal
 */
'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
    Autocomplete,
    AutocompleteItem,
    Button,
    Modal,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    Input,
    Select,
    SelectItem,
    Textarea,
    Spinner,
    OptionImage,
} from '@/lib/heroui';
import { Search, Plus, User, Mail, Phone, MapPin, Building2 } from '@/lib/icons';
import { useDebounce } from '@/hooks/useDebounce';
import { toast } from 'react-hot-toast';
import { invoiceCustomerQuickSchema } from '@/lib/validation';
import { getApiErrorMessage } from '@/lib/apiErrors';
import {
    useGetIndiaStatesQuery,
    useGetIndiaCitiesQuery,
} from '@/redux/services/api';

export default function CustomerSelector({
    value = null,
    initialCustomer = null,
    onChange,
    onCustomerSelect,
    searchCustomers,
    createCustomer,
    isLoadingSearch = false,
    isLoadingCreate = false,
    readonly = false,
    showCreateButton = true,
    hideSelectedPreview = false,
    compact = false,
    placeholder = 'Search customer by name, email, or phone',
    isRequired = true,
    patientMode = false,
}) {
    const seedCustomer = value ?? initialCustomer;
    const [searchTerm, setSearchTerm] = useState(
        seedCustomer?.display_name || ''
    );
    const [customers, setCustomers] = useState([]);
    const [selectedCustomer, setSelectedCustomer] = useState(seedCustomer);
    const [selectedKey, setSelectedKey] = useState(
        seedCustomer?.id != null ? String(seedCustomer.id) : null
    );
    const didSeedFromInitial = useRef(false);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [createFieldErrors, setCreateFieldErrors] = useState({});
    const [searchStatus, setSearchStatus] = useState(null);
    const [newCustomer, setNewCustomer] = useState({
        display_name: '',
        email: '',
        phone: '',
        gender: '',
        age: '',
        city: '',
        address: '',
        billing_address_line1: '',
        billing_address_line2: '',
        billing_city: '',
        billing_state: '',
        billing_state_id: '',
        billing_city_id: '',
        billing_pincode: '',
        customer_type: 'individual',
    });

    const { data: indiaStates = [], isLoading: statesLoading } = useGetIndiaStatesQuery(
        undefined,
        { skip: !isCreateModalOpen }
    );
    const { data: indiaCities = [], isLoading: citiesLoading } = useGetIndiaCitiesQuery(
        { stateId: newCustomer.billing_state_id, limit: 2000 },
        { skip: !isCreateModalOpen || !newCustomer.billing_state_id }
    );

    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    const searchRequestId = useRef(0);

    // Parent selection is the source of truth; this component retains local state
    // only for search text and for callers that do not control `value`.
    /* eslint-disable react-hooks/set-state-in-effect -- Syncing a controlled Autocomplete selection into its required local state. */
    useEffect(() => {
        if (value == null) return;
        const nextKey = value.id != null ? String(value.id) : null;
        // Synchronizing an externally controlled selection into local autocomplete
        // state is intentional. It avoids stale labels after a customer is created.
        setSelectedKey(nextKey);
        setSelectedCustomer(value);
        setSearchTerm(value.display_name || '');
    }, [value]);

    useEffect(() => {
        if (value != null || !initialCustomer || didSeedFromInitial.current) return;
        didSeedFromInitial.current = true;
        const key = initialCustomer.id != null ? String(initialCustomer.id) : null;
        setSelectedKey(key);
        setSelectedCustomer(initialCustomer);
        setSearchTerm(initialCustomer.display_name || '');
    }, [initialCustomer, value]);
    /* eslint-enable react-hooks/set-state-in-effect */

    const listItems = useMemo(() => {
        const searchedCustomers = debouncedSearchTerm?.trim().length >= 2
            ? customers
            : [];
        if (!selectedCustomer?.id) return searchedCustomers;
        const sid = String(selectedCustomer.id);
        if (searchedCustomers.some((c) => String(c.id) === sid)) return searchedCustomers;
        return [selectedCustomer, ...searchedCustomers];
    }, [customers, debouncedSearchTerm, selectedCustomer]);

    // Search customers when debounced term changes
    useEffect(() => {
        const term = debouncedSearchTerm?.trim() || '';
        if (term.length < 2) {
            return undefined;
        }

        if (!searchCustomers) return undefined;

        const requestId = ++searchRequestId.current;

        const fetchCustomers = async () => {
            try {
                const results = await searchCustomers(term);
                if (searchRequestId.current !== requestId) return;
                setCustomers(Array.isArray(results) ? results : []);
                setSearchStatus({ term, empty: !results?.length });
            } catch (error) {
                if (searchRequestId.current !== requestId) return;
                console.error('Customer search error:', error);
                setCustomers([]);
                setSearchStatus({ term, error: true });
            }
        };

        fetchCustomers();
        return () => { searchRequestId.current += 1; };
    }, [debouncedSearchTerm, searchCustomers]);

    const resolveSelectionKey = (key) => {
        if (key == null || key === '') return null;
        if (typeof key === 'string' || typeof key === 'number') return String(key);
        if (key instanceof Set) {
            const first = key.values().next().value;
            return first != null ? String(first) : null;
        }
        return String(key);
    };

    const handleInputChange = useCallback(
        (term) => {
            setSearchTerm(term);
            const label = (selectedCustomer?.display_name || '').trim();
            if (term.trim() !== label) {
                setSelectedKey(null);
            }
        },
        [selectedCustomer?.display_name]
    );

    const handleSelectionChange = (key) => {
        const id = resolveSelectionKey(key);
        if (!id) return;

        const customer = listItems.find((c) => String(c.id) === id);
        if (!customer) return;

        setSelectedKey(id);
        setSelectedCustomer(customer);
        setSearchTerm(customer.display_name || '');
        onChange?.(customer);
        onCustomerSelect?.(customer);
    };

    const handleCreateCustomer = async () => {
        const parsed = invoiceCustomerQuickSchema.safeParse(newCustomer);
        const errors = {};
        if (!parsed.success) {
            parsed.error.issues.forEach((issue) => {
                const key = issue.path[0];
                if (key && !errors[key]) errors[key] = issue.message;
            });
        }
        if (Object.keys(errors).length) {
            setCreateFieldErrors(errors);
            return;
        }
        setCreateFieldErrors({});

        try {
            const data = parsed.data;
            const customerData = {
                display_name: data.display_name.trim(),
                customer_type: data.customer_type,
            };

            if (data.email?.trim()) customerData.email = data.email.trim();
            if (data.phone?.trim()) customerData.phone = data.phone.trim();
            if (data.gender) customerData.gender = data.gender;
            if (data.age != null) customerData.age = data.age;
            if (data.city?.trim()) {
                customerData.city = data.city.trim();
            } else if (data.billing_city?.trim()) {
                customerData.city = data.billing_city.trim();
            }
            if (data.address?.trim()) customerData.address = data.address.trim();
            if (data.billing_address_line1?.trim()) {
                customerData.billing_address_line1 = data.billing_address_line1.trim();
            }
            if (data.billing_address_line2?.trim()) {
                customerData.billing_address_line2 = data.billing_address_line2.trim();
            }
            if (data.billing_city?.trim()) customerData.billing_city = data.billing_city.trim();
            if (data.billing_state?.trim()) customerData.billing_state = data.billing_state.trim();
            if (data.billing_state_id) customerData.billing_state_id = data.billing_state_id;
            if (data.billing_city_id) customerData.billing_city_id = data.billing_city_id;
            if (data.billing_state_id) customerData.state_id = data.billing_state_id;
            if (data.billing_city_id) customerData.city_id = data.billing_city_id;
            if (data.billing_pincode?.trim()) {
                customerData.billing_pincode = data.billing_pincode.trim();
            }

            const created = await createCustomer(customerData);
            toast.success(patientMode ? 'Patient created successfully' : 'Customer created successfully');
            const row = created?.id != null ? created : null;
            if (row) {
                setSelectedKey(String(row.id));
                setSelectedCustomer(row);
                setSearchTerm(row.display_name || '');
                setCustomers((prev) => {
                    const sid = String(row.id);
                    if (prev.some((c) => String(c.id) === sid)) return prev;
                    return [row, ...prev];
                });
            }
            onChange?.(created);
            onCustomerSelect?.(created);
            setIsCreateModalOpen(false);
            setCreateFieldErrors({});
            // Reset form
            setNewCustomer({
                display_name: '',
                email: '',
                phone: '',
                gender: '',
                age: '',
                city: '',
                address: '',
                billing_address_line1: '',
                billing_address_line2: '',
                billing_city: '',
                billing_state: '',
                billing_state_id: '',
                billing_city_id: '',
                billing_pincode: '',
                customer_type: 'individual',
            });
        } catch (error) {
            console.error('Create customer error:', error);
            const errorMessage = getApiErrorMessage(error, 'Failed to create customer');
            toast.error(errorMessage);
        }
    };

    const customerTypes = [
        { key: 'individual', label: 'Individual' },
        { key: 'business', label: 'Business' },
    ];

    return (
        <>
            <div className={compact ? 'space-y-0' : 'space-y-2'}>
                {/* Customer Search */}
                {!readonly ? (
                    <div className="flex flex-col gap-2 items-stretch sm:flex-row sm:items-end">
                        <Autocomplete
                            label={patientMode ? 'Find patient' : compact ? 'Find customer' : undefined}
                            labelPlacement="outside"
                            size={compact ? 'sm' : 'md'}
                            placeholder={placeholder}
                            startContent={<Search className="w-4 h-4 text-gray-400" />}
                            inputValue={searchTerm}
                            onInputChange={handleInputChange}
                            selectedKey={selectedKey}
                            onSelectionChange={handleSelectionChange}
                            isLoading={isLoadingSearch}
                            items={listItems}
                            isRequired={isRequired}
                            classNames={{
                                base: 'flex-1',
                            }}
                        >
                            {(customer) => (
                                <AutocompleteItem
                                    key={String(customer.id)}
                                    textValue={customer.display_name || ''}
                                >
                                    <div className="flex flex-col gap-1">
                                        <div className="flex items-center gap-2">
                                            <OptionImage src={customer.picture} name={customer.display_name} className="size-6" />
                                            <span className="min-w-0 truncate font-medium">{customer.display_name}</span>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                                            {customer.email && (
                                                <div className="flex min-w-0 items-center gap-1 break-all">
                                                    <Mail className="w-3 h-3 shrink-0" />
                                                    {customer.email}
                                                </div>
                                            )}
                                            {customer.phone && (
                                                <div className="flex items-center gap-1">
                                                    <Phone className="w-3 h-3" />
                                                    {customer.phone}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </AutocompleteItem>
                            )}
                        </Autocomplete>

                        {showCreateButton && (
                            <Button
                                type="button"
                                color="primary"
                                variant="flat"
                                size={compact ? 'sm' : 'md'}
                                startContent={<Plus className="w-4 h-4" />}
                                onPress={() => {
                                    setCreateFieldErrors({});
                                    const term = searchTerm.trim();
                                    if (!selectedCustomer && term) {
                                        setNewCustomer((prev) => ({
                                            ...prev,
                                            display_name: term.includes('@') ? '' : term,
                                            email: term.includes('@') ? term : '',
                                        }));
                                    }
                                    setIsCreateModalOpen(true);
                                }}
                                className="min-h-11 shrink-0 sm:min-h-0"
                            >
                                {patientMode ? 'New patient' : 'New'}
                            </Button>
                        )}
                    </div>
                ) : (
                    <div className="p-3 sm:p-4 bg-gray-50 rounded-lg border border-gray-200">
                        <div className="flex items-start gap-3">
                            <OptionImage src={selectedCustomer?.picture} name={selectedCustomer?.display_name} className="size-10" />
                            <div>
                                <p className="font-semibold text-gray-900">{selectedCustomer?.display_name}</p>
                                {selectedCustomer?.email && (
                                    <p className="text-sm text-gray-600 flex items-center gap-1 mt-1">
                                        <Mail className="w-3 h-3" />
                                        {selectedCustomer.email}
                                    </p>
                                )}
                                {selectedCustomer?.phone && (
                                    <p className="text-sm text-gray-600 flex items-center gap-1 mt-1">
                                        <Phone className="w-3 h-3" />
                                        {selectedCustomer.phone}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {!readonly && !isLoadingSearch && searchStatus?.term === searchTerm.trim() && (
                    <p role={searchStatus.error ? 'alert' : 'status'} className="text-xs text-gray-500">
                        {searchStatus.error
                            ? 'Search failed. Change the search text to try again.'
                            : searchStatus.empty
                                ? `No ${patientMode ? 'patients' : 'customers'} found.${showCreateButton ? ' Use New to create one.' : ''}`
                                : ''}
                    </p>
                )}

                {/* Selected Customer Details — hidden when billing fields show same data */}
                {selectedCustomer && !readonly && !hideSelectedPreview && (
                    <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-blue-800">
                            <span className="font-semibold text-blue-900">
                                {selectedCustomer.display_name}
                            </span>
                            {selectedCustomer.email && (
                                <span className="flex items-center gap-1">
                                    <Mail className="w-3 h-3" />
                                    {selectedCustomer.email}
                                </span>
                            )}
                            {selectedCustomer.phone && (
                                <span className="flex items-center gap-1">
                                    <Phone className="w-3 h-3" />
                                    {selectedCustomer.phone}
                                </span>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Create Customer Modal */}
            <Modal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                size="2xl"
                scrollBehavior="inside"
            >
                <ModalContent>
                    <ModalHeader>
                        <div className="flex items-center gap-2">
                            <Plus className="w-5 h-5" />
                            <span>{patientMode ? 'Create New Patient' : 'Create New Customer'}</span>
                        </div>
                    </ModalHeader>
                    <ModalBody>
                        <div className="space-y-4">
                            {/* Customer Type */}
                            {!patientMode && <Select
                                label="Customer Type"
                                selectedKeys={[newCustomer.customer_type]}
                                onChange={(e) =>
                                    setNewCustomer({ ...newCustomer, customer_type: e.target.value })
                                }
                                startContent={
                                    newCustomer.customer_type === 'business' ? (
                                        <Building2 className="w-4 h-4" />
                                    ) : (
                                        <User className="w-4 h-4" />
                                    )
                                }
                            >
                                {customerTypes.map((type) => (
                                    <SelectItem key={type.key} value={type.key}>
                                        {type.label}
                                    </SelectItem>
                                ))}
                            </Select>}

                            {/* Name */}
                            <Input
                                label={newCustomer.customer_type === 'business' ? 'Company Name' : 'Full Name'}
                                placeholder="Enter name"
                                value={newCustomer.display_name}
                                onChange={(e) => {
                                    setNewCustomer({ ...newCustomer, display_name: e.target.value });
                                    if (createFieldErrors.display_name) {
                                        setCreateFieldErrors((prev) => ({ ...prev, display_name: undefined }));
                                    }
                                }}
                                startContent={<User className="w-4 h-4" />}
                                isRequired
                                isInvalid={!!createFieldErrors.display_name}
                                errorMessage={createFieldErrors.display_name}
                            />

                            {/* Email */}
                            <Input
                                type="email"
                                label="Email"
                                placeholder="customer@example.com"
                                description="Email, phone, or both — at least one is required."
                                value={newCustomer.email}
                                onChange={(e) => {
                                    setNewCustomer({ ...newCustomer, email: e.target.value });
                                    if (createFieldErrors.email || createFieldErrors.phone) {
                                        setCreateFieldErrors((prev) => ({ ...prev, email: undefined, phone: undefined }));
                                    }
                                }}
                                startContent={<Mail className="w-4 h-4" />}
                                isInvalid={!!createFieldErrors.email}
                                errorMessage={createFieldErrors.email}
                            />

                            {/* Phone */}
                            <Input
                                type="tel"
                                label="Phone"
                                placeholder="+91 XXXXX XXXXX"
                                value={newCustomer.phone}
                                onChange={(e) => {
                                    setNewCustomer({ ...newCustomer, phone: e.target.value });
                                    if (createFieldErrors.phone || createFieldErrors.email) {
                                        setCreateFieldErrors((prev) => ({ ...prev, phone: undefined, email: undefined }));
                                    }
                                }}
                                startContent={<Phone className="w-4 h-4" />}
                                isInvalid={!!createFieldErrors.phone}
                                errorMessage={createFieldErrors.phone}
                            />

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <Select
                                    label="Gender"
                                    placeholder="Select gender"
                                    selectedKeys={
                                        newCustomer.gender ? [newCustomer.gender] : []
                                    }
                                    onSelectionChange={(keys) => {
                                        const selected = Array.from(keys)[0];
                                        setNewCustomer({
                                            ...newCustomer,
                                            gender: selected ? String(selected) : '',
                                        });
                                    }}
                                >
                                    <SelectItem key="female" value="female">Female</SelectItem>
                                    <SelectItem key="male" value="male">Male</SelectItem>
                                    <SelectItem key="other" value="other">Other</SelectItem>
                                    <SelectItem key="prefer_not_to_say" value="prefer_not_to_say">
                                        Prefer not to say
                                    </SelectItem>
                                </Select>
                                <Input
                                    type="number"
                                    label="Age (years)"
                                    min={0}
                                    max={120}
                                    step={1}
                                    value={newCustomer.age}
                                    onChange={(e) =>
                                        setNewCustomer({ ...newCustomer, age: e.target.value })
                                    }
                                />
                            </div>

                            {/* Billing Address */}
                            {!patientMode && <Input
                                label="Address Line 1"
                                placeholder="Street address"
                                value={newCustomer.billing_address_line1}
                                onChange={(e) =>
                                    setNewCustomer({ ...newCustomer, billing_address_line1: e.target.value })
                                }
                                startContent={<MapPin className="w-4 h-4" />}
                            />}

                            {!patientMode && <Input
                                label="Address Line 2"
                                placeholder="Apartment, suite, etc. (optional)"
                                value={newCustomer.billing_address_line2}
                                onChange={(e) =>
                                    setNewCustomer({ ...newCustomer, billing_address_line2: e.target.value })
                                }
                            />}

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <Select
                                    label="State / UT"
                                    placeholder={statesLoading ? 'Loading…' : 'Select state'}
                                    selectedKeys={
                                        newCustomer.billing_state_id
                                            ? [String(newCustomer.billing_state_id)]
                                            : []
                                    }
                                    onSelectionChange={(keys) => {
                                        const selected = Array.from(keys)[0];
                                        const stateId = selected ? String(selected) : '';
                                        const match = indiaStates.find(
                                            (s) => String(s.id) === stateId
                                        );
                                        setNewCustomer({
                                            ...newCustomer,
                                            billing_state_id: stateId,
                                            billing_state: match?.name || '',
                                            billing_city_id: '',
                                            billing_city: '',
                                        });
                                    }}
                                    isDisabled={statesLoading}
                                >
                                    {indiaStates.map((state) => (
                                        <SelectItem key={String(state.id)} value={String(state.id)} textValue={state.name}>
                                            {state.name}
                                        </SelectItem>
                                    ))}
                                </Select>
                                <Select
                                    label="City"
                                    placeholder={
                                        !newCustomer.billing_state_id
                                            ? 'Select state first'
                                            : citiesLoading
                                                ? 'Loading…'
                                                : 'Select city'
                                    }
                                    selectedKeys={
                                        newCustomer.billing_city_id
                                            ? [String(newCustomer.billing_city_id)]
                                            : []
                                    }
                                    onSelectionChange={(keys) => {
                                        const selected = Array.from(keys)[0];
                                        const cityId = selected ? String(selected) : '';
                                        const match = indiaCities.find(
                                            (c) => String(c.id) === cityId
                                        );
                                        setNewCustomer({
                                            ...newCustomer,
                                            billing_city_id: cityId,
                                            billing_city: match?.name || '',
                                        });
                                    }}
                                    isDisabled={!newCustomer.billing_state_id || citiesLoading}
                                >
                                    {indiaCities.map((city) => (
                                        <SelectItem key={String(city.id)} value={String(city.id)} textValue={city.name}>
                                            {city.name}
                                        </SelectItem>
                                    ))}
                                </Select>
                            </div>

                            {!patientMode && <Input
                                label="Pincode"
                                placeholder="123456"
                                value={newCustomer.billing_pincode}
                                onChange={(e) =>
                                    setNewCustomer({ ...newCustomer, billing_pincode: e.target.value })
                                }
                            />}

                            <Input
                                label="Residential Address"
                                placeholder="Optional patient address"
                                value={newCustomer.address}
                                onChange={(e) =>
                                    setNewCustomer({ ...newCustomer, address: e.target.value })
                                }
                                startContent={<MapPin className="w-4 h-4" />}
                            />
                        </div>
                    </ModalBody>
                    <ModalFooter>
                        <Button type="button" variant="light" className="min-h-11" onPress={() => setIsCreateModalOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            color="primary"
                            className="min-h-11"
                            onPress={handleCreateCustomer}
                            isLoading={isLoadingCreate}
                            isDisabled={isLoadingCreate}
                        >
                            {patientMode ? 'Create Patient' : 'Create Customer'}
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </>
    );
}
