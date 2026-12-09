/**
 * Export Modal
 * Pick which columns go into a CSV export of a list. Basic columns start selected.
 */

'use client';

import { useState } from 'react';
import { Download } from '@/lib/icons';
import {
    Modal,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    Button,
    Checkbox,
} from '@/lib/heroui';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { basicColumnKeys } from '@/constants/exportColumns';

export default function ExportModal({
    isOpen,
    onOpenChange,
    title = 'Export',
    description,
    columns,
    onExport,
    isLoading = false,
    basicLabel = 'Basic only',
}) {
    const isMobile = useMediaQuery('(max-width: 639px)');
    const [selected, setSelected] = useState(() => new Set(basicColumnKeys(columns)));

    const allSelected = selected.size === columns.length;

    const toggle = (key, isOn) => {
        setSelected((prev) => {
            const next = new Set(prev);
            if (isOn) next.add(key);
            else next.delete(key);
            return next;
        });
    };

    const handleExport = () => {
        // Keep catalog order so the CSV columns read naturally.
        onExport(columns.filter((col) => selected.has(col.key)).map((col) => col.key));
    };

    return (
        <Modal
            isOpen={isOpen}
            onOpenChange={onOpenChange}
            size={isMobile ? 'sheet' : 'lg'}
            placement={isMobile ? 'bottom' : 'center'}
            backdrop="opaque"
            classNames={{
                backdrop: 'bg-black/50 backdrop-blur-sm',
                base: isMobile
                    ? 'max-h-[92dvh] bg-white shadow-2xl border-0'
                    : 'border border-gray-200 bg-white shadow-xl',
            }}
        >
            <ModalContent>
                {(close) => (
                    <>
                        <ModalHeader className="flex flex-col gap-1">
                            <span className="text-lg font-semibold text-gray-900">{title}</span>
                            {description && (
                                <span className="text-sm font-normal text-gray-500">{description}</span>
                            )}
                        </ModalHeader>
                        <ModalBody>
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                <span className="text-sm font-medium text-gray-700">
                                    Columns ({selected.size} of {columns.length})
                                </span>
                                <div className="flex gap-1">
                                    <Button
                                        size="sm"
                                        variant="light"
                                        onPress={() => setSelected(new Set(basicColumnKeys(columns)))}
                                    >
                                        {basicLabel}
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="light"
                                        onPress={() => setSelected(
                                            allSelected ? new Set() : new Set(columns.map((col) => col.key)),
                                        )}
                                    >
                                        {allSelected ? 'Clear all' : 'Select all'}
                                    </Button>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                                {columns.map((col) => (
                                    <Checkbox
                                        key={col.key}
                                        isSelected={selected.has(col.key)}
                                        onValueChange={(isOn) => toggle(col.key, isOn)}
                                        className="min-h-11"
                                    >
                                        {col.label}
                                    </Checkbox>
                                ))}
                            </div>
                        </ModalBody>
                        <ModalFooter className="flex flex-col sm:flex-row gap-2">
                            <Button
                                variant="flat"
                                onPress={close}
                                isDisabled={isLoading}
                                className="w-full sm:w-auto order-2 sm:order-1"
                            >
                                Cancel
                            </Button>
                            <Button
                                color="primary"
                                startContent={<Download className="w-4 h-4" />}
                                onPress={handleExport}
                                isLoading={isLoading}
                                isDisabled={selected.size === 0}
                                className="w-full sm:w-auto order-1 sm:order-2"
                            >
                                Download CSV
                            </Button>
                        </ModalFooter>
                    </>
                )}
            </ModalContent>
        </Modal>
    );
}
