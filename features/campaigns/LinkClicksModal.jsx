'use client';

/** Paginated click log of a link: who clicked (signed in or anonymous), where, and where they landed. */
import { useState } from 'react';
import { Button, Chip, Spinner } from '@/lib/heroui';
import { Alert, DetailModal, EntityLink } from '@/components/ui';
import useEntityHref from '@/hooks/useEntityHref';
import { useSelector } from 'react-redux';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { useGetLinkClicksQuery } from '@/redux/services/campaignsApi';
import { apiError, formatInstant } from '@/features/marketplace/format';

const PAGE_SIZE = 50;

function ClicksBody({ link }) {
    const hrefFor = useEntityHref();
    const user = useSelector((state) => state.auth.user);
    const canView = hasPermission(user, PERMISSIONS.CAMPAIGN_READ_ANY);
    const [offset, setOffset] = useState(0);
    const { data, isLoading, isFetching, error } = useGetLinkClicksQuery(
        { id: link.id, limit: PAGE_SIZE, offset },
        { skip: !canView },
    );
    const items = data?.items || [];
    const total = data?.total ?? 0;

    return (
        <div className="space-y-3">
            <p className="text-xs text-gray-500">
                Visitors opening links inside Instagram, WhatsApp or other in-app browsers usually show as Anonymous
                because those apps do not share the site login.
            </p>
            {isLoading && <div className="flex justify-center py-6"><Spinner /></div>}
            {error && <Alert variant="danger" message={apiError(error, 'Could not load clicks')} />}
            {!isLoading && !error && items.length === 0 && <p className="text-sm text-gray-500">No clicks yet.</p>}
            {items.length > 0 && (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="text-xs text-gray-500">
                            <tr>
                                <th className="py-2 pr-3 font-medium">Time</th>
                                <th className="py-2 pr-3 font-medium">Person</th>
                                <th className="py-2 pr-3 font-medium">Location</th>
                                <th className="py-2 font-medium">Landed on</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((c) => (
                                <tr key={c.id} className="border-t border-gray-100 align-top">
                                    <td className="whitespace-nowrap py-2 pr-3">{formatInstant(c.created_at)}</td>
                                    <td className="py-2 pr-3">
                                        {c.user_name
                                            ? <EntityLink href={hrefFor('users', c.user_id)}>{c.user_name}</EntityLink>
                                            : <span className="text-gray-400">Anonymous</span>}
                                        {c.is_unique && <Chip size="sm" color="success" variant="flat" className="ml-2">Unique</Chip>}
                                    </td>
                                    <td className="py-2 pr-3">{[c.region, c.country].filter(Boolean).join(', ') || '—'}</td>
                                    <td className="py-2">
                                        <span className="text-xs text-gray-500">{c.served === 'fallback' ? 'Fallback' : 'Destination'}</span>
                                        {c.destination_url && <p className="max-w-xs break-all text-xs text-gray-700">{c.destination_url}</p>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {total > PAGE_SIZE && (
                <div className="flex items-center justify-between text-xs text-gray-500">
                    <span>{offset + 1}–{Math.min(offset + PAGE_SIZE, total)} of {total}</span>
                    <div className="flex gap-2">
                        <Button size="sm" variant="flat" isDisabled={offset === 0 || isFetching}
                            onPress={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Previous</Button>
                        <Button size="sm" variant="flat" isDisabled={offset + PAGE_SIZE >= total || isFetching}
                            onPress={() => setOffset(offset + PAGE_SIZE)}>Next</Button>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function LinkClicksModal({ link, isOpen, onOpenChange }) {
    return (
        <DetailModal isOpen={isOpen} onOpenChange={onOpenChange} title="Click log" showEdit={false} size="3xl">
            {isOpen && link?.id && <ClicksBody key={link.id} link={link} />}
        </DetailModal>
    );
}
