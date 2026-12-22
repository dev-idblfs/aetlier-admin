'use client';

/** Create or edit a campaign. Pass `campaign` to edit. */
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Input, Select, SelectItem, Textarea } from '@/lib/heroui';
import { FormModal } from '@/components/ui';
import { useCreateCampaignMutation, useUpdateCampaignMutation } from '@/redux/services/campaignsApi';
import { humanize } from '@/features/marketplace/format';
import { localInputToUtcIso, utcToLocalInput } from '@/features/vouchers/voucherUtils';
import { CAMPAIGN_OBJECTIVES, CAMPAIGN_STATUSES, campaignError, trimOrNull } from './campaignUtils';

const toForm = (campaign) => ({
    name: campaign?.name || '',
    description: campaign?.description || '',
    objective: campaign?.objective || 'leads',
    status: campaign?.status || 'draft',
    starts_at: utcToLocalInput(campaign?.starts_at),
    ends_at: utcToLocalInput(campaign?.ends_at),
    lead_window_days: String(campaign?.lead_window_days ?? 30),
    booking_window_days: String(campaign?.booking_window_days ?? 90),
});

function CampaignForm({ campaign, isOpen, onOpenChange, onSaved }) {
    const isEdit = Boolean(campaign?.id);
    const [form, setForm] = useState(() => toForm(campaign));
    const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));
    const [createCampaign, { isLoading: creating }] = useCreateCampaignMutation();
    const [updateCampaign, { isLoading: updating }] = useUpdateCampaignMutation();

    const datesValid = !form.starts_at || !form.ends_at || new Date(form.ends_at) > new Date(form.starts_at);
    const canSubmit = form.name.trim().length >= 2 && datesValid
        && Number(form.lead_window_days) > 0 && Number(form.booking_window_days) > 0;

    const handleSubmit = async () => {
        const body = {
            name: form.name.trim(),
            description: trimOrNull(form.description),
            objective: form.objective,
            status: form.status,
            starts_at: localInputToUtcIso(form.starts_at),
            ends_at: localInputToUtcIso(form.ends_at),
            lead_window_days: Number(form.lead_window_days),
            booking_window_days: Number(form.booking_window_days),
        };
        try {
            const saved = isEdit
                ? await updateCampaign({ id: campaign.id, ...body }).unwrap()
                : await createCampaign(body).unwrap();
            toast.success(isEdit ? 'Campaign updated' : 'Campaign created');
            onOpenChange(false);
            onSaved?.(saved);
        } catch (err) {
            toast.error(campaignError(err, 'Could not save campaign'));
        }
    };

    return (
        <FormModal
            isOpen={isOpen}
            onOpenChange={onOpenChange}
            title={isEdit ? 'Edit campaign' : 'New campaign'}
            submitLabel={isEdit ? 'Save' : 'Create campaign'}
            onSubmit={handleSubmit}
            isLoading={creating || updating}
            isDisabled={!canSubmit}
            size="2xl"
        >
            <div className="space-y-4">
                <Input label="Name" isRequired value={form.name} onValueChange={set('name')} />
                <Textarea label="Description" minRows={2} value={form.description} onValueChange={set('description')} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Select label="Objective" selectedKeys={[form.objective]}
                        onSelectionChange={(keys) => set('objective')(Array.from(keys)[0] || form.objective)}>
                        {CAMPAIGN_OBJECTIVES.map((o) => <SelectItem key={o}>{humanize(o)}</SelectItem>)}
                    </Select>
                    <Select label="Status" selectedKeys={[form.status]}
                        onSelectionChange={(keys) => set('status')(Array.from(keys)[0] || form.status)}>
                        {CAMPAIGN_STATUSES.map((s) => <SelectItem key={s}>{humanize(s)}</SelectItem>)}
                    </Select>
                    <Input label="Starts (optional)" type="datetime-local" value={form.starts_at} onValueChange={set('starts_at')} />
                    <Input label="Ends (optional)" type="datetime-local" value={form.ends_at} onValueChange={set('ends_at')}
                        isInvalid={!datesValid} errorMessage={!datesValid ? 'Must be after the start' : undefined} />
                    <Input label="Lead window (days)" type="number" min="1" value={form.lead_window_days}
                        onValueChange={set('lead_window_days')} description="How long a click can be credited with a lead or signup" />
                    <Input label="Booking window (days)" type="number" min="1" value={form.booking_window_days}
                        onValueChange={set('booking_window_days')} description="How long a click can be credited with a booking or order" />
                </div>
            </div>
        </FormModal>
    );
}

export default function CampaignFormModal(props) {
    // Remount per target so the form state always starts from the right campaign.
    return props.isOpen ? <CampaignForm key={props.campaign?.id || 'new'} {...props} /> : null;
}
