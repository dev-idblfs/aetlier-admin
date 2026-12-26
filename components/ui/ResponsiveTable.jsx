/**
 * ResponsiveTable — compatibility wrapper around DataTable.
 * Prefer importing DataTable directly for new code.
 */

'use client'

import DataTable from './DataTable'

export default function ResponsiveTable({ columns = [], emptyState = {}, sortable = false, sortConfig, onSort, ...props }) {
  const mapped = sortable ? columns.map((col) => ({ ...col, sortable: col.sortable !== false })) : columns
  return (
    <DataTable
      {...props}
      columns={mapped}
      emptyState={emptyState}
      emptyMessage={emptyState?.title || 'No data found'}
    />
  )
}
