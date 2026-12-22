'use client';

/** Add a channel (WhatsApp, email, QR, …) to a campaign. */
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Input, Select, SelectItem } from '@/lib/heroui';
import { FormModal } from '@/components/ui';
import { useGetWhatsAppWorkspaceQuery } from '@/redux/services/api';
import { useCreateCampaignChannelMutation } from '@/redux/services/campaignsApi';
import { humanize } from '@/features/marketplace/format';
import { CHANNEL_TYPES, campaignError, trimOrNull } from './campaignUtils';

const EMPTY = { channel: 'whatsapp', label: '', utm_source: '', utm_medium: '', external_ref: '' };

function ChannelForm({ campaignId, isOpen, onOpenChange }) {
    const [form, setForm] = useState(EMPTY);
    const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));
    const isWhatsApp = form.channel === 'whatsapp';
    const [createChannel, { isLoading }] = useCreateCampaignChannelMutation();
    const whatsapp = useGetWhatsAppWorkspaceQuery(
        { resource: 'campaigns', page: 1, page_size: 100 },
        { skip: !isWhatsApp },
    );
    const whatsappCampaigns = whatsapp.data?.items || [];

    const handleSubmit = async () => {
        try {
            await createChannel({
                campaignId,
                channel: form.channel,
                label: trimOrNull(form.label),
                utm_source: trimOrNull(form.utm_source),
                utm_medium: trimOrNull(form.utm_medium),
                external_ref: trimOrNull(form.external_ref),
            }).unwrap();
            toast.success('Channel added');
            onOpenChange(false);
        } catch (err) {
            toast.error(campaignError(err, 'Could not add channel'));
        }
    };

    return (
        <FormModal
            isOpen={isOpen}
            onOpenChange={onOpenChange}
            title="Add channel"
            submitLabel="Add channel"
            onSubmit={handleSubmit}
            isLoading={isLoading}
            isDisabled={isWhatsApp && !form.external_ref}
        >
            <div className="space-y-4">
                <Select label="Channel" selectedKeys={[form.channel]}
                    onSelectionChange={(keys) => setForm({ ...EMPTY, channel: Array.from(keys)[0] || form.channel })}>
                    {CHANNEL_TYPES.map((c) => <SelectItem key={c}>{humanize(c)}</SelectItem>)}
                </Select>
                <Input label="Label (optional)" value={form.label} onValueChange={set('label')}
                    description="Shown in reports, e.g. “Diwali broadcast”" />
                {isWhatsApp ? (
                    <Select label="WhatsApp campaign" isRequired isLoading={whatsapp.isFetching}
                        selectedKeys={form.external_ref ? [form.external_ref] : []}
                        onSelectionChange={(keys) => set('external_ref')(String(Array.from(keys)[0] || ''))}
                        description="Its sends, clicks and replies are merged into this campaign's report">
                        {whatsappCampaigns.map((c) => <SelectItem key={String(c.id)}>{c.name}</SelectItem>)}
                    </Select>
                ) : (
                    <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Input label="UTM source (optional)" value={form.utm_source} onValueChange={set('utm_source')} />
                            <Input label="UTM medium (optional)" value={form.utm_medium} onValueChange={set('utm_medium')} />
                        </div>
                        <Input label="External reference (optional)" value={form.external_ref} onValueChange={set('external_ref')} />
                    </>
                )}
            </div>
        </FormModal>
    );
}

export default function ChannelFormModal(props) {
    return props.isOpen ? <ChannelForm {...props} /> : null;
}
