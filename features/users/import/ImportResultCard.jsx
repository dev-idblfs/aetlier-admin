'use client';

import { useMemo, useState } from 'react';
import { Chip } from '@/lib/heroui';
import { CheckCircle, Edit, UserPlus, AlertCircle, Clock } from '@/lib/icons';
import { DataTable, SectionCard, StatsCard } from '@/components/ui';
import { rowStatusStyle } from './constants';

const PAGE_SIZE = 25;

export default function ImportResultCard({ title, description, report, footer }) {
    const [page, setPage] = useState(1);
    const rows = useMemo(() => report.rows || [], [report.rows]);
    const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);

    const pageRows = useMemo(
        () => rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
        [rows, currentPage],
    );

    const columns = useMemo(() => [
        { key: 'line', label: 'Line', render: (row) => row.line },
        { key: 'email', label: 'Email', render: (row) => row.email || '—' },
        { key: 'phone', label: 'Phone', render: (row) => row.phone || '—' },
        {
            key: 'status',
            label: 'Result',
            render: (row) => {
                const style = rowStatusStyle(row.status, report.dry_run);
                return (
                    <div className="flex flex-col gap-1 items-start">
                        <Chip size="sm" variant="flat" color={style.color}>{style.label}</Chip>
                        {row.reason && <span className="text-xs text-gray-500 break-words">{row.reason}</span>}
                    </div>
                );
            },
        },
    ], [report.dry_run]);

    return (
        <SectionCard title={title} description={description}>
            <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    <StatsCard
                        title={report.dry_run ? 'Will create' : 'Created'}
                        value={report.created}
                        icon={UserPlus}
                        iconBg="bg-success-100"
                        iconColor="text-success-600"
                    />
                    <StatsCard
                        title={report.dry_run ? 'Will update' : 'Updated'}
                        value={report.updated}
                        icon={Edit}
                    />
                    <StatsCard
                        title="Skipped"
                        value={report.skipped}
                        icon={Clock}
                        iconBg="bg-gray-100"
                        iconColor="text-gray-600"
                    />
                    <StatsCard
                        title="Errors"
                        value={report.failed}
                        icon={report.failed ? AlertCircle : CheckCircle}
                        iconBg={report.failed ? 'bg-danger-100' : 'bg-success-100'}
                        iconColor={report.failed ? 'text-danger-600' : 'text-success-600'}
                    />
                </div>

                <DataTable
                    columns={columns}
                    data={pageRows}
                    page={currentPage}
                    totalPages={totalPages}
                    onPageChange={setPage}
                    emptyMessage="No rows in this file"
                />

                {footer}
            </div>
        </SectionCard>
    );
}
