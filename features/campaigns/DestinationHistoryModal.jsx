'use client';

/** Past redirect destinations of a link (who changed it, when). */
import { Spinner } from '@/lib/heroui';
import { Alert, DetailModal } from '@/components/ui';
import { useGetLinkDestinationsQuery } from '@/redux/services/campaignsApi';
import { apiError, formatInstant } from '@/features/marketplace/format';

export default function DestinationHistoryModal({ link, isOpen, onOpenChange }) {
    const { data, isLoading, error } = useGetLinkDestinationsQuery(link?.id, { skip: !isOpen || !link?.id });
    const items = data?.items || [];

    return (
        <DetailModal isOpen={isOpen} onOpenChange={onOpenChange} title="Destination history" showEdit={false} size="lg">
            {isLoading && <div className="flex justify-center py-6"><Spinner /></div>}
            {error && <Alert variant="danger" message={apiError(error, 'Could not load history')} />}
            {!isLoading && !error && items.length === 0 && (
                <p className="text-sm text-gray-500">This link has not been redirected anywhere else.</p>
            )}
            <ol className="space-y-3">
                {items.map((item, index) => (
                    <li key={item.id} className="rounded-lg border border-gray-200 p-3">
                        <p className="break-all text-sm text-gray-900">
                            <span className="mr-2 rounded bg-gray-100 px-1.5 py-0.5 text-xs font-medium text-gray-600">
                                {item.kind === 'logged_in' ? 'Signed-in' : 'Main'}
                            </span>
                            {item.url}{index === 0 && <span className="ml-2 text-xs text-emerald-600">current</span>}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                            {formatInstant(item.created_at)}{item.changed_by_name ? ` · by ${item.changed_by_name}` : ''}
                        </p>
                    </li>
                ))}
            </ol>
        </DetailModal>
    );
}
