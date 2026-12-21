/**
 * Coin voucher detail — share link, email, pause/resume/revoke, edit, claims and email history.
 */

'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Button, Input, Spinner, Tab, Tabs, Textarea, useDisclosure } from '@/lib/heroui';
import { Ban, Copy, ExternalLink, PauseCircle, PlayCircle, Send } from '@/lib/icons';
import {
    Alert,
    FormModal,
    ListPageLayout,
    RelatedLinks,
    EntityLink,
    ResponsiveTable,
    SectionCard,
    StatusBadge,
} from '@/components/ui';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { auditHistoryHref } from '@/components/audit/entityRoutes';
import {
    useGetVoucherDeliveriesQuery,
    useGetVoucherQuery,
    useGetVoucherRedemptionsQuery,
    useRevokeVoucherMutation,
    useUpdateVoucherMutation,
} from '@/redux/services/vouchersApi';
import { apiError, formatInstant } from '@/features/marketplace/format';
import SendVoucherEmailModal from '@/features/vouchers/SendVoucherEmailModal';
import {
    copyText,
    formatCoins,
    localInputToUtcIso,
    USAGE_LABELS,
    usageSummary,
    utcToLocalInput,
} from '@/features/vouchers/voucherUtils';

const LIVE = ['active', 'scheduled', 'paused'];

function Detail({ label, children }) {
    return (
        <div>
            <dt className="text-xs uppercase tracking-wide text-gray-500">{label}</dt>
            <dd className="mt-0.5 text-sm text-gray-900">{children || '—'}</dd>
        </div>
    );
}

function EditVoucherModal(props) {
    if (!props.voucher) return null;
    return <EditVoucherForm key={`${props.voucher.id}:${props.isOpen}`} {...props} />;
}

function EditVoucherForm({ voucher, isOpen, onOpenChange }) {
    const [form, setForm] = useState(() => ({
        title: voucher.title,
        badge_label: voucher.badge_label,
        message: voucher.message || '',
        coin_amount: String(Number(voucher.coin_amount)),
        max_redemptions: voucher.max_redemptions ? String(voucher.max_redemptions) : '',
        expires_at: utcToLocalInput(voucher.expires_at),
    }));
    const [update, { isLoading }] = useUpdateVoucherMutation();
    const claimed = (voucher.redemption_count || 0) > 0;

    const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

    const handleSave = async () => {
        const body = {
            title: form.title.trim(),
            badge_label: form.badge_label.trim(),
            message: form.message.trim(),
            expires_at: localInputToUtcIso(form.expires_at),
        };
        if (!claimed) body.coin_amount = form.coin_amount;
        if (voucher.usage_type === 'multi_use') body.max_redemptions = form.max_redemptions ? Number(form.max_redemptions) : null;
        try {
            await update({ id: voucher.id, ...body }).unwrap();
            toast.success('Voucher updated');
            onOpenChange(false);
        } catch (err) {
            toast.error(apiError(err, 'Could not update voucher'));
        }
    };

    return (
        <FormModal isOpen={isOpen} onOpenChange={onOpenChange} title="Edit voucher" onSubmit={handleSave}
            isLoading={isLoading} isDisabled={!form.title?.trim() || !(Number(form.coin_amount) > 0)}>
            <div className="space-y-4">
                <Input label="Title" value={form.title || ''} onValueChange={set('title')} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input label="Badge" value={form.badge_label || ''} onValueChange={set('badge_label')} />
                    <Input label="Coins" type="number" min="1" value={form.coin_amount || ''} onValueChange={set('coin_amount')}
                        isDisabled={claimed} description={claimed ? 'Locked — already claimed' : '1 coin = ₹1'} />
                    {voucher?.usage_type === 'multi_use' && (
                        <Input label="Max claims" type="number" min={voucher.redemption_count || 1} value={form.max_redemptions || ''}
                            onValueChange={set('max_redemptions')} description="Empty = unlimited" />
                    )}
                    <Input label="Claim by" type="datetime-local" value={form.expires_at || ''} onValueChange={set('expires_at')}
                        description="Empty = no expiry" />
                </div>
                <Textarea label="Message" minRows={2} value={form.message || ''} onValueChange={set('message')} />
            </div>
        </FormModal>
    );
}

