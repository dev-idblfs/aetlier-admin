/**
 * FormCompactCard — single full-width card for dense create/edit forms.
 * The footer sticks to the bottom of the screen on phones. Keep the card
 * `overflow-clip` (not `overflow-hidden`): hidden creates a scroll container,
 * which pins the sticky footer inside the card so it never actually sticks.
 */

'use client';

import Card from './Card';
import { cn } from '@/utils/cn';

export default function FormCompactCard({ children, footer, className = '' }) {
    return (
        <Card padding="none" className={cn('overflow-clip min-w-0', className)}>
            <div className="px-3 sm:px-4 py-2.5 sm:py-3 space-y-3 sm:space-y-4">{children}</div>
            {footer && (
                <div
                    className={cn(
                        'border-t border-gray-100 px-3 sm:px-4 py-3',
                        'flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2',
                        'max-md:sticky max-md:bottom-0 max-md:z-20 max-md:bg-white max-md:rounded-b-2xl',
                        'max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))]',
                        'max-md:shadow-[0_-4px_12px_rgba(0,0,0,0.05)]'
                    )}
                >
                    {footer}
                </div>
            )}
        </Card>
    );
}
