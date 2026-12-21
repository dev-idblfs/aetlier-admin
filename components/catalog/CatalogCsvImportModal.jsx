'use client';

import { useState } from 'react';
import { Download } from '@/lib/icons';
import { Button, Checkbox, Chip, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from '@/lib/heroui';
import { toast } from 'react-hot-toast';
import CsvImportCard from '@/features/marketplace/components/CsvImportCard';
import { useExportListCsvMutation, useImportCatalogCsvMutation } from '@/redux/services/api';
import { downloadTextFile } from '@/utils/fileDownload';
import { cn } from '@/utils/cn';

const ACTION_STYLE = {
    create: 'bg-success-50 text-success-700',
    update: 'bg-primary-50 text-primary-700',
    unchanged: 'bg-gray-100 text-gray-600',
    error: 'bg-danger-50 text-danger-700',
};
const ACTION_LABEL = { create: 'Create', update: 'Update', unchanged: 'No change', error: 'Error' };
const MAX_ROWS_SHOWN = 200;

function Summary({ result }) {
    if (!result.dry_run) {
        return (
            <div className="space-y-2">
                <p className="text-sm font-medium text-gray-900">
                    Saved {result.applied} row{result.applied === 1 ? '' : 's'}.
                </p>
                {result.apply_errors?.length > 0 && (
                    <ul className="list-disc pl-5 text-xs text-danger-700">
                        {result.apply_errors.map((e) => <li key={e}>{e}</li>)}
                    </ul>
                )}
            </div>
        );
    }
    return (
        <div className="space-y-3">
            <div className="flex flex-wrap gap-2 text-xs">
                <Chip size="sm" variant="flat" color="success">{result.creates} to create</Chip>
                <Chip size="sm" variant="flat" color="primary">{result.updates} to update</Chip>
                <Chip size="sm" variant="flat">{result.unchanged} unchanged</Chip>
                <Chip size="sm" variant="flat" color={result.error_count ? 'danger' : 'default'}>
                    {result.error_count} with errors
                </Chip>
            </div>
            {result.header_errors?.length > 0 && (
                <ul className="rounded-lg bg-danger-50 p-3 text-xs text-danger-700 space-y-1">
                    {result.header_errors.map((e) => <li key={e}>{e}</li>)}
                </ul>
            )}
            <div className="max-h-[50dvh] sm:max-h-72 overflow-y-auto rounded-lg border border-gray-200 divide-y divide-gray-100">
                {result.rows.slice(0, MAX_ROWS_SHOWN).map((row) => (
                    <div key={row.line} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-3 py-2 text-sm sm:flex-nowrap">
                        <span className="w-auto sm:w-12 shrink-0 text-xs text-gray-400">Row {row.line}</span>
                        <span className={cn('shrink-0 rounded px-1.5 py-0.5 text-xs font-medium', ACTION_STYLE[row.action])}>
                            {ACTION_LABEL[row.action] || row.action}
                        </span>
                        <div className="min-w-0 basis-full flex-1 sm:basis-0">
                            <p className="truncate font-medium text-gray-900">{row.key || '(no name)'}</p>
                            {row.changes?.length > 0 && row.action !== 'create' && (
                                <p className="text-xs text-gray-500 break-words">Changes: {row.changes.join(', ')}</p>
                            )}
                            {row.errors?.map((e) => (
                                <p key={e} className="text-xs text-danger-700 break-words">{e}</p>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
            {result.rows.length > MAX_ROWS_SHOWN && (
                <p className="text-xs text-gray-500">Showing the first {MAX_ROWS_SHOWN} of {result.rows.length} rows.</p>
            )}
        </div>
    );
}

/**
 * Import a services or categories CSV: template download, preview, apply.
 * Apply is blocked while any row has errors (the API refuses it too).
 */
export default function CatalogCsvImportModal({
    isOpen,
    onOpenChange,
    entityLabel,
    importPath,
    templatePath,
    templateFilename,
    help,
    onImported,
}) {
    const [autofill, setAutofill] = useState(true);
    const [runTemplate, { isLoading: isDownloading }] = useExportListCsvMutation();
    const [importCsv] = useImportCatalogCsvMutation();

    const downloadTemplate = async () => {
        try {
            const csv = await runTemplate({ path: templatePath }).unwrap();
            downloadTextFile(csv, templateFilename, 'text/csv;charset=utf-8');
        } catch {
            toast.error('Could not download the template');
        }
    };

    const runImport = async ({ file, dryRun }) => {
        const result = await importCsv({ path: importPath, file, dryRun, autofill }).unwrap();
        if (!result.dry_run) onImported?.();
        // Rows with errors do not block the import: CsvImportCard shows "Apply valid rows".
        return { ...result, errors: result.error_count + (result.header_errors?.length || 0) };
    };

    const describeSaved = (result) => {
        const saved = `Saved ${result.applied} row${result.applied === 1 ? '' : 's'}`;
        if (!result.skipped) return saved;
        return `${saved}. Skipped ${result.skipped} row${result.skipped === 1 ? '' : 's'} with errors.`;
    };

    return (
        <Modal isOpen={isOpen} onOpenChange={onOpenChange} size="3xl" scrollBehavior="inside">
            <ModalContent>
                <ModalHeader className="flex-col items-start gap-1">
                    <span className="text-base font-semibold">Import {entityLabel} from CSV</span>
                    <span className="text-xs font-normal text-gray-500">{help}</span>
                </ModalHeader>
                <ModalBody className="space-y-4 min-w-0">
                    <div className="flex flex-col gap-3 rounded-lg bg-gray-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-xs text-gray-600">
                            Start from the template so the column names match. One example row is included.
                        </div>
                        <Button
                            size="sm"
                            variant="flat"
                            className="min-h-11 w-full sm:min-h-9 sm:w-auto"
                            startContent={<Download className="w-4 h-4" />}
                            isLoading={isDownloading}
                            onPress={downloadTemplate}
                        >
                            Download template
                        </Button>
                    </div>
                    <Checkbox isSelected={autofill} onValueChange={setAutofill} size="sm" className="min-h-11 sm:min-h-0">
                        <span className="text-sm">Fill blank SEO copy and slugs from the name</span>
                    </Checkbox>
                    <CsvImportCard
                        title="Upload CSV"
                        help="Preview shows what will change. Rows with errors are skipped on apply; every other row is saved. Blank cells keep the current value. Images are URLs here; upload the photos in the form afterwards."
                        onImport={runImport}
                        successMessage={describeSaved}
                        renderResult={(result) => <Summary result={result} />}
                    />
                </ModalBody>
                <ModalFooter>
                    <Button variant="light" className="min-h-11 sm:min-h-10" onPress={() => onOpenChange(false)}>Close</Button>
                </ModalFooter>
            </ModalContent>
        </Modal>
    );
}
