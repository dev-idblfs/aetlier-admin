'use client';

import { format } from 'date-fns';
import { toast } from 'react-hot-toast';
import { useDisclosure } from '@/lib/heroui';
import { useExportListCsvMutation } from '@/redux/services/api';
import { downloadTextFile } from '@/utils/fileDownload';

/**
 * Shared list CSV export flow: modal disclosure + server export + file download.
 *
 * @param {object} options
 * @param {string} options.path - API export path, e.g. `/admin/leads/export`
 * @param {string} options.filenameStem - file name prefix, e.g. `leads`
 * @param {object} [options.params] - the list's current filters (sent as query params)
 */
export default function useListExport({ path, filenameStem, params = {} }) {
  const { isOpen, onOpen, onOpenChange } = useDisclosure();
  const [runExport, { isLoading }] = useExportListCsvMutation();

  const handleExport = async (columns) => {
    try {
      const csv = await runExport({ path, params: { ...params, columns } }).unwrap();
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
  };
}
