'use client';

/** Create or edit a trackable short link. Pass `link` to edit (the slug is immutable). */
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Input, Select, SelectItem, Switch } from '@/lib/heroui';
import { FormModal } from '@/components/ui';
import { useCreateLinkMutation, useUpdateLinkMutation } from '@/redux/services/campaignsApi';
import { localInputToUtcIso, utcToLocalInput } from '@/features/vouchers/voucherUtils';
import { humanize } from '@/features/marketplace/format';
import { campaignError, trimOrNull } from './campaignUtils';

const NO_CHANNEL = '__none__';

const toForm = (link) => ({
    destination_url: link?.destination_url || '',
    logged_in_destination_url: link?.logged_in_destination_url || '',
    title: link?.title || '',
    slug: link?.slug || '',
    channel_id: link?.channel_id || '',
    fallback_url: link?.fallback_url || '',
    utm_content: link?.utm_content || '',
    is_active: link?.is_active ?? true,
    starts_at: utcToLocalInput(link?.starts_at),
    expires_at: utcToLocalInput(link?.expires_at),
});

const isValidDestination = (value) => /^https?:\/\/\S+$/i.test(value) || /^\/\S*$/.test(value);

function LinkForm({ campaignId, link, channels, isOpen, onOpenChange, onSaved }) {
    const isEdit = Boolean(link?.id);
    const [form, setForm] = useState(() => toForm(link));
    const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));
    const [createLink, { isLoading: creating }] = useCreateLinkMutation();
    const [updateLink, { isLoading: updating }] = useUpdateLinkMutation();

    const destinationOk = isValidDestination(form.destination_url.trim());
    const loggedInOk = !form.logged_in_destination_url.trim() || isValidDestination(form.logged_in_destination_url.trim());
    const fallbackOk = !form.fallback_url.trim() || isValidDestination(form.fallback_url.trim());
    const datesOk = !form.starts_at || !form.expires_at || new Date(form.expires_at) > new Date(form.starts_at);

    const handleSubmit = async () => {
        const body = {
            destination_url: form.destination_url.trim(),
            logged_in_destination_url: trimOrNull(form.logged_in_destination_url),
            title: trimOrNull(form.title),
            channel_id: form.channel_id || null,
            fallback_url: trimOrNull(form.fallback_url),
            utm_content: trimOrNull(form.utm_content),
            is_active: form.is_active,
            starts_at: localInputToUtcIso(form.starts_at),
            expires_at: localInputToUtcIso(form.expires_at),
        };
        try {
            const saved = isEdit
                ? await updateLink({ id: link.id, campaignId, ...body }).unwrap()
                : await createLink({ campaignId, ...body, slug: trimOrNull(form.slug) }).unwrap();
            toast.success(isEdit ? 'Link updated' : 'Link created');
            onOpenChange(false);
            onSaved?.(saved);
        } catch (err) {
            toast.error(campaignError(err, 'Could not save link'));
        }
    };

    return (
        <FormModal
            isOpen={isOpen}
            onOpenChange={onOpenChange}
            title={isEdit ? 'Edit link' : 'New tracking link'}
            submitLabel={isEdit ? 'Save' : 'Create link'}
            onSubmit={handleSubmit}
            isLoading={creating || updating}
            isDisabled={!destinationOk || !loggedInOk || !fallbackOk || !datesOk}
            size="2xl"
        >
            <div className="space-y-4">
                <Input label="Destination URL" isRequired value={form.destination_url} onValueChange={set('destination_url')}
                    placeholder="https://… or /services/laser"
                    isInvalid={Boolean(form.destination_url) && !destinationOk}
                    errorMessage="Use an absolute http(s) URL or a site path starting with /"
                    description={isEdit ? 'Changing this redirects existing short links; the previous URL is kept in history.' : undefined} />
                <Input label="Destination for signed-in users (optional)" value={form.logged_in_destination_url}
                    onValueChange={set('logged_in_destination_url')}
                    placeholder="https://… or /dashboard"
                    isInvalid={!loggedInOk} errorMessage="Use an absolute http(s) URL or a site path starting with /"
                    description="People who are logged in to Aetlier when they open the link go here instead. Everyone else goes to the main destination." />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input label="Title (optional)" value={form.title} onValueChange={set('title')} />
                    <Input label="Short slug (optional)" value={form.slug} onValueChange={set('slug')} isDisabled={isEdit}
                        description={isEdit ? 'The slug cannot be changed' : 'Leave empty to generate one'} />
                    <Select label="Channel (optional)"
                        selectedKeys={[form.channel_id || NO_CHANNEL]}
                        onSelectionChange={(keys) => {
                            const key = String(Array.from(keys)[0] || NO_CHANNEL);
                            set('channel_id')(key === NO_CHANNEL ? '' : key);
                        }}>
                        {[{ id: NO_CHANNEL, label: 'No channel' }, ...channels].map((c) => (
                            <SelectItem key={String(c.id)}>{c.label || humanize(c.channel)}</SelectItem>
                        ))}
                    </Select>
                    <Input label="UTM content (optional)" value={form.utm_content} onValueChange={set('utm_content')} />
                </div>
                <Input label="Fallback URL (optional)" value={form.fallback_url} onValueChange={set('fallback_url')}
                    isInvalid={!fallbackOk} errorMessage="Use an absolute http(s) URL or a site path"
                    description="Where visitors go when the link is expired or inactive" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input label="Active from (optional)" type="datetime-local" value={form.starts_at} onValueChange={set('starts_at')} />
                    <Input label="Expires (optional)" type="datetime-local" value={form.expires_at} onValueChange={set('expires_at')}
                        isInvalid={!datesOk} errorMessage={!datesOk ? 'Must be after the start' : undefined} />
                </div>
                <Switch isSelected={form.is_active} onValueChange={set('is_active')}>Active</Switch>
            </div>
        </FormModal>
    );
}

export default function LinkFormModal(props) {
    return props.isOpen ? <LinkForm key={props.link?.id || 'new'} {...props} /> : null;
}
