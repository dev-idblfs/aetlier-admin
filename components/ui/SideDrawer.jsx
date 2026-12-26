/**
 * SideDrawer — right-hand panel (HeroUI Drawer) for quick tasks without leaving the page.
 * It renders in a portal, but React events still bubble to the caller: do not put a
 * <form> inside when the drawer itself may sit within another form.
 */

'use client';

import { Drawer } from '@/lib/heroui';

export default function SideDrawer({ isOpen, onOpenChange, title, footer, children }) {
    return (
        <Drawer.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
            <Drawer.Content placement="right">
                <Drawer.Dialog className="h-full w-full max-w-full bg-white p-4 sm:max-w-lg sm:p-6">
                    <Drawer.CloseTrigger aria-label="Close" className="end-3 top-3" />
                    <Drawer.Header className="pe-10">
                        <Drawer.Heading>{title}</Drawer.Heading>
                    </Drawer.Header>
                    <Drawer.Body className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-4">
                        {children}
                    </Drawer.Body>
                    {footer ? (
                        <Drawer.Footer className="flex flex-col gap-2 sm:flex-row sm:justify-end">{footer}</Drawer.Footer>
                    ) : null}
                </Drawer.Dialog>
            </Drawer.Content>
        </Drawer.Backdrop>
    );
}
