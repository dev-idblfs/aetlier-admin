/**
 * Line Items editor
 * - Searchable service picker (fills description + price).
 * - Numeric fields keep the raw text while typing (so they can be cleared and
 *   retyped) and are normalized on blur; the Zod schema coerces on submit.
 * - Layout follows the space it is given (container query), not the viewport:
 *   a compact grid when ≥ 36rem wide, stacked cards otherwise. Works the same
 *   inside a sidebar layout on iPad, a phone, or a wide desktop.
 */
'use client';

import { useMemo, useCallback, memo, useState } from 'react';
import { Input, Button, SearchableSelect } from '@/lib/heroui';
import { Plus, Trash2 } from '@/lib/icons';
import { calculateLineItemTotal, calculateLineItemTax } from '@/utils/invoice/calculations';
import { cn } from '@/utils/cn';
import { serviceOptions as serviceOptionsFrom } from '@/utils/pickerOptions';

const NUMERIC_FIELDS = new Set(['quantity', 'unit_price', 'tax_rate']);

const GRID_COLS = 'grid-cols-[minmax(0,1fr)_4.5rem_7rem_5rem_6.5rem_2.75rem]';
const GRID_COLS_NO_TAX = 'grid-cols-[minmax(0,1fr)_4.5rem_7rem_6.5rem_2.75rem]';
const GRID_COLS_READONLY = 'grid-cols-[minmax(0,1fr)_4.5rem_7rem_5rem_6.5rem]';

const formatMoney = (value) => `₹${(Number(value) || 0).toFixed(2)}`;

