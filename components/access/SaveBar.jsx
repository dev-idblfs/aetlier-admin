/**
 * SaveBar — sticky "N unsaved changes · Discard / Save" bar for draft editors.
 * Pinned to the bottom of the viewport on every screen size (safe-area aware),
 * and only rendered while there is something to save.
 */
'use client';

import { Button } from '@/lib/heroui';
import { Save } from '@/lib/icons';

export default function SaveBar({ changes = 0, onSave, onDiscard, isSaving = false, saveLabel = 'Save changes', summary }) {
    if (!changes && !isSaving) return null;
    return (
        <div
            role="region"
            aria-label="Unsaved changes"
            className="sticky bottom-0 z-30 -mx-3 mt-4 border-t border-gray-200 bg-white/95 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur sm:mx-0 sm:rounded-xl sm:border"
        >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <p className="flex-1 text-sm text-gray-700">
                    <strong>{changes}</strong> unsaved change{changes === 1 ? '' : 's'}
                    {summary ? <span className="text-gray-500"> · {summary}</span> : null}
                </p>
                <div className="flex gap-2">
                    <Button variant="flat" className="min-h-11 flex-1 sm:flex-none" onPress={onDiscard} isDisabled={isSaving}>
                        Discard
                    </Button>
                    <Button
                        color="primary"
                        className="min-h-11 flex-1 sm:flex-none"
                        onPress={onSave}
                        isLoading={isSaving}
                        startContent={!isSaving ? <Save className="h-4 w-4" /> : null}
                    >
                        {saveLabel}
                    </Button>
                </div>
            </div>
        </div>
    );
}
