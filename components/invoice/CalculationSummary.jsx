/**
 * Calculation Summary Component
 * Displays subtotal, tax, discount, coins, and total
 */
'use client';

import { useState } from 'react';
import { Card, CardBody, Divider, Input, Select, SelectItem } from '@/lib/heroui';
import { calculateInvoiceTotal, discountForTotal } from '@/utils/invoice/calculations';
import { formatCurrency } from '@/utils/dateFormatters';
import { Percent, Coins, Calculator } from '@/lib/icons';

export default function CalculationSummary({
    lineItems = [],
    discountType = 'PERCENTAGE',
    discountValue = 0,
    coinsRedeemed = 0,
    onDiscountTypeChange,
    onDiscountValueChange,
    readonly = false,
    showCoins = true,
    highlightTotal = true,
    compact = false,
    className = '',
}) {
    const calculations = calculateInvoiceTotal({
        lineItems,
        discountType,
        discountValue,
        coinsRedeemed,
    });

    // What is being typed into "Final price"; null shows the calculated total.
    // `type` is the discount type from before typing: half-typed prices may switch it.
    const [draft, setFinalDraft] = useState(null);
    const finalDraft = draft?.text ?? null;
    const changeFinalPrice = (text) => {
        const type = draft?.type ?? discountType;
        setFinalDraft({ text, type });
        if (text === '') return;
        const next = discountForTotal({
            lineItems,
            coinsRedeemed,
            finalTotal: Number(text),
            preferredType: type,
        });
        if (!next) return;
        if (next.type !== discountType) onDiscountTypeChange(next.type);
        onDiscountValueChange(next.value);
    };
    const percentOff = calculations.subtotal > 0
        ? Math.round((calculations.discount / calculations.subtotal) * 10000) / 100
        : 0;
    const fullPrice = calculateInvoiceTotal({ lineItems, discountValue: 0, coinsRedeemed }).total;

    const discountTypes = [
        { key: 'PERCENTAGE', label: 'Percentage' },
        { key: 'FIXED', label: 'Fixed Amount' },
    ];

    const bodyGap = compact ? 'gap-2' : 'gap-4';
    const rowText = compact ? 'text-sm' : 'text-base sm:text-lg';

    return (
        <Card className={`shadow-md ${className}`}>
            <CardBody className={bodyGap}>
                <div className="flex items-center gap-2">
                    <Calculator
                        className={`${compact ? 'w-4 h-4' : 'w-5 h-5'} text-gray-600`}
                    />
                    <h3 className={compact ? 'text-base font-semibold text-gray-900' : 'text-lg font-semibold text-gray-900'}>
                        Invoice Summary
                    </h3>
                </div>

                <Divider />

                {/* Subtotal */}
                <div className="flex items-center justify-between gap-3">
                    <span className="text-gray-600 text-sm">Subtotal</span>
                    <span className={`${rowText} font-semibold`}>{formatCurrency(calculations.subtotal)}</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                    <span className="text-gray-600 text-sm">Tax</span>
                    <span className={`${rowText} font-semibold text-blue-600`}>
                        +{formatCurrency(calculations.totalTax)}
                    </span>
                </div>

                {/* Discount Section */}
                <div className={`space-y-2 ${compact ? 'p-2' : 'p-3'} bg-green-50 rounded-lg border border-green-200`}>
                    <div className="flex items-center gap-2">
                        <Percent className="w-4 h-4 text-green-600" />
                        <span className="text-sm font-medium text-green-900">Discount</span>
                    </div>

                    {!readonly ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <Select
                                size="sm"
                                label="Type"
                                selectedKeys={[discountType]}
                                onSelectionChange={(keys) => {
                                    const key = Array.from(keys)[0];
                                    if (key) onDiscountTypeChange(key);
                                }}
                            >
                                {discountTypes.map((type) => (
                                    <SelectItem key={type.key} value={type.key}>
                                        {type.label}
                                    </SelectItem>
                                ))}
                            </Select>

                            <Input
                                type="number"
                                size="sm"
                                label="Value"
                                value={discountValue}
                                onChange={(e) =>
                                    onDiscountValueChange(Math.max(0, parseFloat(e.target.value) || 0))
                                }
                                min="0"
                                step={discountType === 'PERCENTAGE' ? '1' : '0.01'}
                                max={discountType === 'PERCENTAGE' ? '100' : undefined}
                                endContent={
                                    discountType === 'PERCENTAGE' ? (
                                        <Percent className="w-3 h-3 text-gray-400" />
                                    ) : (
                                        <span className="text-gray-400 text-xs font-medium">₹</span>
                                    )
                                }
                            />
                        </div>
                    ) : (
                        <div className="text-sm text-gray-600">
                            {discountType === 'PERCENTAGE'
                                ? `${discountValue}%`
                                : formatCurrency(discountValue)}
                        </div>
                    )}

                    {!readonly ? (
                        <Input
                            type="number"
                            size="sm"
                            label="Or set the final price (₹)"
                            value={finalDraft ?? String(calculations.total || 0)}
                            onValueChange={changeFinalPrice}
                            onBlur={() => setFinalDraft(null)}
                            min="0"
                            step="1"
                            isDisabled={!(calculations.subtotal > 0)}
                            description={finalDraft !== null && Number(finalDraft) > fullPrice
                                ? `Without a discount this invoice is ${formatCurrency(fullPrice)}. Raise a line price to charge more.`
                                : 'The discount is worked out for you.'}
                        />
                    ) : null}

                    <div className="flex flex-wrap items-center justify-between gap-x-3 pt-2 border-t border-green-200">
                        <span className="whitespace-nowrap text-sm text-green-700">
                            Discount Amount{percentOff > 0 ? ` (${percentOff}%)` : ''}
                        </span>
                        <span className="ml-auto whitespace-nowrap text-lg font-bold tabular-nums text-green-700">
                            -{formatCurrency(calculations.discount || 0)}
                        </span>
                    </div>
                </div>

                {/* Coins Redeemed */}
                {showCoins && coinsRedeemed > 0 && (
                    <div className="flex justify-between items-center p-3 bg-warning-50 rounded-lg border border-warning-200">
                        <div className="flex items-center gap-2">
                            <Coins className="w-4 h-4 text-warning-600" />
                            <span className="text-warning-900">Coins Redeemed</span>
                        </div>
                        <span className="text-lg font-bold text-warning-700">
                            -{formatCurrency(coinsRedeemed || 0)}
                        </span>
                    </div>
                )}

                {/* Round off to nearest rupee */}
                {calculations.roundOff !== 0 && (
                    <div className="flex items-center justify-between gap-3">
                        <span className="text-gray-600">Round Off</span>
                        <span
                            className={`text-lg font-semibold ${calculations.roundOff > 0 ? 'text-blue-600' : 'text-orange-600'
                                }`}
                        >
                            {calculations.roundOff > 0 ? '+' : ''}
                            {formatCurrency(calculations.roundOff)}
                        </span>
                    </div>
                )}

                <Divider />

                {/* Total */}
                <div
                    className={`flex justify-between items-center ${highlightTotal
                        ? compact
                            ? 'p-3 bg-primary-50 rounded-lg border border-primary-200'
                            : 'p-4 bg-primary-50 rounded-lg border-2 border-primary-300'
                        : ''
                        }`}
                >
                    <span className={compact ? 'text-base font-bold text-gray-900' : 'text-lg font-bold text-gray-900'}>
                        Total Amount
                    </span>
                    <span className={compact ? 'text-xl font-bold text-primary-600 tabular-nums' : 'text-xl sm:text-2xl font-bold text-primary-600 tabular-nums'}>
                        {formatCurrency(calculations.total || 0)}
                    </span>
                </div>

                {/* Breakdown Info (collapsed by default) */}
                {!readonly && (
                    <div className="text-xs text-gray-500 space-y-1 p-3 bg-gray-50 rounded">
                        <p>• Subtotal: ₹{parseFloat(calculations.subtotal || 0).toFixed(2)}</p>
                        <p>• After Tax: ₹{(parseFloat(calculations.subtotal || 0) + parseFloat(calculations.totalTax || 0)).toFixed(2)}</p>
                        <p>• After Discount: ₹{parseFloat(calculations.afterDiscount || 0).toFixed(2)}</p>
                        {showCoins && coinsRedeemed > 0 && (
                            <p>• After Coins: ₹{(parseFloat(calculations.afterDiscount || 0) - parseFloat(coinsRedeemed || 0)).toFixed(2)}</p>
                        )}
                    </div>
                )}
            </CardBody>
        </Card>
    );
}
