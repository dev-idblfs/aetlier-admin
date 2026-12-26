/**
 * DataTable — mobile-first responsive table
 *
 * - < lg: card list (primary + secondary visible; tertiary expandable; actions menu)
 * - ≥ lg: table; tertiary columns hidden until xl when column.hideBelow === 'xl'
 *
 * Column shape:
 * { key, label, sortable?, render?, priority?: 'primary'|'secondary'|'tertiary'|'actions',
 *   hideBelow?: 'xl'|'lg'|false, className?, align?: 'left'|'right'|'center' }
 */

'use client'

import { useMemo, useState } from 'react'
import {
  Button,
  Checkbox,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Pagination,
  Skeleton,
  Spinner,
} from '@/lib/heroui'
import { ChevronDown, ChevronUp, MoreVertical } from '@/lib/icons'
import EmptyState from './EmptyState'
import SearchInput from './SearchInput'
import { ColumnPicker, TableBulkBar, compareValues, isPlainValue, rowText, useHiddenColumns } from './TableTools'
import { cn } from '@/utils/cn'

const toIdString = (id) => String(id)

const isActionsColumn = (column) =>
  column?.priority === 'actions' ||
  column?.key === 'actions' ||
  column?.key === 'action'

/** Resolve row actions: `actions` may be an array or `(row) => array`; supports `hidden`. */
const resolveRowActions = (actions, row) => {
  const list = typeof actions === 'function' ? actions(row) : actions
  if (!Array.isArray(list)) return []
  return list.filter((action) => {
    if (!action) return false
    if (typeof action.hidden === 'function') return !action.hidden(row)
    return action.hidden !== true
  })
}

const hasConfiguredActions = (actions) =>
  typeof actions === 'function' || (Array.isArray(actions) && actions.length > 0)

function RowActionsMenu({ actions, row, size = 'sm', className }) {
  const rowActions = resolveRowActions(actions, row)
  if (rowActions.length === 0) return null
  return (
    <Dropdown placement="bottom-end">
      <DropdownTrigger>
        <Button
          isIconOnly
          size={size}
          variant="light"
          aria-label="Row actions"
          className={cn('min-w-9 min-h-9', className)}
        >
          <MoreVertical className="w-4 h-4 text-gray-500" />
        </Button>
      </DropdownTrigger>
      <DropdownMenu aria-label="Row actions">
        {rowActions.map((action, actionIndex) => (
          <DropdownItem
            key={action.key || actionIndex}
            color={action.color || (action.danger ? 'danger' : 'default')}
            className={action.danger || action.color === 'danger' ? 'text-danger' : undefined}
            startContent={action.icon}
            onPress={() => action.onClick?.(row)}
          >
            {action.label}
          </DropdownItem>
        ))}
      </DropdownMenu>
    </Dropdown>
  )
}

const inferPriority = (column, index, columns) => {
  if (column.priority) return column.priority
  if (column.key === 'actions' || column.key === 'action') return 'actions'
  if (index === 0) return 'primary'
  const nonActionIndex =
    columns
      .slice(0, index + 1)
      .filter((c) => c.key !== 'actions' && c.key !== 'action').length - 1
  if (nonActionIndex <= 2) return 'secondary'
  return 'tertiary'
}

const cellAlign = (align) => {
  if (align === 'right') return 'text-right'
  if (align === 'center') return 'text-center'
  return 'text-left'
}

const hideBelowClass = (hideBelow) => {
  if (hideBelow === 'xl') return 'hidden xl:table-cell'
  if (hideBelow === 'lg') return 'hidden lg:table-cell'
  return ''
}

/** Mobile card: do not invent tertiary hide that leaves sparse desktop tables empty-looking. */
function resolveColumns(columns) {
  return columns.map((col, index) => {
    const priority = inferPriority(col, index, columns)
    // Only hide when the column explicitly opts in — avoids empty-looking table gaps
    const hideBelow = col.hideBelow !== undefined ? col.hideBelow : false
    return { ...col, priority, hideBelow }
  })
}

function SortIcon({ active, direction }) {
  if (!active) {
    return <ChevronUp className="w-3.5 h-3.5 text-gray-300" aria-hidden />
  }
  return direction === 'asc' ? (
    <ChevronUp className="w-3.5 h-3.5 text-primary-500" aria-hidden />
  ) : (
    <ChevronDown className="w-3.5 h-3.5 text-primary-500" aria-hidden />
  )
}

/** Stop row/card clicks from eating action UI (menus, buttons, checkboxes). */
const stopRowEvent = (event) => {
  event.stopPropagation()
}

