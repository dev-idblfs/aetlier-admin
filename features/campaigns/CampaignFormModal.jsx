'use client';

/** Create or edit a campaign. Pass `campaign` to edit. */
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Input, Select, SelectItem, Textarea } from '@/lib/heroui';
import { FormModal } from '@/components/ui';
import { useCreateCampaignMutation, useUpdateCampaignMutation } from '@/redux/services/campaignsApi';
import { humanize } from '@/features/marketplace/format';
import { localInputToUtcIso, utcToLocalInput } from '@/features/vouchers/voucherUtils';
import { CAMPAIGN_GOAL_SUGGESTIONS, CAMPAIGN_STATUSES, campaignError, trimOrNull } from './campaignUtils';

const toForm = (campaign) => ({
    name: campaign?.name || '',
    description: campaign?.description || '',
    objective: campaign?.objective || '',
    status: campaign?.status || 'draft',
    starts_at: utcToLocalInput(campaign?.starts_at),
    ends_at: utcToLocalInput(campaign?.ends_at),
    attribution_window_days: String(campaign?.attribution_window_days ?? 30),
});

function CampaignForm({ campaign, isOpen, onOpenChange, onSaved }) {
    const isEdit = Boolean(campaign?.id);
    const [form, setForm] = useState(() => toForm(campaign));
    const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));
    const [createCampaign, { isLoading: creating }] = useCreateCampaignMutation();
    const [updateCampaign, { isLoading: updating }] = useUpdateCampaignMutation();

    const datesValid = !form.starts_at || !form.ends_at || new Date(form.ends_at) > new Date(form.starts_at);
    const canSubmit = form.name.trim().length >= 2 && datesValid
        && Number.isInteger(Number(form.attribution_window_days))
        && Number(form.attribution_window_days) >= 1 && Number(form.attribution_window_days) <= 365;

    const handleSubmit = async () => {
        const body = {
            name: form.name.trim(),
            description: trimOrNull(form.description),
            objective: trimOrNull(form.objective),
            status: form.status,
            starts_at: localInputToUtcIso(form.starts_at),
            ends_at: localInputToUtcIso(form.ends_at),
            attribution_window_days: Number(form.attribution_window_days),
        };
        try {
            const saved = isEdit
                ? await updateCampaign({ id: campaign.id, ...body }).unwrap()
                : await createCampaign(body).unwrap();
            toast.success(isEdit ? 'Campaign updated' : 'Campaign created');
            // onSaved first: closing may be read as "cancelled" by the caller.
            onSaved?.(saved);
            onOpenChange(false);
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
                    <div>
                        <Input label="Goal (optional)" placeholder="e.g. Fill January laser slots" maxLength={80}
                            value={form.objective} onValueChange={set('objective')}
                            list="campaign-goal-suggestions" />
                        <datalist id="campaign-goal-suggestions">
                            {CAMPAIGN_GOAL_SUGGESTIONS.map((g) => <option key={g} value={g} />)}
                        </datalist>
                    </div>
                    <Select label="Status" selectedKeys={[form.status]}
                        onSelectionChange={(keys) => set('status')(Array.from(keys)[0] || form.status)}>
                        {CAMPAIGN_STATUSES.map((s) => <SelectItem key={s}>{humanize(s)}</SelectItem>)}
                    </Select>
                    <Input label="Starts (optional)" type="datetime-local" value={form.starts_at} onValueChange={set('starts_at')} />
                    <Input label="Ends (optional)" type="datetime-local" value={form.ends_at} onValueChange={set('ends_at')}
                        isInvalid={!datesValid} errorMessage={!datesValid ? 'Must be after the start' : undefined} />
                    <Input label="Attribution window (days)" type="number" min="1" max="365" value={form.attribution_window_days}
                        onValueChange={set('attribution_window_days')} className="sm:col-span-2"
                        description="How long after someone clicks a campaign link a signup, lead, booking or order is still credited to this campaign." />
                </div>
            </div>
        </FormModal>
    );
}

export default function CampaignFormModal(props) {
    // Remount per target so the form state always starts from the right campaign.
    return props.isOpen ? <CampaignForm key={props.campaign?.id || 'new'} {...props} /> : null;
}
