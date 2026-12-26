/**
 * The optional extras every DataTable shares: bulk actions on selected rows,
 * a column picker, a sort picker for card view and in-page search helpers.
 */
'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Checkbox } from '@/lib/heroui';
import { X } from '@/lib/icons';
import ConfirmModal from './ConfirmModal';

export const isPlainValue = (value) => ['string', 'number', 'boolean'].includes(typeof value);

/** Text of a row's values (not its keys), for in-page search. */
export const rowText = (value, depth = 0) => {
    if (isPlainValue(value)) return String(value).toLowerCase();
    if (!value || typeof value !== 'object' || depth > 2) return '';
    return Object.values(value).map((v) => rowText(v, depth + 1)).join(' ');
};

export const compareValues = (a, b) => {
    if (a == null || a === '') return b == null || b === '' ? 0 : 1;
    if (b == null || b === '') return -1;
    return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
};

const listeners = new Set();
const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};
const readStored = (key) => {
    try {
        return window.localStorage.getItem(key) || '[]';
    } catch {
        return '[]';
    }
};

/** Hidden column keys, remembered in this browser. */
export function useHiddenColumns(storageKey) {
    const stored = useSyncExternalStore(subscribe, () => readStored(storageKey), () => '[]');
    const hidden = useMemo(() => {
        try {
            return new Set(JSON.parse(stored));
        } catch {
            return new Set();
        }
    }, [stored]);
    const toggle = (key) => {
        const next = new Set(hidden);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        try {
            window.localStorage.setItem(storageKey, JSON.stringify([...next]));
        } catch { /* storage unavailable */ }
        listeners.forEach((listener) => listener());
    };
    return [hidden, toggle];
}

/**
 * Bar plus confirmation for `bulkActions`:
 * `{ key, label, icon?, danger?, isEligible?(row), run(row) => Promise, confirm?: { title, message } }`.
 * Rows are processed one at a time, so one failure never stops the rest.
 */
export function TableBulkBar({ actions, rows, onClear }) {
    const [pending, setPending] = useState(null); // { action, targets }
    const [running, setRunning] = useState(false);
    if (!rows.length && !pending) return null;

    const run = async () => {
        const { action, targets } = pending;
        setRunning(true);
        let failed = 0;
        let reason = '';
        for (const row of targets) {
            try {
                await action.run(row);
            } catch (error) {
                failed += 1;
                const detail = error?.data?.detail;
                if (!reason && typeof detail === 'string') reason = detail;
            }
        }
        setRunning(false);
        setPending(null);
        onClear();
        const done = targets.length - failed;
        if (done) toast.success(`${action.label}: ${done} done`);
        if (failed) toast.error(`${failed} could not be processed${reason ? `: ${reason}` : ''}`);
    };

    return (
        <>
            <div role="toolbar" aria-label="Bulk actions"
                className="sticky bottom-2 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-primary-200 bg-primary-50 px-3 py-2 shadow-md lg:static lg:shadow-none">
                <span className="text-sm font-medium text-gray-700" aria-live="polite">{rows.length} selected</span>
                <div className="ms-auto flex flex-wrap items-center gap-2">
                    {actions.map((action) => {
                        const targets = rows.filter((row) => action.isEligible?.(row) ?? true);
                        if (!targets.length) return null;
                        return (
                            <Button key={action.key} size="sm" variant="flat" color={action.danger ? 'danger' : 'primary'}
                                className="min-h-11 sm:min-h-8" startContent={action.icon}
                                onPress={() => setPending({ action, targets })}>
                                {action.label} ({targets.length})
                            </Button>
                        );
                    })}
                    <Button size="sm" variant="light" className="min-h-11 sm:min-h-8" startContent={<X className="h-4 w-4" />} onPress={onClear}>
                        Clear
                    </Button>
                </div>
            </div>
            <ConfirmModal
                isOpen={Boolean(pending)}
                onOpenChange={(open) => { if (!open && !running) setPending(null); }}
                onConfirm={run}
                isLoading={running}
                type={pending?.action.danger ? 'danger' : 'warning'}
                title={pending ? `${pending.action.label} ${pending.targets.length} selected?` : ''}
                message={pending?.action.confirm || 'This applies to every selected row.'}
                confirmLabel={pending?.action.label}
            />
        </>
    );
}

/** "Columns" menu; closes on outside click or Escape. */
export function ColumnPicker({ columns, hidden, onToggle }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        if (!open) return undefined;
        const close = (event) => {
            if (event.key === 'Escape' || (event.type === 'pointerdown' && !ref.current?.contains(event.target))) setOpen(false);
        };
        document.addEventListener('pointerdown', close);
        document.addEventListener('keydown', close);
        return () => {
            document.removeEventListener('pointerdown', close);
            document.removeEventListener('keydown', close);
        };
    }, [open]);

    return (
        <div ref={ref} className="relative">
            <Button size="sm" variant="flat" className="min-h-11 sm:min-h-8" aria-expanded={open} onPress={() => setOpen((v) => !v)}>
                Columns{hidden.size ? ` (${columns.length - hidden.size}/${columns.length})` : ''}
            </Button>
            {open ? (
                <div className="absolute end-0 z-30 mt-1 max-h-72 w-52 space-y-1 overflow-y-auto rounded-xl border border-gray-200 bg-white p-2 shadow-lg">
                    {columns.map((column) => (
                        <div key={column.key} className="flex min-h-9 items-center px-1">
                            <Checkbox isSelected={!hidden.has(column.key)} onValueChange={() => onToggle(column.key)}>
                                {column.label}
                            </Checkbox>
                        </div>
                    ))}
                </div>
            ) : null}
        </div>
    );
}
