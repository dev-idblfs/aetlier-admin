'use client';

/**
 * Create coin vouchers.
 * - "Shareable link": one voucher (single or multi use), optionally reserved for one person.
 * - "Personal vouchers for a list": one single-use voucher per pasted recipient, each emailed.
 */
import { useCallback, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Input, Radio, RadioGroup, Switch, Tab, Tabs, Textarea } from '@/lib/heroui';
import { FormModal } from '@/components/ui';
import CustomerSelector from '@/components/invoice/CustomerSelector';
import { useLazySearchCustomersQuery } from '@/redux/services/api';
import { useCreateVoucherBatchMutation, useCreateVoucherMutation } from '@/redux/services/vouchersApi';
import { apiError } from '@/features/marketplace/format';
import { formatCoins, localInputToUtcIso, parseRecipients } from './voucherUtils';

const EMPTY = {
    title: '',
    badge_label: 'Lucky draw winner',
    message: "You've won our Lucky Draw!",
    campaign: '',
    coin_amount: '',
    usage_type: 'single_use',
    max_redemptions: '',
    starts_at: '',
    expires_at: '',
    coin_validity_days: '180',
    restrict: false,
    recipient_user_id: '',
    recipient_name: '',
    recipient_email: '',
    recipient_phone: '',
    recipients_text: '',
    send_email: true,
};

const trimOrNull = (v) => (String(v ?? '').trim() ? String(v).trim() : null);

