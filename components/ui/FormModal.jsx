/**
 * Form Modal Component
 * Reusable modal wrapper for forms with mobile-first design
 */

'use client';

import {
    Modal,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    Button,
} from '@/lib/heroui';

import { useMediaQuery } from '@/hooks/useMediaQuery';

export default function FormModal({
    isOpen,
    onOpenChange,
    onClose,
    onSubmit,
    title,
    children,
    submitLabel = 'Save',
    cancelLabel = 'Cancel',
    isLoading = false,
    isDisabled = false,
    size = 'lg',
    showFooter = true,
    submitColor = 'primary',
    scrollBehavior = 'inside',
}) {
    const isMobile = useMediaQuery('(max-width: 639px)');

    const handleClose = () => {
        onClose?.();
        onOpenChange?.(false);
    };

    return (
        <Modal
            isOpen={isOpen}
            onOpenChange={onOpenChange}
            size={isMobile ? 'sheet' : size}
            scrollBehavior={scrollBehavior}
            placement={isMobile ? 'bottom' : 'center'}
            backdrop="opaque"
            classNames={{
                backdrop: 'bg-black/50 backdrop-blur-sm',
                base: isMobile
                    ? 'max-h-[92dvh] bg-white shadow-2xl border-0'
                    : 'border border-gray-200 bg-white shadow-xl',
                header: 'border-b border-gray-100 pb-3',
                body: 'py-4',
                footer: 'border-t border-gray-100 pt-4',
            }}
        >
            <ModalContent>
                {(modalOnClose) => (
                    <>
                        <ModalHeader className="text-lg font-semibold">
                            {title}
                        </ModalHeader>
                        <ModalBody>
                            {children}
                        </ModalBody>
                        {showFooter && (
                            <ModalFooter className="flex flex-col sm:flex-row gap-2">
                                <Button
                                    variant="flat"
                                    onPress={() => {
                                        handleClose();
                                        modalOnClose();
                                    }}
                                    className="max-sm:min-h-11 w-full sm:w-auto order-2 sm:order-1"
                                    isDisabled={isLoading}
                                >
                                    {cancelLabel}
                                </Button>
                                <Button
                                    color={submitColor}
                                    onPress={onSubmit}
                                    isLoading={isLoading}
                                    isDisabled={isDisabled || isLoading}
                                    className="max-sm:min-h-11 w-full sm:w-auto order-1 sm:order-2"
                                >
                                    {submitLabel}
                                </Button>
                            </ModalFooter>
                        )}
                    </>
                )}
            </ModalContent>
        </Modal>
    );
}
