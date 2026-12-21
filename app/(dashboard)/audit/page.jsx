'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Button,
  Input,
  Select,
  SelectItem,
  Chip,
  Pagination,
  Spinner,
} from '@/lib/heroui';
import { RefreshCw, Filter, X } from '@/lib/icons';
import { useSelector } from 'react-redux';
import { ListPageLayout, Card, DataTable, EntityLink } from '@/components/ui';
import AuditTimeline from '@/components/audit/AuditTimeline';
import { useGetAuditLogsQuery } from '@/redux/services/api';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { AUDIT_ENTITY_TYPES, auditEntityHref } from '@/components/audit/entityRoutes';

const EMPTY_FILTERS = { entity_type: '', entity_id: '', actor_user_id: '', action: '', date_from: '', date_to: '' };

export default function AuditExplorerPage() {
  const { user } = useSelector((state) => state.auth);
  const canView = hasPermission(user, PERMISSIONS.AUDIT_READ_ANY);

  const [page, setPage] = useState(1);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Filters live in the URL so views are deep-linkable (?entity_type=&entity_id=&user_id=).
  const filters = {
    entity_type: searchParams.get('entity_type') || '',
    entity_id: searchParams.get('entity_id') || '',
    actor_user_id: searchParams.get('user_id') || '',
    action: searchParams.get('action') || '',
    date_from: searchParams.get('date_from') || '',
    date_to: searchParams.get('date_to') || '',
  };
  const setFilters = (updater) => {
    const next = typeof updater === 'function' ? updater(filters) : updater;
    const qs = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => {
      if (v) qs.set(k === 'actor_user_id' ? 'user_id' : k, v);
    });
    setPage(1);
    const str = qs.toString();
    router.replace(str ? `${pathname}?${str}` : pathname, { scroll: false });
  };
  const hasFilters = Object.values(filters).some(Boolean);
  const [selectedEntry, setSelectedEntry] = useState(null);

  const { data, isLoading, isFetching, refetch } = useGetAuditLogsQuery(
    {
      page,
      page_size: 20,
      entity_type: filters.entity_type || undefined,
      entity_id: filters.entity_id || undefined,
      actor_user_id: filters.actor_user_id || undefined,
      action: filters.action || undefined,
      date_from: filters.date_from || undefined,
      date_to: filters.date_to || undefined,
    },
    { skip: !canView }
  );

  const entries = data?.entries || data?.items || [];
  const totalPages = data?.total_pages || 1;

  const columns = [
    {
      key: 'created_at',
      label: 'When',
      priority: 'secondary',
      render: (row) => (
        <span className="text-sm text-gray-700">
          {row.created_at ? new Date(row.created_at).toLocaleString() : '—'}
        </span>
      ),
    },
    {
      key: 'entity',
      label: 'Entity',
      priority: 'primary',
      render: (row) => {
        const href = auditEntityHref(user, row.entity_type, row.entity_id);
        return (
          <div>
            <p className="text-sm font-medium capitalize text-gray-900">
              {row.entity_type?.replace(/_/g, ' ')}
            </p>
            {href ? (
              <EntityLink
                href={href}
                mono
                className="text-xs truncate max-w-[140px] inline-block"
              >
                {row.entity_id}
              </EntityLink>
            ) : (
              <p className="text-xs text-gray-500 font-mono truncate max-w-[140px]">
                {row.entity_id}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: 'action',
      label: 'Action',
      priority: 'secondary',
      render: (row) => (
        <Chip size="sm" variant="flat" className="capitalize">
          {row.action?.replace(/[._]/g, ' ')}
        </Chip>
      ),
    },
    {
      key: 'actor',
      label: 'Actor',
      priority: 'tertiary',
      render: (row) => (
        row.actor_user_id ? (
          <EntityLink
            href={`/audit?user_id=${encodeURIComponent(row.actor_user_id)}`}
            className="text-sm"
          >
            {row.actor_name || 'User'}
          </EntityLink>
        ) : (
          <span className="text-sm text-gray-700">{row.actor_name || row.actor_type || 'System'}</span>
        )
      ),
    },
  ];

  if (!canView) {
    return (
      <ListPageLayout title="Audit log" breadcrumbs={[{ label: 'Audit' }]}>
        <Card padding="md">
          <p className="text-sm text-gray-600">You do not have permission to view audit logs.</p>
        </Card>
      </ListPageLayout>
    );
  }

  return (
    <ListPageLayout
      title="Audit explorer"
      breadcrumbs={[{ label: 'Audit' }]}
      actions={
        <Button
          variant="flat"
          size="sm"
          startContent={<RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />}
          onPress={() => refetch()}
        >
          Refresh
        </Button>
      }
    >
      <Card padding="md">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <Select
            label="Entity type"
            size="sm"
            selectedKeys={filters.entity_type ? [filters.entity_type] : ['all']}
            onSelectionChange={(keys) => {
              const value = Array.from(keys)[0] || 'all';
              setFilters((f) => ({ ...f, entity_type: value === 'all' ? '' : value }));
            }}
          >
            {AUDIT_ENTITY_TYPES.map((opt) => (
              <SelectItem key={opt.value} value={opt.value} textValue={opt.label}>
                {opt.label}
              </SelectItem>
            ))}
          </Select>
          <Input
            label="Entity ID"
            labelPlacement="outside"
            size="sm"
            value={filters.entity_id}
            onChange={(e) => setFilters((f) => ({ ...f, entity_id: e.target.value }))}
          />
          <Input
            label="Actor user ID"
            labelPlacement="outside"
            size="sm"
            value={filters.actor_user_id}
            onChange={(e) => setFilters((f) => ({ ...f, actor_user_id: e.target.value }))}
          />
          <Input
            label="Action"
            labelPlacement="outside"
            size="sm"
            value={filters.action}
            onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value }))}
          />
          <Input
            type="date"
            label="From"
            labelPlacement="outside"
            size="sm"
            value={filters.date_from}
            onChange={(e) => setFilters((f) => ({ ...f, date_from: e.target.value }))}
          />
          <Input
            type="date"
            label="To"
            labelPlacement="outside"
            size="sm"
            value={filters.date_to}
            onChange={(e) => setFilters((f) => ({ ...f, date_to: e.target.value }))}
          />
        </div>
        <div className="mt-3 flex justify-end">
          <Button
            variant="light"
            size="sm"
            className="min-h-11 w-full sm:min-h-8 sm:w-auto"
            startContent={<X className="w-4 h-4" />}
            isDisabled={!hasFilters}
            onPress={() => setFilters(EMPTY_FILTERS)}
          >
            Clear filters
          </Button>
        </div>
      </Card>

      <Card padding="none">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={entries}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            emptyMessage={hasFilters ? 'No audit entries match these filters — clear filters to see everything.' : 'No audit entries found'}
            onRowClick={setSelectedEntry}
          />
        )}
      </Card>

      {selectedEntry && (
        <Card padding="md">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-800">Entry detail</h3>
            <Button size="sm" variant="light" className="min-h-11 sm:min-h-8" onPress={() => setSelectedEntry(null)}>
              Close
            </Button>
          </div>
          {(() => {
            const href = auditEntityHref(user, selectedEntry.entity_type, selectedEntry.entity_id);
            return href ? (
              <p className="mb-3 text-sm">
                <EntityLink href={href}>Open {selectedEntry.entity_type?.replace(/_/g, ' ')} record</EntityLink>
              </p>
            ) : null;
          })()}
          <AuditTimeline
            entityType={selectedEntry.entity_type}
            entityId={selectedEntry.entity_id}
            compact
          />
        </Card>
      )}
    </ListPageLayout>
  );
}
