'use client';

import { Download, Trash2, X } from '@/lib/icons';
import { Button } from '@/lib/heroui';
import { cn } from '@/utils/cn';

/**
 * Actions for selected rows. Delete is the default action; export and
 * "select all matching" (beyond the current page) are opt-in via props.
 */
export default function BulkActionBar({
  count = 0,
  onDelete,
  onClear,
  canDelete = true,
  deleteLabel = 'Delete',
  // Rows the delete action applies to (defaults to all selected).
  deleteCount = count,
  // Export
  onExport,
  canExport = false,
  // "Select all N matching" (beyond the current page)
  totalCount = 0,
  pageSelectableCount = 0,
  allMatching = false,
  onAllMatchingChange,
  entityLabel = 'items',
  className = '',
}) {
  const showExport = canExport && Boolean(onExport);
  const showDelete = canDelete && !allMatching && deleteCount > 0;
  if (!count || (!canDelete && !showExport)) return null;

  const canOfferAllMatching =
    Boolean(onAllMatchingChange) &&
    !allMatching &&
    pageSelectableCount > 0 &&
    count >= pageSelectableCount &&
    totalCount > count;

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2 rounded-lg border border-primary-200 bg-primary-50 px-3 py-2',
        className,
      )}
      role="toolbar"
      aria-label="Bulk actions"
    >
      <span className="text-sm font-medium text-gray-700">
        {allMatching
          ? `All ${totalCount} ${entityLabel} selected`
          : `${count} selected on this page`}
      </span>
      {canOfferAllMatching && (
        <Button size="sm" variant="light" onPress={() => onAllMatchingChange(true)}>
          Select all {totalCount} {entityLabel}
        </Button>
      )}
      {allMatching && (
        <Button size="sm" variant="light" onPress={() => onAllMatchingChange(false)}>
          Only this page
        </Button>
      )}
      <div className="ml-auto flex items-center gap-2">
        {showExport && (
          <Button
            size="sm"
            variant="flat"
            startContent={<Download className="h-4 w-4" />}
            onPress={onExport}
            aria-label={allMatching ? `Export all ${totalCount} ${entityLabel}` : `Export ${count} selected items`}
          >
            Export ({allMatching ? totalCount : count})
          </Button>
        )}
        {showDelete && (
          <Button
            size="sm"
            color="danger"
            variant="flat"
            startContent={<Trash2 className="h-4 w-4" />}
            onPress={onDelete}
            aria-label={`${deleteLabel} ${deleteCount} selected items`}
          >
            {deleteLabel} ({deleteCount})
          </Button>
        )}
        <Button
          size="sm"
          variant="light"
          startContent={<X className="h-4 w-4" />}
          onPress={onClear}
          aria-label="Clear selection"
        >
          Clear
        </Button>
      </div>
    </div>
  );
}
