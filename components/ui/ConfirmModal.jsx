/**
 * Confirm Modal Component
 * Reusable confirmation dialog with mobile-first design
 */

'use client';

import { AlertTriangle, Trash2, Info, CheckCircle } from '@/lib/icons';
import {
    Modal,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    Button,
} from '@/lib/heroui';
import { useMediaQuery } from '@/hooks/useMediaQuery';

const iconMap = {
    warning: { icon: AlertTriangle, color: 'text-yellow-500', bg: 'bg-yellow-100' },
    danger: { icon: Trash2, color: 'text-red-500', bg: 'bg-red-100' },
    info: { icon: Info, color: 'text-blue-500', bg: 'bg-blue-100' },
    success: { icon: CheckCircle, color: 'text-green-500', bg: 'bg-green-100' },
};

export default function ConfirmModal({
    isOpen,
    onClose,
    onOpenChange,
    onConfirm,
    title = 'Confirm Action',
    message: messageProp,
    description,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    type = 'warning',
    isLoading = false,
}) {
    const { icon: IconComponent, color, bg } = iconMap[type] || iconMap.warning;
    const message = messageProp ?? description ?? 'Are you sure you want to proceed?';

    const isMobile = useMediaQuery('(max-width: 639px)');

    const handleClose = () => {
        onClose?.();
        onOpenChange?.(false);
    };

    const getButtonColor = () => {
        switch (type) {
            case 'danger':
                return 'danger';
            case 'success':
                return 'success';
            case 'info':
                return 'primary';
            default:
                return 'warning';
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onOpenChange={onOpenChange}
            size={isMobile ? 'sheet' : 'sm'}
            placement={isMobile ? 'bottom' : 'center'}
            backdrop="opaque"
            hideCloseButton
            classNames={{
                backdrop: 'bg-black/50 backdrop-blur-sm',
                base: isMobile
                    ? 'max-h-[92dvh] bg-white shadow-2xl border-0'
                    : 'border border-gray-200 bg-white shadow-xl',
            }}
        >
            <ModalContent>
                {(modalOnClose) => (
                    <>
                        <ModalHeader className="flex flex-col items-center gap-2 pt-6">
                            <div className={`w-12 h-12 rounded-full ${bg} flex items-center justify-center`}>
                                <IconComponent className={`w-6 h-6 ${color}`} />
                            </div>
                            <span className="text-lg font-semibold text-gray-900">{title}</span>
                        </ModalHeader>
                        <ModalBody className="text-center px-6">
                            <p className="text-gray-600">{message}</p>
                        </ModalBody>
                        <ModalFooter className="flex flex-col sm:flex-row gap-2 pb-6 px-6">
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
                                color={getButtonColor()}
                                onPress={async () => {
                                    if (onConfirm) {
                                        await onConfirm();
                                    }
                                }}
                                isLoading={isLoading}
                                className="max-sm:min-h-11 w-full sm:w-auto order-1 sm:order-2"
                            >
                                {confirmLabel}
                            </Button>
                        </ModalFooter>
                    </>
                )}
            </ModalContent>
        </Modal>
    );
}
