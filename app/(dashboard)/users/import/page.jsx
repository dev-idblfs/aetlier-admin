/**
 * Import patients from CSV: choose file → review column mapping and preview → confirm.
 * Commit always uses the options the reviewed preview was run with (see `previewOptions`).
 */

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Button, useDisclosure } from '@/lib/heroui';
import { ListPageLayout, ConfirmModal, Alert } from '@/components/ui';
import {
    usePreviewUserImportMutation,
    useImportUsersMutation,
} from '@/redux/services/api';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import ImportFileCard from '@/features/users/import/ImportFileCard';
import ImportMappingCard from '@/features/users/import/ImportMappingCard';
import ImportResultCard from '@/features/users/import/ImportResultCard';
import { cleanMapping } from '@/features/users/import/constants';

function buildForm(file, { countryCode, duplicate, mapping }) {
    const form = new FormData();
    form.append('file', file);
    form.append('default_country_code', countryCode.trim() || '91');
    form.append('on_duplicate', duplicate);
    // null = let the server auto-detect; {} = the user cleared every field (explicit).
    if (mapping) form.append('mapping', JSON.stringify(cleanMapping(mapping)));
    return form;
}

export default function UserImportPage() {
    const router = useRouter();
    const authUser = useSelector((s) => s.auth.user);
    const canCreate = hasPermission(authUser, PERMISSIONS.USER_CREATE);

    const [file, setFile] = useState(null);
    const [countryCode, setCountryCode] = useState('91');
    const [duplicate, setDuplicate] = useState('skip');

    // Snapshot of what the current preview was run with; commit uses exactly this.
    const [previewOptions, setPreviewOptions] = useState(null);
    const [report, setReport] = useState(null);
    const [headers, setHeaders] = useState([]);
    const [mapping, setMapping] = useState({});
    const [result, setResult] = useState(null);

    const { isOpen, onOpen, onOpenChange, onClose } = useDisclosure();
    const [previewUserImport, { isLoading: isPreviewing }] = usePreviewUserImportMutation();
    const [importUsers, { isLoading: isImporting }] = useImportUsersMutation();

    const runPreview = async (source, nextMapping) => {
        const options = { countryCode, duplicate, mapping: nextMapping };
        try {
            const res = await previewUserImport(buildForm(source, options)).unwrap();
            setReport(res);
            setHeaders(res.headers);
            setMapping(res.mapping);
            setPreviewOptions({ countryCode, duplicate, fileName: source.name });
            setResult(null);
        } catch (error) {
            toast.error(error?.data?.detail || 'Could not read this file');
        }
    };

    const handleFileSelect = (picked) => {
        setFile(picked);
        setReport(null);
        setPreviewOptions(null);
        setResult(null);
        setMapping({});
    };

    const handlePreview = () => runPreview(file, report ? mapping : null);

    const handleMappingChange = (key, header) => {
        const next = { ...mapping };
        if (header) next[key] = header;
        else delete next[key];
        setMapping(next);
        runPreview(file, next);
    };

    const handleConfirmImport = async () => {
        try {
            const res = await importUsers(buildForm(file, { ...previewOptions, mapping })).unwrap();
            setResult(res);
            setReport(null);
            toast.success(`${res.created} created, ${res.updated} updated`);
        } catch (error) {
            toast.error(error?.data?.detail || 'Import failed. Nothing was changed.');
        } finally {
            onClose();
        }
    };

    const resetAll = () => {
        setFile(null);
        setReport(null);
        setPreviewOptions(null);
        setResult(null);
        setMapping({});
        setHeaders([]);
    };

    if (!canCreate) {
        return (
            <ListPageLayout title="Import patients" breadcrumbs={[{ label: 'Users', href: '/users' }, { label: 'Import' }]}>
                <Alert variant="danger" title="No access" message="You need permission to create users to import them." />
            </ListPageLayout>
        );
    }

    const optionsChanged = Boolean(
        previewOptions &&
        (previewOptions.countryCode !== countryCode || previewOptions.duplicate !== duplicate),
    );
    const problems = report?.problems || [];
    const toWrite = report ? report.created + report.updated : 0;
    const canImport = Boolean(report) && problems.length === 0 && toWrite > 0 && !optionsChanged && !isPreviewing;

    return (
        <ListPageLayout
            title="Import patients"
            description="Bulk-create patients from a CSV file"
            breadcrumbs={[{ label: 'Users', href: '/users' }, { label: 'Import' }]}
        >
            <div className="space-y-4">
                <ImportFileCard
                    file={file}
                    onFileSelect={handleFileSelect}
                    defaultCountryCode={countryCode}
                    onDefaultCountryCodeChange={setCountryCode}
                    onDuplicate={duplicate}
                    onDuplicateChange={setDuplicate}
                    onPreview={handlePreview}
                    isPreviewing={isPreviewing}
                />

                {optionsChanged && (
                    <Alert
                        variant="warning"
                        title="Preview is out of date"
                        message="You changed the options. Run the preview again before importing."
                    />
                )}

                {report && (
                    <ImportMappingCard
                        headers={headers}
                        mapping={mapping}
                        problems={problems}
                        onChange={handleMappingChange}
                        isUpdating={isPreviewing}
                    />
                )}

                {report && problems.length === 0 && (
                    <ImportResultCard
                        title="3. Review and import"
                        description="Nothing is saved until you confirm. Rows marked Error are not imported."
                        report={report}
                        footer={
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <p className="text-sm text-gray-600">
                                    {optionsChanged
                                        ? 'Run the preview again to import with the new options.'
                                        : `${report.created} new and ${report.updated} existing patient${report.updated === 1 ? '' : 's'} will be written.`}
                                </p>
                                <Button
                                    color="primary"
                                    onPress={onOpen}
                                    isDisabled={!canImport}
                                    className="min-h-11 w-full sm:w-auto"
                                >
                                    Import {toWrite} {toWrite === 1 ? 'row' : 'rows'}
                                </Button>
                            </div>
                        }
                    />
                )}

                {result && (
                    <ImportResultCard
                        title="Import finished"
                        description={`${result.total_rows} rows read from ${previewOptions?.fileName || 'your file'}.`}
                        report={result}
                        footer={
                            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                                <Button variant="flat" onPress={resetAll} className="min-h-11 w-full sm:w-auto">
                                    Import another file
                                </Button>
                                <Button color="primary" onPress={() => router.push('/users')} className="min-h-11 w-full sm:w-auto">
                                    Back to users
                                </Button>
                            </div>
                        }
                    />
                )}
            </div>

            <ConfirmModal
                isOpen={isOpen}
                onOpenChange={onOpenChange}
                onClose={onClose}
                onConfirm={handleConfirmImport}
                title="Import patients?"
                message={`${report?.created || 0} new patient${report?.created === 1 ? '' : 's'} will be created and ${report?.updated || 0} existing record${report?.updated === 1 ? '' : 's'} updated. Existing patients are never overwritten beyond empty fields.`}
                confirmLabel="Import"
                isLoading={isImporting}
            />
        </ListPageLayout>
    );
}
