'use client';

/** Copy a short link and download its QR code. */
import { useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Button } from '@/lib/heroui';
import { Copy, Download } from '@/lib/icons';
import { DetailModal } from '@/components/ui';
import { copyText } from '@/features/vouchers/voucherUtils';

export default function LinkShareModal({ link, isOpen, onOpenChange }) {
    const canvasRef = useRef(null);

    const downloadQr = () => {
        const canvas = canvasRef.current?.querySelector('canvas');
        if (!canvas || !link) return;
        const anchor = document.createElement('a');
        anchor.href = canvas.toDataURL('image/png');
        anchor.download = `${link.slug}-qr.png`;
        anchor.click();
    };

    return (
        <DetailModal isOpen={isOpen} onOpenChange={onOpenChange} title="Share link" showEdit={false} size="md">
            {link && (
                <div className="space-y-4 text-center">
                    <div ref={canvasRef} className="inline-block rounded-lg border border-gray-200 bg-white p-3">
                        <QRCodeCanvas value={link.short_url} size={192} marginSize={1} level="M" />
                    </div>
                    <p className="break-all font-mono text-sm text-gray-800">{link.short_url}</p>
                    <div className="flex flex-wrap justify-center gap-2">
                        <Button size="sm" color="primary" startContent={<Copy className="w-4 h-4" />}
                            onPress={() => copyText(link.short_url, 'Link')}>Copy link</Button>
                        <Button size="sm" variant="flat" startContent={<Download className="w-4 h-4" />}
                            onPress={downloadQr}>Download QR</Button>
                    </div>
                </div>
            )}
        </DetailModal>
    );
}