export default function VoucherDetailPage() {
    const { id } = useParams();
    const user = useSelector((state) => state.auth.user);
    const canManage = hasPermission(user, PERMISSIONS.VOUCHER_MANAGE_ANY);
    const canView = hasPermission(user, PERMISSIONS.VOUCHER_READ_ANY);
    const canOpenUser = hasPermission(user, PERMISSIONS.USER_READ_ANY);
    const [tab, setTab] = useState('claims');

    const { data: voucher, isLoading, error } = useGetVoucherQuery(id, { skip: !canView });
    const { data: redemptions = [], isLoading: loadingClaims } = useGetVoucherRedemptionsQuery({ id, limit: 200 }, { skip: !canView });
    const { data: deliveries = [], isLoading: loadingEmails } = useGetVoucherDeliveriesQuery(id, {
        skip: !canView,
        pollingInterval: tab === 'emails' ? 15000 : 0,
    });

    const [update, { isLoading: updating }] = useUpdateVoucherMutation();
    const [revoke, { isLoading: revoking }] = useRevokeVoucherMutation();
    const email = useDisclosure();
    const edit = useDisclosure();
    const [revokeOpen, setRevokeOpen] = useState(false);
    const [revokeReason, setRevokeReason] = useState('');

    const setPaused = async (paused) => {
        try {
            await update({ id, status: paused ? 'paused' : 'active' }).unwrap();
            toast.success(paused ? 'Voucher paused' : 'Voucher resumed');
        } catch (err) {
            toast.error(apiError(err, 'Could not update voucher'));
        }
    };

    const handleRevoke = async () => {
        try {
            await revoke({ id, reason: revokeReason }).unwrap();
            toast.success('Voucher revoked');
            setRevokeOpen(false);
        } catch (err) {
            toast.error(apiError(err, 'Could not revoke voucher'));
        }
    };

    const live = voucher && LIVE.includes(voucher.effective_status);
    const actions = voucher && canManage && voucher.status !== 'revoked' ? (
        <div className="flex flex-wrap gap-2">
            {live && (
                <Button size="sm" color="primary" startContent={<Send className="w-4 h-4" />} onPress={email.onOpen}>
                    Send by email
                </Button>
            )}
            <Button size="sm" variant="bordered" onPress={edit.onOpen}>Edit</Button>
            {voucher.status === 'active' && live && (
                <Button size="sm" variant="bordered" startContent={<PauseCircle className="w-4 h-4" />}
                    isLoading={updating} onPress={() => setPaused(true)}>Pause</Button>
            )}
            {voucher.status === 'paused' && (
                <Button size="sm" variant="bordered" startContent={<PlayCircle className="w-4 h-4" />}
                    isLoading={updating} onPress={() => setPaused(false)}>Resume</Button>
            )}
            <Button size="sm" color="danger" variant="flat" startContent={<Ban className="w-4 h-4" />}
                onPress={() => setRevokeOpen(true)}>Revoke</Button>
        </div>
    ) : null;

    return (
        <ListPageLayout
            title={voucher?.title || 'Voucher'}
            breadcrumbs={[{ label: 'Vouchers', href: '/vouchers' }, { label: voucher?.title || '…' }]}
            actions={actions}
        >
            {!canView && <Alert variant="warning" message="You do not have permission to view vouchers." />}
            {error && <Alert variant="danger" title="Failed to load voucher" message={apiError(error)} />}
            {isLoading && <div className="flex justify-center py-12"><Spinner /></div>}
            {voucher && (
                <div className="space-y-6">
                    <RelatedLinks
                        title="Related records"
                        items={[
                            ...(canOpenUser && voucher.recipient_user_id
                                ? [{ label: voucher.recipient_name || voucher.recipient_email || 'Recipient', meta: 'Recipient', href: `/users/${voucher.recipient_user_id}` }] : []),
                            ...(auditHistoryHref(user, 'vouchers', id)
                                ? [{ label: 'Audit history', href: auditHistoryHref(user, 'vouchers', id) }] : []),
                        ]}
                    />
                    <SectionCard
                        title="Shareable claim link"
                        description="Anyone who opens it can claim the coins into their wallet after signing in."
                        headerAction={<StatusBadge status={voucher.effective_status} />}
                    >
                        <div className="flex flex-col sm:flex-row gap-2">
                            <Input aria-label="Claim link" readOnly value={voucher.claim_url} className="font-mono" />
                            <div className="flex flex-wrap gap-2">
                                <Button variant="bordered" startContent={<Copy className="w-4 h-4" />}
                                    onPress={() => copyText(voucher.claim_url, 'Claim link')}>Copy link</Button>
                                <Button variant="bordered" startContent={<Copy className="w-4 h-4" />}
                                    onPress={() => copyText(voucher.display_code, 'Code')}>Copy code</Button>
                                <Button variant="light" isIconOnly className="min-w-11 min-h-11 sm:min-w-8 sm:min-h-8" aria-label="Open claim page"
                                    onPress={() => window.open(voucher.claim_url, '_blank', 'noopener')}>
                                    <ExternalLink className="w-4 h-4" />
                                </Button>
                            </div>
                        </div>
                        <p className="mt-2 text-sm text-gray-600">
                            Code <span className="font-mono font-semibold">{voucher.display_code}</span>
                        </p>
                        {voucher.status === 'revoked' && (
                            <Alert className="mt-3" variant="danger" title="Revoked"
                                message={`${formatInstant(voucher.revoked_at)}${voucher.revoke_reason ? ` — ${voucher.revoke_reason}` : ''}`} />
                        )}
                    </SectionCard>

                    <SectionCard title="Details">
                        <dl className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <Detail label="Coins">{formatCoins(voucher.coin_amount)} (₹{formatCoins(voucher.coin_amount)})</Detail>
                            <Detail label="Usage">{USAGE_LABELS[voucher.usage_type]} · {usageSummary(voucher)}</Detail>
                            <Detail label="Reserved for">
                                {voucher.is_personal
                                    ? [voucher.recipient_name, voucher.recipient_email, voucher.recipient_phone].filter(Boolean).join(' · ')
                                    : 'Anyone with the link'}
                            </Detail>
                            <Detail label="Badge">{voucher.badge_label}</Detail>
                            <Detail label="Starts">{voucher.starts_at ? formatInstant(voucher.starts_at) : 'Immediately'}</Detail>
                            <Detail label="Claim by">{voucher.expires_at ? formatInstant(voucher.expires_at) : 'No expiry'}</Detail>
                            <Detail label="Coins valid for">{voucher.coin_validity_days} days after claiming</Detail>
                            <Detail label="Campaign">{voucher.campaign}</Detail>
                            <Detail label="Created">{formatInstant(voucher.created_at)}</Detail>
                        </dl>
                        {voucher.message && <p className="mt-4 text-sm text-gray-700">“{voucher.message}”</p>}
                    </SectionCard>

                    <Tabs aria-label="Voucher activity" selectedKey={tab} onSelectionChange={(k) => setTab(String(k))} variant="underlined">
                        <Tab key="claims" title={`Claims (${redemptions.length})`}>
                            <div className="pt-4">
                                <ResponsiveTable
                                    isLoading={loadingClaims}
                                    data={redemptions}
                                    columns={[
                                        {
                                            key: 'user',
                                            label: 'User',
                                            render: (r) => (
                                                <div>
                                                    {canOpenUser && r.user_id
                                                        ? <EntityLink href={`/users/${r.user_id}`}>{r.user_name || 'User'}</EntityLink>
                                                        : <p className="font-medium">{r.user_name || '—'}</p>}
                                                    <p className="text-xs text-gray-500">{r.user_email}</p>
                                                </div>
                                            ),
                                        },
                                        { key: 'amount', label: 'Coins', render: (r) => formatCoins(r.amount) },
                                        { key: 'redeemed_at', label: 'Claimed', render: (r) => formatInstant(r.redeemed_at) },
                                        { key: 'ip_address', label: 'IP', render: (r) => <span className="text-xs text-gray-500">{r.ip_address || '—'}</span> },
                                    ]}
                                    emptyState={{ icon: 'inbox', title: 'Not claimed yet', description: 'Claims appear here as people redeem the link.' }}
                                />
                            </div>
                        </Tab>
                        <Tab key="emails" title={`Emails (${deliveries.length})`}>
                            <div className="pt-4">
                                <ResponsiveTable
                                    isLoading={loadingEmails}
                                    data={deliveries}
                                    columns={[
                                        {
                                            key: 'recipient',
                                            label: 'Recipient',
                                            render: (d) => (
                                                <div>
                                                    <p className="font-medium">{d.recipient_name || '—'}</p>
                                                    <p className="text-xs text-gray-500">{d.recipient_email}</p>
                                                </div>
                                            ),
                                        },
                                        { key: 'status', label: 'Status', render: (d) => <StatusBadge status={d.status} /> },
                                        { key: 'sent_at', label: 'Sent', render: (d) => (d.sent_at ? formatInstant(d.sent_at) : '—') },
                                        { key: 'attempts', label: 'Attempts', render: (d) => d.attempts },
                                        { key: 'error', label: 'Error', render: (d) => <span className="text-xs text-danger">{d.error || ''}</span> },
                                    ]}
                                    emptyState={{ icon: 'inbox', title: 'No emails sent', description: 'Use “Send by email” to share the voucher.' }}
                                />
                            </div>
                        </Tab>
                    </Tabs>
                </div>
            )}

            <SendVoucherEmailModal voucher={voucher} isOpen={email.isOpen} onOpenChange={email.onOpenChange} />
            <EditVoucherModal voucher={voucher} isOpen={edit.isOpen} onOpenChange={edit.onOpenChange} />
            <FormModal
                isOpen={revokeOpen}
                onOpenChange={setRevokeOpen}
                title="Revoke voucher?"
                submitLabel="Revoke"
                submitColor="danger"
                onSubmit={handleRevoke}
                isLoading={revoking}
                size="md"
            >
                <div className="space-y-3">
                    <p className="text-sm text-gray-600">
                        The link stops working immediately. Coins already claimed stay in users&apos; wallets.
                    </p>
                    <Input label="Reason (optional)" value={revokeReason} onValueChange={setRevokeReason} />
                </div>
            </FormModal>
        </ListPageLayout>
    );
}
