'use client';

import { Select, SelectItem } from '@/lib/heroui';
import { Alert, SectionCard } from '@/components/ui';
import { IMPORT_FIELDS } from './constants';

const NOT_MAPPED = '__not_mapped__';

export default function ImportMappingCard({ headers, mapping, problems, onChange, isUpdating }) {
    return (
        <SectionCard
            title="2. Match your columns"
            description={`We found ${headers.length} column${headers.length === 1 ? '' : 's'} in your file. Pick the one that holds each field. Leave a field unmapped if the file has no such column.`}
        >
            <div className="space-y-4">
                {problems.length > 0 && (
                    <Alert
                        variant="warning"
                        title="Map these before importing"
                        message={problems.join(' · ')}
                    />
                )}

                <div className="grid gap-4 md:grid-cols-2">
                    {IMPORT_FIELDS.map((field) => (
                        <Select
                            key={field.key}
                            label={field.label}
                            description={field.hint}
                            placeholder="Not mapped"
                            selectedKeys={mapping[field.key] ? [mapping[field.key]] : [NOT_MAPPED]}
                            onSelectionChange={(keys) => {
                                const picked = Array.from(keys)[0];
                                onChange(field.key, !picked || picked === NOT_MAPPED ? null : picked);
                            }}
                            isDisabled={isUpdating}
                        >
                            {[
                                <SelectItem key={NOT_MAPPED} value={NOT_MAPPED}>Not mapped</SelectItem>,
                                ...headers.map((header) => (
                                    <SelectItem key={header} value={header}>{header}</SelectItem>
                                )),
                            ]}
                        </Select>
                    ))}
                </div>
            </div>
        </SectionCard>
    );
}