export default function VoucherCreateModal({ isOpen, onOpenChange, onCreated }) {
    const [mode, setMode] = useState('single');
    const [form, setForm] = useState(EMPTY);
    const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

    const [createVoucher, { isLoading: creating }] = useCreateVoucherMutation();
    const [createBatch, { isLoading: creatingBatch }] = useCreateVoucherBatchMutation();
    const [triggerSearch, { isFetching: searching }] = useLazySearchCustomersQuery();
    // Must be stable: CustomerSelector re-runs its search effect whenever this changes,
    // and each search re-renders this modal (render → new fn → search → render … loop).
    const searchCustomers = useCallback((q) => triggerSearch({ q, limit: 10 }).unwrap(), [triggerSearch]);

    const parsed = useMemo(() => parseRecipients(form.recipients_text), [form.recipients_text]);
    const amount = Number(form.coin_amount);
    const amountValid = Number.isFinite(amount) && amount > 0;
    const datesValid = !form.starts_at || !form.expires_at || new Date(form.expires_at) > new Date(form.starts_at);
    const restrictValid = !form.restrict || form.recipient_user_id || form.recipient_email.trim() || form.recipient_phone.trim();
    const canSubmit = form.title.trim().length >= 2 && amountValid && datesValid && (
        mode === 'single' ? restrictValid
            : parsed.recipients.length > 0 && parsed.recipients.length <= 50 && parsed.invalid.length === 0
    );

    const close = () => {
        onOpenChange(false);
        setForm(EMPTY);
        setMode('single');
    };

    const common = () => ({
        title: form.title.trim(),
        badge_label: form.badge_label.trim() || 'Reward',
        message: trimOrNull(form.message),
        campaign: trimOrNull(form.campaign),
        coin_amount: String(amount),
        starts_at: localInputToUtcIso(form.starts_at),
        expires_at: localInputToUtcIso(form.expires_at),
        coin_validity_days: Number(form.coin_validity_days) || 180,
    });

    const handleSubmit = async () => {
        try {
            if (mode === 'single') {
                const body = {
                    ...common(),
                    usage_type: form.usage_type,
                    max_redemptions: form.usage_type === 'multi_use' && form.max_redemptions
                        ? Number(form.max_redemptions) : null,
                };
                if (form.restrict) {
                    Object.assign(body, {
                        recipient_user_id: form.recipient_user_id || null,
                        recipient_name: trimOrNull(form.recipient_name),
                        recipient_email: trimOrNull(form.recipient_email),
                        recipient_phone: trimOrNull(form.recipient_phone),
                    });
                }
                const created = await createVoucher(body).unwrap();
                toast.success('Voucher created — copy the link or send it by email');
                close();
                onCreated?.(created);
            } else {
                const result = await createBatch({
                    ...common(),
                    recipients: parsed.recipients,
                    send_email: form.send_email,
                }).unwrap();
                toast.success(
                    `${result.items.length} personal voucher${result.items.length === 1 ? '' : 's'} created`
                    + (result.deliveries_queued ? ` · ${result.deliveries_queued} email${result.deliveries_queued === 1 ? '' : 's'} queued` : ''),
                );
                close();
                onCreated?.(null);
            }
        } catch (err) {
            toast.error(apiError(err, 'Could not create voucher'));
        }
    };

    return (
        <FormModal
            isOpen={isOpen}
            onOpenChange={(open) => (open ? onOpenChange(true) : close())}
            title="New coin voucher"
            submitLabel={mode === 'single' ? 'Create voucher' : `Create ${parsed.recipients.length || ''} vouchers`}
            onSubmit={handleSubmit}
            isLoading={creating || creatingBatch}
            isDisabled={!canSubmit}
            size="2xl"
        >
            <Tabs aria-label="Voucher type" selectedKey={mode} onSelectionChange={(k) => setMode(String(k))} variant="underlined">
                <Tab key="single" title="Shareable link" />
                <Tab key="batch" title="Personal vouchers for a list" />
            </Tabs>

            <div className="space-y-4 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input label="Title" isRequired value={form.title} onValueChange={set('title')}
                        description="Shown on the claim page and in the wallet history" />
                    <Input label="Coins" type="number" min="1" isRequired value={form.coin_amount}
                        onValueChange={set('coin_amount')}
                        description={amountValid ? `1 coin = ₹1 · worth ₹${formatCoins(amount)}` : '1 coin = ₹1'} />
                    <Input label="Badge" value={form.badge_label} onValueChange={set('badge_label')}
                        description="Small label above the heading, e.g. “Lucky draw winner”" />
                    <Input label="Campaign (optional)" value={form.campaign} onValueChange={set('campaign')}
                        description="Groups vouchers for filtering, e.g. lucky-draw-dec" />
                </div>
                <Textarea label="Message" minRows={2} value={form.message} onValueChange={set('message')}
                    description="A full sentence to the recipient, shown under the heading. Leave empty for a standard gift line." />

                {mode === 'single' && (
                    <>
                        <RadioGroup label="How many times can it be claimed?" orientation="horizontal"
                            value={form.usage_type} onValueChange={set('usage_type')}>
                            <Radio value="single_use" description="The first person to claim it gets the coins">Once (single use)</Radio>
                            <Radio value="multi_use" description="Many people, each once">Multiple people</Radio>
                        </RadioGroup>
                        {form.usage_type === 'multi_use' && (
                            <Input label="Max claims" type="number" min="1" value={form.max_redemptions}
                                onValueChange={set('max_redemptions')} description="Leave empty for unlimited" />
                        )}
                    </>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Input label="Starts (optional)" type="datetime-local" value={form.starts_at} onValueChange={set('starts_at')} />
                    <Input label="Claim by (optional)" type="datetime-local" value={form.expires_at} onValueChange={set('expires_at')}
                        isInvalid={!datesValid} errorMessage={!datesValid ? 'Must be after the start' : undefined} />
                    <Input label="Coins valid for (days)" type="number" min="1" max="730" value={form.coin_validity_days}
                        onValueChange={set('coin_validity_days')} description="After they're claimed" />
                </div>

                {mode === 'single' ? (
                    <div className="rounded-lg border border-gray-200 p-3 space-y-3">
                        <Switch isSelected={form.restrict} onValueChange={set('restrict')}>
                            Reserve for one person
                        </Switch>
                        {form.restrict && (
                            <>
                                <CustomerSelector
                                    onCustomerSelect={(row) => setForm((prev) => ({
                                        ...prev,
                                        recipient_user_id: row.id,
                                        recipient_name: row.display_name || [row.first_name, row.last_name].filter(Boolean).join(' ') || row.name || '',
                                        recipient_email: row.email || '',
                                        recipient_phone: row.phone || '',
                                    }))}
                                    searchCustomers={searchCustomers}
                                    isLoadingSearch={searching}
                                    showCreateButton={false}
                                    hideSelectedPreview
                                    isRequired={false}
                                    compact
                                    placeholder="Find an existing user (optional)"
                                />
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <Input label="Name" value={form.recipient_name} onValueChange={set('recipient_name')} />
                                    <Input label="Email" type="email" value={form.recipient_email}
                                        onValueChange={(v) => setForm((p) => ({ ...p, recipient_email: v, recipient_user_id: '' }))} />
                                    <Input label="Phone" value={form.recipient_phone}
                                        onValueChange={(v) => setForm((p) => ({ ...p, recipient_phone: v, recipient_user_id: '' }))} />
                                </div>
                                <p className="text-xs text-gray-500">
                                    Only an account with this verified email or phone (or the selected user) can claim it.
                                </p>
                            </>
                        )}
                    </div>
                ) : (
                    <div className="space-y-2">
                        <Textarea
                            label="Recipients"
                            minRows={4}
                            value={form.recipients_text}
                            onValueChange={set('recipients_text')}
                            placeholder={'Astha Chabra, astha@example.com\nrahul@example.com'}
                            description="One per line: “Name, email”. Each gets their own single-use voucher, claimable only by that email."
                        />
                        <div className="text-xs text-gray-600">
                            {parsed.recipients.length} recipient{parsed.recipients.length === 1 ? '' : 's'}
                            {parsed.invalid.length > 0 && (
                                <span className="text-danger"> · {parsed.invalid.length} line(s) without a valid email: {parsed.invalid.slice(0, 3).join(' | ')}</span>
                            )}
                            {parsed.recipients.length > 50 && <span className="text-danger"> · max 50 per batch</span>}
                        </div>
                        <Switch isSelected={form.send_email} onValueChange={set('send_email')}>
                            Email each person their “Congratulations” voucher now
                        </Switch>
                    </div>
                )}
            </div>
        </FormModal>
    );
}
