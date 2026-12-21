'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Button } from '@/lib/heroui';

export default function InvoiceEditError({ error, reset }) {
    const params = useParams();
    const id = Array.isArray(params?.id) ? params.id[0] : params?.id;

    useEffect(() => {
        console.error('Invoice edit error:', error);
    }, [error]);

    return (
        <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-4 text-center">
            <h2 className="text-xl font-semibold text-gray-900">Couldn&apos;t load the invoice editor</h2>
            <p className="max-w-md text-sm text-gray-600">
                Something went wrong while editing this invoice. Nothing was saved. Try again, or go back to the invoice.
            </p>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                <Button color="primary" onPress={() => reset()} className="min-h-11">
                    Retry
                </Button>
                <Button as={Link} href={id ? `/invoices/${id}` : '/invoices'} variant="flat" className="min-h-11">
                    {id ? 'Back to invoice' : 'Back to invoices'}
                </Button>
            </div>
        </div>
    );
}
