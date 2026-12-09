'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'react-hot-toast';
import { useDisclosure } from '@/lib/heroui';
import { useExportListCsvMutation } from '@/redux/services/api';
import { downloadTextFile } from '@/utils/fileDownload';

const plural = (count, label) => `${count} ${label}${count === 1 ? '' : 's'}`;

/**
 * Shared list CSV export flow: modal disclosure + server export + file download.
 *
 * What gets exported:
 * - rows selected (and not "all matching") → only those ids
 * - nothing selected, or "select all matching" on → every row matching the
 *   list filters across all pages (server-side, not just the loaded page)
 *
 * @param {object} options
 * @param {string} options.path - API export path, e.g. `/admin/leads/export`
 * @param {string} options.filenameStem - file name prefix, e.g. `leads`
 * @param {object} [options.params] - the list's current filters (sent as query params)
 * @param {Array<string|number>} [options.selectedIds] - currently selected row ids
 * @param {number} [options.totalCount] - rows matching the filters (all pages)
 * @param {string} [options.entityLabel] - singular noun for messages, e.g. `lead`
 */
export default function useListExport({
  path,
  filenameStem,
  params = {},
  selectedIds = [],
  totalCount = 0,
  entityLabel = 'row',
}) {
  const { isOpen, onOpen, onOpenChange } = useDisclosure();
  const [runExport, { isLoading }] = useExportListCsvMutation();

  // "All matching" sticks only while the selection it was turned on for is unchanged.
  const selectionKey = selectedIds.map(String).join('|');
  const [allMatchingKey, setAllMatchingKey] = useState(null);
  const allMatching = selectedIds.length > 0 && allMatchingKey === selectionKey;
  const setAllMatching = (on) => setAllMatchingKey(on ? selectionKey : null);

  const exportIds = allMatching ? [] : selectedIds;
  const exportsSelection = exportIds.length > 0;
  const exportCount = exportsSelection ? exportIds.length : totalCount;
  const exportDescription = exportsSelection
    ? `${plural(exportIds.length, `selected ${entityLabel}`)}.`
    : `All ${plural(totalCount, entityLabel)} matching the current filters (every page).`;

  const handleExport = async (columns) => {
    const query = exportsSelection
      ? { ids: exportIds.map(String), columns }
      : { ...params, columns };
    try {
      const csv = await runExport({ path, params: query }).unwrap();
      downloadTextFile(
        csv,
        `${filenameStem}-${format(new Date(), 'yyyy-MM-dd')}.csv`,
        'text/csv;charset=utf-8',
      );
      toast.success('Export downloaded');
      onOpenChange(false);
    } catch (err) {
      const detail = err?.data?.detail;
      toast.error(typeof detail === 'string' ? detail : 'Export failed');
    }
  };

  return {
    isExportOpen: isOpen,
    onExportOpen: onOpen,
    onExportOpenChange: onOpenChange,
    handleExport,
    isExporting: isLoading,
    allMatching,
    setAllMatching,
    exportsSelection,
    exportCount,
    exportDescription,
  };
}