/** crypto.randomUUID is undefined on non-secure (plain http) origins. */
function newRowId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    return `row-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function resolveServiceDisplayName(item, services = []) {
    if (item.service_name) return item.service_name;
    const matched = (Array.isArray(services) ? services : []).find(
        (s) => item.service_id && String(s?.id) === String(item.service_id)
    );
    return matched?.name || null;
}

function normalizeNumber(field, raw) {
    const n = Number(raw);
    if (field === 'quantity') return Number.isFinite(n) && n >= 1 ? n : 1;
    if (field === 'tax_rate') return Number.isFinite(n) ? Math.min(Math.max(n, 0), 100) : 0;
    return Number.isFinite(n) && n >= 0 ? n : 0;
}

/** Stored server total is authoritative only when the row cannot be edited. */
function lineTotal(item, readonly) {
    if (readonly && item.line_total != null && item.line_total !== '') return Number(item.line_total) || 0;
    return calculateLineItemTotal(item) + calculateLineItemTax(item);
}

function LineItemsTable({
    items: itemsProp = [],
    onChange,
    services = [],
    isLoadingServices = false,
    readonly = false,
    showTax = true,
    compact = false,
    defaultTaxRate = 0,
}) {
    const items = useMemo(() => (Array.isArray(itemsProp) ? itemsProp.filter(Boolean) : []), [itemsProp]);
    const [tableError, setTableError] = useState('');

    const serviceOptions = useMemo(() => serviceOptionsFrom(services), [services]);

    const handleAddItem = useCallback(() => {
        setTableError('');
        onChange([
            ...items,
            {
                id: newRowId(),
                service_id: null,
                description: '',
                quantity: 1,
                unit_price: 0,
                tax_rate: Number(defaultTaxRate) || 0,
            },
        ]);
    }, [items, onChange, defaultTaxRate]);

    const handleRemoveItem = useCallback((index) => {
        if (items.length === 1) {
            setTableError('At least one line item is required');
            return;
        }
        setTableError('');
        onChange(items.filter((_, i) => i !== index));
    }, [items, onChange]);

    const handleItemChange = useCallback((index, field, value) => {
        const updated = [...items];
        updated[index] = { ...updated[index], [field]: value };

        if (field === 'service_id' && value) {
            const service = (Array.isArray(services) ? services : []).find((s) => String(s?.id) === String(value));
            if (service) {
                updated[index] = {
                    ...updated[index],
                    service_name: service.name,
                    description: service.name,
                    unit_price: parseFloat(service.price) || 0,
                };
            }
        }

        onChange(updated);
    }, [items, services, onChange]);

    const handleNumberBlur = useCallback((index, field) => {
        const current = items[index]?.[field];
        const normalized = normalizeNumber(field, current);
        if (current !== normalized) handleItemChange(index, field, normalized);
    }, [items, handleItemChange]);

    const numberInput = (item, index, field, extra) => (
        <Input
            type="number"
            inputMode="decimal"
            size="sm"
            aria-label={extra.label}
            value={item[field] == null ? '' : String(item[field])}
            onValueChange={(value) => handleItemChange(index, field, value)}
            onBlur={() => handleNumberBlur(index, field)}
            min={extra.min}
            max={extra.max}
            step={extra.step}
            startContent={extra.start}
            endContent={extra.end}
        />
    );

    const qtyInput = (item, index) => numberInput(item, index, 'quantity', { label: 'Quantity', min: '1', step: '1' });
    const priceInput = (item, index) => numberInput(item, index, 'unit_price', { label: 'Unit price', min: '0', step: '0.01', start: '₹' });
    const taxInput = (item, index) => numberInput(item, index, 'tax_rate', { label: 'Tax %', min: '0', max: '100', step: '0.01', end: '%' });

    const itemCell = (item, index) => {
        if (readonly) {
            const serviceName = resolveServiceDisplayName(item, services);
            return (
                <div className="min-w-0">
                    <p className="text-sm text-gray-900 break-words">{item.description || serviceName || '—'}</p>
                    {serviceName && serviceName !== item.description && (
                        <p className="text-xs text-gray-500 truncate">{serviceName}</p>
                    )}
                </div>
            );
        }
        return (
            <div className="flex min-w-0 flex-col gap-1.5">
                <SearchableSelect
                    aria-label="Service"
                    placeholder={isLoadingServices ? 'Loading services…' : 'Search service (optional)'}
                    items={serviceOptions}
                    selectedKey={item.service_id}
                    onSelectionChange={(key) => key && handleItemChange(index, 'service_id', key)}
                    isDisabled={isLoadingServices}
                    withImages
                />
                <Input
                    size="sm"
                    aria-label="Description"
                    value={item.description ?? ''}
                    onValueChange={(value) => handleItemChange(index, 'description', value)}
                    placeholder="Description (shown on invoice)"
                    isRequired
                />
            </div>
        );
    };

    const removeButton = (index) => (
        <Button
            isIconOnly
            size="sm"
            variant="light"
            color="danger"
            aria-label={`Remove item ${index + 1}`}
            onPress={() => handleRemoveItem(index)}
            isDisabled={items.length === 1}
            className="min-h-11 min-w-11"
        >
            <Trash2 className="w-4 h-4" />
        </Button>
    );

    const gridCols = readonly ? GRID_COLS_READONLY : showTax ? GRID_COLS : GRID_COLS_NO_TAX;
    const readonlyNumber = (value, prefix = '', suffix = '') => (
        <span className="text-sm text-gray-800 tabular-nums">{prefix}{value}{suffix}</span>
    );

    const emptyState = (
        <div className="text-center py-6 text-gray-500 border border-dashed border-gray-200 rounded-lg">
            <p className="text-sm">No items added yet</p>
        </div>
    );

    return (
        <div className={cn('@container', compact ? 'space-y-2' : 'space-y-4')}>
            {/* Narrow container: stacked cards */}
            <div className={cn('@xl:hidden', compact ? 'space-y-2' : 'space-y-3')}>
                {items.length === 0 && emptyState}
                {items.map((item, index) => (
                    <div key={item.id || index} className="bg-white border border-gray-200 rounded-lg p-3 shadow-sm">
                        <div className="flex items-start gap-2">
                            <span className="mt-3 text-xs font-semibold text-gray-400 tabular-nums">{index + 1}.</span>
                            <div className="min-w-0 flex-1">{itemCell(item, index)}</div>
                            {!readonly && removeButton(index)}
                        </div>
                        <div className={cn('mt-3 grid gap-2', showTax ? 'grid-cols-2 min-[420px]:grid-cols-3' : 'grid-cols-2')}>
                            <div className="flex min-w-0 flex-col gap-1">
                                <span className="text-xs font-medium text-gray-600">Qty</span>
                                {readonly ? readonlyNumber(item.quantity) : qtyInput(item, index)}
                            </div>
                            <div className="flex min-w-0 flex-col gap-1">
                                <span className="text-xs font-medium text-gray-600">Unit price</span>
                                {readonly ? readonlyNumber(item.unit_price, '₹') : priceInput(item, index)}
                            </div>
                            {showTax && (
                                <div className="flex min-w-0 flex-col gap-1">
                                    <span className="text-xs font-medium text-gray-600">Tax</span>
                                    {readonly ? readonlyNumber(item.tax_rate, '', '%') : taxInput(item, index)}
                                </div>
                            )}
                        </div>
                        <div className="mt-2 flex items-center justify-between border-t border-gray-100 pt-2">
                            <span className="text-xs font-medium text-gray-600">Line total</span>
                            <span className="text-sm font-semibold text-gray-900 tabular-nums">{formatMoney(lineTotal(item, readonly))}</span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Wide container: compact grid */}
            <div className="hidden @xl:block border border-gray-200 rounded-lg" role="table" aria-label="Invoice line items">
                <div
                    role="row"
                    className={cn('grid gap-2 items-center bg-gray-50 border-b border-gray-200 px-3 py-2 rounded-t-lg text-xs font-semibold text-gray-700', gridCols)}
                >
                    <span role="columnheader">Item</span>
                    <span role="columnheader">Qty</span>
                    <span role="columnheader">Price</span>
                    {(showTax || readonly) && <span role="columnheader">Tax</span>}
                    <span role="columnheader" className="text-right">Total</span>
                    {!readonly && <span role="columnheader" className="sr-only">Actions</span>}
                </div>
                {items.length === 0 && <div className="p-3">{emptyState}</div>}
                {items.map((item, index) => (
                    <div
                        key={item.id || index}
                        role="row"
                        className={cn(
                            'grid gap-2 px-3 border-b border-gray-100 last:border-b-0',
                            readonly ? 'items-center' : 'items-start',
                            compact ? 'py-2' : 'py-3',
                            gridCols,
                        )}
                    >
                        <div role="cell" className="min-w-0">{itemCell(item, index)}</div>
                        <div role="cell">{readonly ? readonlyNumber(item.quantity) : qtyInput(item, index)}</div>
                        <div role="cell">{readonly ? readonlyNumber(item.unit_price, '₹') : priceInput(item, index)}</div>
                        {(showTax || readonly) && (
                            <div role="cell">{readonly ? readonlyNumber(item.tax_rate, '', '%') : taxInput(item, index)}</div>
                        )}
                        <div role="cell" className={cn('text-right text-sm font-semibold text-gray-900 tabular-nums', !readonly && 'pt-2.5')}>
                            {formatMoney(lineTotal(item, readonly))}
                        </div>
                        {!readonly && <div role="cell" className="flex justify-end">{removeButton(index)}</div>}
                    </div>
                ))}
            </div>

            {!readonly && (
                <div className="space-y-2">
                    {tableError && (
                        <p className="text-sm text-red-600" role="alert">{tableError}</p>
                    )}
                    <Button
                        color="primary"
                        variant="flat"
                        startContent={<Plus className="w-4 h-4" />}
                        onPress={handleAddItem}
                        className="w-full @xl:w-auto min-h-11"
                    >
                        Add line item
                    </Button>
                </div>
            )}
        </div>
    );
}

export default memo(LineItemsTable);
