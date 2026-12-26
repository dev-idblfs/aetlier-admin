/**
 * "Create it from here": any picker can open the form for the thing it is missing
 * on top of the current screen, and gets the new record back to select it.
 *
 *   const quickCreate = useQuickCreate();
 *   const audience = await quickCreate.open('audience'); // null when closed
 *
 * Popups stack, so a form opened this way can open another one. The screen
 * underneath stays mounted and keeps everything already typed.
 */
'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Button } from '@/lib/heroui';
import { Plus } from '@/lib/icons';
import { hasPermission } from '@/utils/permissions';
import { cn } from '@/utils/cn';
import { QUICK_CREATE } from './registry';

const QuickCreateContext = createContext(null);

export function QuickCreateProvider({ children }) {
    const user = useSelector((s) => s.auth.user);
    const [stack, setStack] = useState([]);
    const pending = useRef(new Map());
    const nextId = useRef(0);

    const finish = useCallback((id, record) => {
        const resolve = pending.current.get(id);
        if (!resolve) return;
        pending.current.delete(id);
        setStack((entries) => entries.filter((entry) => entry.id !== id));
        resolve(record);
    }, []);

    const value = useMemo(() => {
        const can = (type) => hasPermission(user, QUICK_CREATE[type].permission);
        const open = (type, options = {}) => new Promise((resolve) => {
            nextId.current += 1;
            const id = nextId.current;
            pending.current.set(id, resolve);
            setStack((entries) => [...entries, { id, type, options }]);
        });
        return { can, open };
    }, [user]);

    return (
        <QuickCreateContext.Provider value={value}>
            {children}
            {stack.map(({ id, type, options }) => {
                const { Component } = QUICK_CREATE[type];
                return (
                    <Component
                        key={id}
                        options={options}
                        onDone={(record) => finish(id, record)}
                        onClose={() => finish(id, null)}
                    />
                );
            })}
        </QuickCreateContext.Provider>
    );
}

export const useQuickCreate = () => useContext(QuickCreateContext);

/** "+ New …" under a picker. Hidden when the user may not create that thing. */
export function CreateNewButton({ type, options, onCreated, label, className, isDisabled }) {
    const quickCreate = useQuickCreate();
    if (!quickCreate?.can(type)) return null;
    return (
        <Button
            type="button"
            size="sm"
            variant="light"
            color="primary"
            isDisabled={isDisabled}
            className={cn('min-h-11 self-start px-2 sm:min-h-8', className)}
            startContent={<Plus className="h-4 w-4" />}
            onPress={async () => {
                const record = await quickCreate.open(type, options);
                if (record) onCreated?.(record);
            }}
        >
            {label || QUICK_CREATE[type].label}
        </Button>
    );
}