function DefaultMobileCard({
  row,
  columns,
  actions,
  selectable,
  isSelected,
  onSelect,
  onClick,
  canSelect,
}) {
  const [expanded, setExpanded] = useState(false)
  const primary = columns.find((c) => c.priority === 'primary') || columns[0]
  const secondary = columns.filter((c) => c.priority === 'secondary')
  const tertiary = columns.filter((c) => c.priority === 'tertiary')
  const actionCols = columns.filter((c) => c.priority === 'actions')
  const hasExpand = tertiary.length > 0

  const renderCell = (column) =>
    column?.render ? column.render(row) : row[column?.key]

  return (
    <article
      className={cn(
        'bg-white rounded-xl border border-gray-200 p-4 min-w-0',
        isSelected && 'ring-2 ring-primary-500 border-primary-500'
      )}
    >
      <div className="flex items-start gap-3">
        {selectable && canSelect ? (
          <div className="pt-0.5 shrink-0" onClick={stopRowEvent}>
            <Checkbox
              isSelected={isSelected}
              onValueChange={onSelect}
              size="md"
              aria-label={`Select row ${row.id}`}
              classNames={{ wrapper: 'w-5 h-5' }}
            />
          </div>
        ) : null}

        {/* Clickable content only — actions live outside this surface */}
        <div
          className={cn(
            'flex-1 min-w-0 space-y-2',
            onClick && 'cursor-pointer active:bg-gray-50 rounded-lg -m-1 p-1'
          )}
          onClick={onClick}
          onKeyDown={
            onClick
              ? (e) => {
                  // Keys pressed on a link inside the card belong to the link.
                  if (e.target !== e.currentTarget) return
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onClick()
                  }
                }
              : undefined
          }
          role={onClick ? 'button' : undefined}
          tabIndex={onClick ? 0 : undefined}
        >
          <div className="font-semibold text-gray-900 text-base leading-snug break-words">
            {renderCell(primary)}
          </div>

          {secondary.length > 0 ? (
            <dl className="space-y-1.5">
              {secondary.map((column) => (
                <div
                  key={column.key}
                  className="flex flex-wrap gap-x-2 gap-y-0.5 text-sm min-w-0"
                >
                  <dt className="text-gray-500 shrink-0">{column.label}</dt>
                  <dd className="text-gray-900 min-w-0 break-words">
                    {renderCell(column)}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}

          {expanded && tertiary.length > 0 ? (
            <dl className="space-y-1.5 pt-2 border-t border-gray-100">
              {tertiary.map((column) => (
                <div
                  key={column.key}
                  className="flex flex-wrap gap-x-2 gap-y-0.5 text-sm min-w-0"
                >
                  <dt className="text-gray-500 shrink-0">{column.label}</dt>
                  <dd className="text-gray-900 min-w-0 break-words">
                    {renderCell(column)}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}

          {hasExpand ? (
            <div className="pt-1" onClick={stopRowEvent}>
              <Button
                size="sm"
                variant="light"
                className="min-h-10 px-3 text-primary-600"
                onPress={() => setExpanded((v) => !v)}
                endContent={
                  expanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )
                }
              >
                {expanded ? 'Less' : 'More details'}
              </Button>
            </div>
          ) : null}
        </div>

        {(actionCols.length > 0 || hasConfiguredActions(actions)) && (
          <div className="shrink-0 flex flex-col items-end gap-2" onClick={stopRowEvent}>
            {actionCols.map((column) => (
              <div key={column.key} className="min-w-0">
                {renderCell(column)}
              </div>
            ))}
            {hasConfiguredActions(actions) && actionCols.length === 0 ? (
              <RowActionsMenu actions={actions} row={row} size="md" className="min-w-10 min-h-10" />
            ) : null}
          </div>
        )}
      </div>
    </article>
  )
}

export default function DataTable({
  columns = [],
  data = [],
  isLoading = false,
  page = 1,
  totalPages = 1,
  onPageChange,
  onRowClick,
  emptyMessage = 'No data found',
  emptyState,
  className = '',
  selectable = false,
  selectedIds: controlledIds,
  onSelectionChange: onControlledSelection,
  rowClassName,
  isRowSelectable,
  actions = [],
  renderMobileCard,
  error = null,
  onRetry,
  cardBelow = 'lg',
  bulkActions,
  searchable = false,
  searchPlaceholder = 'Search this list',
  columnPicker = true,
}) {
  // With `bulkActions` and no selection of its own, the table keeps the selection.
  const hasBulk = Boolean(bulkActions?.length)
  const managed = hasBulk && !onControlledSelection
  // The own selection belongs to the rows it was made on, so new data clears it.
  const rowIdsKey = data.map((row) => row.id).join('|')
  const [own, setOwn] = useState({ key: '', ids: [] })
  const setOwnIds = (ids) => setOwn({ key: rowIdsKey, ids })
  const selectedIds = managed ? (own.key === rowIdsKey ? own.ids : []) : controlledIds || []
  const onSelectionChange = managed ? setOwnIds : onControlledSelection
  if (managed) selectable = true
  const canSelectRow = (row) =>
    (isRowSelectable?.(row) ?? true) &&
    (!managed || bulkActions.some((action) => action.isEligible?.(row) ?? true))
  const allColumns = useMemo(() => resolveColumns(columns), [columns])
  // Column choice is remembered per table, identified by its set of columns.
  const storageKey = `table-columns:${columns.map((c) => c.key).join(',')}`
  const pickable = allColumns.filter((c) => c.label && c.priority !== 'primary' && c.priority !== 'actions')
  const [hidden, toggleColumn] = useHiddenColumns(storageKey)
  const resolvedColumns = useMemo(
    () => allColumns
      .filter((c) => !hidden.has(c.key))
      // Plain values sort by default, but only when every row is on this page.
      .map((c) => ({
        ...c,
        sortable: c.sortable ?? (totalPages <= 1 && data.some((row) => c.sortValue || isPlainValue(row[c.key]))),
      })),
    [allColumns, hidden, totalPages, data]
  )
  const [query, setQuery] = useState('')
  const contentColumns = useMemo(
    () => resolvedColumns.filter((c) => c.priority !== 'actions'),
    [resolvedColumns]
  )
  const tableColumns = resolvedColumns
  const hasActionsColumn = tableColumns.some(isActionsColumn)
  const showSharedActionsColumn = hasConfiguredActions(actions) && !hasActionsColumn

  const selectedIdSet = useMemo(
    () => new Set((selectedIds || []).map(toIdString)),
    [selectedIds]
  )
  const needle = query.trim().toLowerCase()
  const matching = useMemo(
    () => (needle ? data.filter((row) => rowText(row).includes(needle)) : data),
    [data, needle]
  )
  const selectableRows = matching.filter(canSelectRow)
  const selectedRows = data.filter((row) => selectedIdSet.has(toIdString(row.id)))
  const allPageSelected =
    selectableRows.length > 0 &&
    selectableRows.every((row) => selectedIdSet.has(toIdString(row.id)))
  const somePageSelected =
    !allPageSelected &&
    selectableRows.some((row) => selectedIdSet.has(toIdString(row.id)))
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' })

  const handleSort = (key) => {
    if (!resolvedColumns.find((col) => col.key === key)?.sortable) return
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }))
  }

  const sortedData = useMemo(() => {
    const column = resolvedColumns.find((c) => c.key === sortConfig.key)
    if (!column) return matching
    const valueOf = column.sortValue || ((row) => row[column.key])
    const sign = sortConfig.direction === 'asc' ? 1 : -1
    return [...matching].sort((x, y) => sign * compareValues(valueOf(x), valueOf(y)))
  }, [matching, resolvedColumns, sortConfig])
  const sortableColumns = resolvedColumns.filter((c) => c.sortable && c.label)

  const handleSelectAll = (selected) => {
    if (!onSelectionChange) return
    const pageIds = selectableRows.map((item) => item.id)
    const allSelected =
      pageIds.length > 0 &&
      pageIds.every((id) => selectedIdSet.has(toIdString(id)))
    if (selected === false || (selected !== true && allSelected)) {
      onSelectionChange([])
      return
    }
    onSelectionChange(pageIds)
  }

  const handleSelectRow = (id) => {
    if (!onSelectionChange) return
    const sid = toIdString(id)
    if (selectedIdSet.has(sid)) {
      onSelectionChange(
        selectedIds.filter((selectedId) => toIdString(selectedId) !== sid)
      )
    } else {
      onSelectionChange([...selectedIds, id])
    }
  }

  const cardHiddenClass = cardBelow === 'md' ? 'hidden md:block' : 'hidden lg:block'
  const cardsVisibleClass = cardBelow === 'md' ? 'md:hidden' : 'lg:hidden'

  const pagination =
    totalPages > 1 && onPageChange ? (
      <div className="flex justify-center mt-4 px-1">
        <Pagination
          total={totalPages}
          page={page}
          onChange={onPageChange}
          color="primary"
          showControls
          size="sm"
          classNames={{
            wrapper: 'gap-1 sm:gap-2 flex-wrap justify-center',
            item: 'min-w-9 min-h-9 w-9 h-9',
            cursor: 'min-w-9 min-h-9',
          }}
        />
      </div>
    ) : null

  if (error) {
    return (
      <div
        className={cn(
          'rounded-xl border border-red-100 bg-red-50 p-6 text-center',
          className
        )}
      >
        <p className="text-sm text-red-800 mb-3">
          {typeof error === 'string' ? error : 'Failed to load data'}
        </p>
        {onRetry ? (
          <Button size="sm" color="danger" variant="flat" onPress={onRetry}>
            Try again
          </Button>
        ) : null}
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className={cn(className)}>
        <div
          className={cn(
            cardHiddenClass,
            'rounded-xl border border-gray-100 p-4 space-y-3'
          )}
        >
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
        <div className={cn(cardsVisibleClass, 'grid gap-3 md:grid-cols-2')}>
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
        <span className="sr-only">
          <Spinner size="md" color="primary" />
          Loading
        </span>
      </div>
    )
  }

  if (!data.length) {
    const empty = emptyState || {
      title: emptyMessage,
      description: 'There are no items to display.',
    }
    return (
      <div
        className={cn('bg-white rounded-xl border border-gray-100', className)}
      >
        <EmptyState
          icon={empty.icon || 'inbox'}
          title={empty.title || emptyMessage}
          description={empty.description}
          actionLabel={empty.actionLabel}
          onAction={empty.onAction}
        />
      </div>
    )
  }

  const showPicker = columnPicker && pickable.length >= 3
  const showSearch = searchable && (data.length > 5 || Boolean(query))

  return (
    <div className={cn('min-w-0 w-full space-y-2', className)}>
      {showSearch || showPicker || sortableColumns.length ? (
        <div className={cn('flex flex-wrap items-center justify-end gap-2', !showSearch && !showPicker && cardsVisibleClass)}>
          {showSearch ? (
            <SearchInput value={query} onChange={setQuery} placeholder={searchPlaceholder} className="w-full sm:me-auto sm:w-72" />
          ) : null}
          {sortableColumns.length ? (
            <select
              aria-label="Sort by"
              className={cn('min-h-11 rounded-lg border border-gray-200 bg-white px-2 text-sm text-gray-700', cardsVisibleClass)}
              value={sortConfig.key ? `${sortConfig.key}|${sortConfig.direction}` : ''}
              onChange={(event) => {
                const [key, direction = 'asc'] = event.target.value.split('|')
                setSortConfig({ key: key || null, direction })
              }}
            >
              <option value="">Default order</option>
              {sortableColumns.flatMap((c) => [
                <option key={`${c.key}|asc`} value={`${c.key}|asc`}>{c.label} ↑</option>,
                <option key={`${c.key}|desc`} value={`${c.key}|desc`}>{c.label} ↓</option>,
              ])}
            </select>
          ) : null}
          {showPicker ? (
            // Custom cards choose their own fields, so the picker is for the table only there.
            <div className={cn(renderMobileCard && cardHiddenClass)}>
              <ColumnPicker columns={pickable} hidden={hidden} onToggle={toggleColumn} />
            </div>
          ) : null}
        </div>
      ) : null}
      {managed ? <TableBulkBar actions={bulkActions} rows={selectedRows} onClear={() => setOwnIds([])} /> : null}
      {needle && !matching.length ? (
        <p className="rounded-xl border border-gray-100 bg-white p-6 text-center text-sm text-gray-500">Nothing matches “{query}”.</p>
      ) : null}
      <div
        className={cn(
          cardHiddenClass,
          'bg-white rounded-xl border border-gray-100 overflow-hidden'
        )}
      >
        <div className="overflow-x-auto max-w-full">
          <table className="w-full min-w-0">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {selectable ? (
                  <th className="px-2 py-2.5 w-10 sticky left-0 bg-gray-50 z-[1] pointer-events-none">
                    <div
                      className="pointer-events-auto relative z-10 flex items-center justify-center"
                      onClick={stopRowEvent}
                      onPointerDown={stopRowEvent}
                    >
                      <Checkbox
                        isSelected={allPageSelected}
                        isIndeterminate={somePageSelected}
                        onValueChange={handleSelectAll}
                        aria-label="Select all rows"
                      />
                    </div>
                  </th>
                ) : null}
                {tableColumns.map((column) => (
                  <th
                    key={column.key}
                    className={cn(
                      'px-3 py-2.5 text-xs font-semibold text-gray-600 uppercase tracking-wider whitespace-nowrap',
                      cellAlign(column.align),
                      column.sortable &&
                        'cursor-pointer hover:bg-gray-100 select-none',
                      hideBelowClass(column.hideBelow),
                      column.className
                    )}
                    style={column.width ? { width: column.width } : undefined}
                    onClick={() => column.sortable && handleSort(column.key)}
                    scope="col"
                  >
                    <div
                      className={cn(
                        'flex items-center gap-1',
                        column.align === 'right' && 'justify-end',
                        column.align === 'center' && 'justify-center'
                      )}
                    >
                      {column.label}
                      {column.sortable ? (
                        <SortIcon
                          active={sortConfig.key === column.key}
                          direction={sortConfig.direction}
                        />
                      ) : null}
                    </div>
                  </th>
                ))}
                {showSharedActionsColumn ? (
                  <th className="px-3 py-3 w-12 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {sortedData.map((row, index) => {
                const rowCls =
                  typeof rowClassName === 'function'
                    ? rowClassName(row)
                    : rowClassName || ''
                return (
                  <tr
                    key={row.id || index}
                    className={cn(
                      onRowClick && 'hover:bg-gray-50',
                      selectedIdSet.has(toIdString(row.id)) && 'bg-primary-50',
                      rowCls
                    )}
                  >
                    {selectable ? (
                      <td
                        className="px-2 py-2.5 sticky left-0 bg-inherit z-[1] align-middle pointer-events-none"
                        onClick={stopRowEvent}
                      >
                        {canSelectRow(row) ? (
                          <div
                            className="pointer-events-auto relative z-10 flex items-center justify-center"
                            onPointerDown={stopRowEvent}
                          >
                            <Checkbox
                              isSelected={selectedIdSet.has(toIdString(row.id))}
                              onValueChange={() => handleSelectRow(row.id)}
                              aria-label={`Select row ${row.id}`}
                            />
                          </div>
                        ) : null}
                      </td>
                    ) : null}
                    {tableColumns.map((column) => {
                      const actionsCol = isActionsColumn(column)
                      return (
                        <td
                          key={column.key}
                          className={cn(
                            'px-3 py-2.5 text-sm text-gray-900 align-middle max-w-[18rem]',
                            cellAlign(column.align),
                            hideBelowClass(column.hideBelow),
                            column.priority === 'primary' && 'font-medium',
                            !actionsCol && onRowClick && 'cursor-pointer'
                          )}
                          onClick={
                            actionsCol
                              ? stopRowEvent
                              : onRowClick
                                ? () => onRowClick(row)
                                : undefined
                          }
                        >
                          <div className="min-w-0 break-words">
                            {column.render
                              ? column.render(row)
                              : row[column.key]}
                          </div>
                        </td>
                      )
                    })}
                    {showSharedActionsColumn ? (
                      <td
                        className="px-3 py-2.5 text-right"
                        onClick={stopRowEvent}
                      >
                        <RowActionsMenu actions={actions} row={row} />
                      </td>
                    ) : null}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {pagination}
      </div>

      <div className={cn(cardsVisibleClass, 'grid content-start gap-3 md:grid-cols-2')}>
        {selectable && selectableRows.length > 0 ? (
          <div className="flex min-h-11 items-center px-1 md:col-span-2">
            <Checkbox
              isSelected={allPageSelected}
              isIndeterminate={somePageSelected}
              onValueChange={handleSelectAll}
            >
              Select all on this page
            </Checkbox>
          </div>
        ) : null}
        {sortedData.map((row, index) => {
          const rowActions = resolveRowActions(actions, row)
          const cardProps = {
            isSelected: selectedIdSet.has(toIdString(row.id)),
            onSelect: () => handleSelectRow(row.id),
            onClick: onRowClick ? () => onRowClick(row) : undefined,
            actions: rowActions.map((a) => ({
              ...a,
              onClick: () => a.onClick?.(row),
            })),
          }
          return (
            <div key={row.id || index} className="min-w-0">
              {renderMobileCard ? (
                renderMobileCard(row, cardProps)
              ) : (
                <DefaultMobileCard
                  row={row}
                  columns={contentColumns.concat(
                    resolvedColumns.filter((c) => c.priority === 'actions')
                  )}
                  actions={actions}
                  selectable={selectable}
                  isSelected={cardProps.isSelected}
                  onSelect={cardProps.onSelect}
                  onClick={cardProps.onClick}
                  canSelect={canSelectRow(row)}
                />
              )}
            </div>
          )
        })}
        {pagination ? <div className="md:col-span-2">{pagination}</div> : null}
      </div>
    </div>
  )
}
