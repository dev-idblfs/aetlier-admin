/**
 * MobileActionBar — page actions pinned to the bottom of the screen on phones (< md).
 * Rendered once by AdminLayout from data a page registers via PageHeader `mobileActions`.
 * Shows at most two buttons: the primary action plus either the single other action
 * or a "More" menu holding the rest. Hidden from md up, where actions live in the header.
 *
 * action: { label, onPress | onClick, color, variant, icon, loading, disabled }
 */

'use client';

import { Button, Dropdown, DropdownTrigger, DropdownMenu, DropdownItem } from '@/lib/heroui';
import { MoreVertical } from '@/lib/icons';

const run = (action) => (action?.onPress || action?.onClick)?.();

export default function MobileActionBar({ actions = [] }) {
    if (!actions.length) return null;

    const primaryIndex = Math.max(actions.findIndex((a) => a.color === 'primary'), 0);
    const primary = actions[primaryIndex];
    const others = actions.filter((_, i) => i !== primaryIndex);

    return (
        <div
            className="kb-aware-bottom md:hidden fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white/95 backdrop-blur px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.06)]"
            role="toolbar"
            aria-label="Page actions"
        >
            <div className="flex items-center gap-2">
                {others.length === 1 && (
                    <Button
                        variant={others[0].variant || 'flat'}
                        color={others[0].color || 'default'}
                        startContent={others[0].icon}
                        isLoading={others[0].loading}
                        isDisabled={others[0].disabled}
                        onPress={() => run(others[0])}
                        className="min-h-11 flex-1"
                    >
                        {others[0].label}
                    </Button>
                )}
                {others.length > 1 && (
                    <Dropdown placement="top-start">
                        <DropdownTrigger>
                            <Button variant="flat" className="min-h-11 shrink-0" startContent={<MoreVertical className="w-4 h-4" />}>
                                More
                            </Button>
                        </DropdownTrigger>
                        <DropdownMenu aria-label="More actions">
                            {others.map((action, index) => (
                                <DropdownItem
                                    key={`${action.label}-${index}`}
                                    id={`${action.label}-${index}`}
                                    color={action.color === 'danger' ? 'danger' : 'default'}
                                    className={action.color === 'danger' ? 'text-danger' : undefined}
                                    startContent={action.icon}
                                    isDisabled={action.disabled || action.loading}
                                    onPress={() => run(action)}
                                >
                                    {action.label}
                                </DropdownItem>
                            ))}
                        </DropdownMenu>
                    </Dropdown>
                )}
                <Button
                    color={primary.color || 'primary'}
                    variant={primary.variant || 'solid'}
                    startContent={primary.icon}
                    isLoading={primary.loading}
                    isDisabled={primary.disabled}
                    onPress={() => run(primary)}
                    className="min-h-11 flex-1"
                >
                    {primary.label}
                </Button>
            </div>
        </div>
    );
}
