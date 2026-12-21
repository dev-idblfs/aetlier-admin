'use client';

import { useRef } from 'react';
import { toast } from 'react-hot-toast';
import { Upload, FileText } from '@/lib/icons';
import { Button, Input, Select, SelectItem } from '@/lib/heroui';
import { SectionCard } from '@/components/ui';
import { DUPLICATE_OPTIONS } from './constants';

const MAX_BYTES = 5 * 1024 * 1024;

export default function ImportFileCard({
    file,
    onFileSelect,
    defaultCountryCode,
    onDefaultCountryCodeChange,
    onDuplicate,
    onDuplicateChange,
    onPreview,
    isPreviewing,
}) {
    const inputRef = useRef(null);

    const handlePick = (event) => {
        const picked = event.target.files?.[0];
        event.target.value = '';
        if (!picked) return;
        if (!picked.name.toLowerCase().endsWith('.csv')) {
            toast.error('Choose a .csv file');
            return;
        }
        if (picked.size > MAX_BYTES) {
            toast.error('File must be 5 MB or smaller');
            return;
        }
        onFileSelect(picked);
    };

    return (
        <SectionCard
            title="1. Choose a file"
            description="Upload a CSV with a header row. Column names can be anything; you map them in the next step."
        >
            <div className="space-y-4">
                <input
                    ref={inputRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={handlePick}
                />

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Button
                        variant="flat"
                        startContent={<Upload className="w-4 h-4" />}
                        onPress={() => inputRef.current?.click()}
                        className="min-h-11 w-full sm:w-auto"
                    >
                        {file ? 'Choose another file' : 'Choose CSV file'}
                    </Button>
                    {file ? (
                        <div className="flex items-center gap-2 text-sm text-gray-700 min-w-0">
                            <FileText className="w-4 h-4 shrink-0 text-gray-500" />
                            <span className="truncate min-w-0">{file.name}</span>
                            <span className="text-gray-400 shrink-0">
                                ({Math.max(1, Math.round(file.size / 1024))} KB)
                            </span>
                        </div>
                    ) : (
                        <span className="text-sm text-gray-500">No file chosen</span>
                    )}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                    <Input
                        label="Default country code"
                        description="Dial code (no +) for numbers without +44 style prefix"
                        value={defaultCountryCode}
                        onValueChange={onDefaultCountryCodeChange}
                        maxLength={3}
                        inputMode="numeric"
                    />
                    <Select
                        label="When a patient already exists"
                        selectedKeys={[onDuplicate]}
                        onSelectionChange={(keys) => onDuplicateChange(Array.from(keys)[0] || 'skip')}
                    >
                        {DUPLICATE_OPTIONS.map((option) => (
                            <SelectItem key={option.key} value={option.key}>
                                {option.label}
                            </SelectItem>
                        ))}
                    </Select>
                </div>

                <div className="flex sm:justify-end">
                    <Button
                        color="primary"
                        onPress={onPreview}
                        isDisabled={!file || isPreviewing}
                        isLoading={isPreviewing}
                        className="min-h-11 w-full sm:w-auto"
                    >
                        Preview import
                    </Button>
                </div>
            </div>
        </SectionCard>
    );
}
