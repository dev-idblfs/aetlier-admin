/**
 * FinanceOverview — revenue, expenses, profit and invoice health for a period.
 * Rendered only for users who can open Reports (reports.view.any), which is
 * what GET /reports/dashboard requires.
 */
'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Select, SelectItem, Skeleton } from '@/lib/heroui';
import { AlertCircle, CheckCircle, Clock, CreditCard, TrendingDown, TrendingUp, Wallet } from '@/lib/icons';
import { Alert, SectionCard } from '@/components/ui';
import { useGetFinancialDashboardQuery } from '@/redux/services/api';
import { formatCurrency } from '@/utils/dateFormatters';
import { REPORT_PERIODS, reportPeriodRange } from '@/utils/reportPeriods';
import { cn } from '@/utils/cn';

// Static class maps: Tailwind cannot see dynamically built class names.
const TONES = {
    success: { icon: 'bg-success-50 text-success-600', value: 'text-success-700' },
    danger: { icon: 'bg-danger-50 text-danger-600', value: 'text-danger-700' },
    warning: { icon: 'bg-warning-50 text-warning-600', value: 'text-gray-900' },
    primary: { icon: 'bg-primary-50 text-primary-600', value: 'text-gray-900' },
    neutral: { icon: 'bg-gray-100 text-gray-600', value: 'text-gray-900' },
};

function Metric({ label, value, icon: Icon, tone = 'neutral', href, isLoading, large = false }) {
    const classes = TONES[tone] || TONES.neutral;
    const content = (
        <div className={cn('flex h-full items-center gap-3 rounded-xl border border-gray-100 bg-white p-3 sm:p-4', href && 'transition-colors hover:border-primary-200 hover:bg-primary-50/40')}>
            <span className={cn('flex shrink-0 items-center justify-center rounded-lg', large ? 'h-11 w-11' : 'h-9 w-9', classes.icon)}>
                <Icon className={large ? 'h-5 w-5' : 'h-4 w-4'} />
            </span>
            <div className="min-w-0">
                <p className="text-xs text-gray-500 sm:text-sm">{label}</p>
                {isLoading ? (
                    <Skeleton className={cn('mt-1 rounded', large ? 'h-7 w-28' : 'h-5 w-16')} />
                ) : (
                    <p className={cn('truncate font-bold', large ? 'text-xl sm:text-2xl' : 'text-lg', classes.value)}>{value}</p>
                )}
            </div>
        </div>
    );
    return href ? <Link href={href} className="block h-full">{content}</Link> : content;
}

export default function FinanceOverview({ canOpenInvoices, canOpenExpenses = false }) {
    const [period, setPeriod] = useState('this_month');
    const range = useMemo(() => reportPeriodRange(period), [period]);
    const { data, isLoading, isFetching, isError } = useGetFinancialDashboardQuery(range);
    const loading = isLoading || (isFetching && !data);
    const invoicesHref = (status) => (canOpenInvoices ? `/invoices?status=${status}` : undefined);
    const profit = Number(data?.net_profit || 0);

    return (
        <SectionCard
            title="Finance overview"
            description={`${range.date_from} to ${range.date_to}`}
            headerAction={(
                <Select
                    aria-label="Period"
                    selectedKeys={[period]}
                    onSelectionChange={(keys) => setPeriod(Array.from(keys)[0] || 'this_month')}
                    className="w-36 sm:w-44"
                    size="sm"
                    classNames={{ trigger: 'bg-white' }}
                >
                    {REPORT_PERIODS.map((p) => (
                        <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                    ))}
                </Select>
            )}
        >
            {isError ? (
                <Alert variant="danger" compact message="Could not load the finance summary." />
            ) : (
                <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <Metric large label="Revenue" value={formatCurrency(data?.total_revenue)} icon={TrendingUp} tone="success" href={invoicesHref('PAID')} isLoading={loading} />
                        <Metric large label="Expenses" value={formatCurrency(data?.total_expenses)} icon={TrendingDown} tone="danger" href={canOpenExpenses ? '/expenses' : undefined} isLoading={loading} />
                        <Metric large label="Net profit" value={formatCurrency(data?.net_profit)} icon={Wallet} tone={profit >= 0 ? 'success' : 'danger'} isLoading={loading} />
                    </div>
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                        <Metric label="Paid invoices" value={data?.paid_invoices ?? 0} icon={CheckCircle} tone="success" href={invoicesHref('PAID')} isLoading={loading} />
                        <Metric label="Pending invoices" value={data?.pending_invoices ?? 0} icon={Clock} tone="warning" href={invoicesHref('SENT')} isLoading={loading} />
                        <Metric label="Overdue invoices" value={data?.overdue_invoices ?? 0} icon={AlertCircle} tone="danger" href={invoicesHref('OVERDUE')} isLoading={loading} />
                        <Metric label="Outstanding" value={formatCurrency(data?.total_outstanding)} icon={CreditCard} tone="primary" isLoading={loading} />
                    </div>
                </div>
            )}
        </SectionCard>
    );
}
