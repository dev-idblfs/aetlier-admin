'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/lib/heroui';

export default function DashboardError({ error, reset }) {
    useEffect(() => {
        console.error('Dashboard route error:', error);
    }, [error]);

    return (
        <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-4 text-center">
            <h2 className="text-xl font-semibold text-gray-900">Something went wrong</h2>
            <p className="max-w-md text-sm text-gray-600">
                This page hit an unexpected error. Your data has not been changed. Try again, or go back to the dashboard.
            </p>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                <Button color="primary" onPress={() => reset()} className="min-h-11">
                    Retry
                </Button>
                <Button as={Link} href="/" variant="flat" className="min-h-11">
                    Back to dashboard
                </Button>
            </div>
        </div>
    );
}
