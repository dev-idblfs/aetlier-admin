'use client';

import { useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button } from '@/lib/heroui';
import { Upload } from '@/lib/icons';
import { apiError } from '../format';

/**
 * Two-step CSV import: upload → dry-run preview (server diff) → apply.
 *
 * @param {(args: { file: File, dryRun: boolean }) => Promise<object>} onImport - calls the
 *   import mutation and resolves to its result (`unwrap()`ed).
 * @param {(result: object) => React.ReactNode} renderResult - preview/summary renderer.
 * @param {boolean} [blockOnErrors] - the server rejects the whole file when any row errors.
 * @param {(result: object) => string} [successMessage] - toast text after an apply.
 */
export default function CsvImportCard({
    title, help, templateHeader, onImport, renderResult, disabled, blockOnErrors = false, successMessage,
}) {
    const inputRef = useRef(null);
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [busy, setBusy] = useState(false);

    const run = async (dryRun) => {
        if (!file) return;
        setBusy(true);
        try {
            const result = await onImport({ file, dryRun });
            setPreview(result);
            if (!dryRun) {
                toast.success(successMessage ? successMessage(result) : 'Import applied');
                setFile(null);
                setPreview(null);
                if (inputRef.current) inputRef.current.value = '';
            }
        } catch (error) {
            toast.error(apiError(error, 'Import failed'));
        } finally {
            setBusy(false);
        }
    };

    const hasErrors = preview && (Array.isArray(preview.errors) ? preview.errors.length > 0 : preview.errors > 0);

    return (
        <div className="rounded-xl border border-dashed border-gray-300 p-4 space-y-3">
            <div>
                <p className="font-medium text-gray-900">{title}</p>
                {help && <p className="text-xs text-gray-500 mt-1">{help}</p>}
                {templateHeader && (
                    <code className="mt-2 block text-xs bg-gray-50 rounded px-2 py-1 text-gray-700 overflow-x-auto">
                        {templateHeader}
                    </code>
                )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <input
                    ref={inputRef}
                    type="file"
                    accept=".csv,text/csv"
                    disabled={disabled}
                    onChange={(e) => {
                        setFile(e.target.files?.[0] || null);
                        setPreview(null);
                    }}
                    className="text-sm"
                />
                <Button
                    size="sm"
                    variant="flat"
                    startContent={<Upload className="w-4 h-4" />}
                    isDisabled={!file || disabled}
                    isLoading={busy && !preview}
                    onPress={() => run(true)}
                >
                    Preview changes
                </Button>
                {preview?.dry_run && (
                    <Button
                        size="sm"
                        color="primary"
                        isDisabled={busy || disabled || (blockOnErrors && hasErrors)}
                        isLoading={busy}
                        onPress={() => run(false)}
                    >
                        {hasErrors ? 'Apply valid rows' : 'Apply import'}
                    </Button>
                )}
            </div>
            {blockOnErrors && hasErrors && (
                <p className="text-xs text-danger">Fix the rows with errors and preview again — nothing is saved while any row fails.</p>
            )}
            {preview && renderResult?.(preview)}
        </div>
    );
}
