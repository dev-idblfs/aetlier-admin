/**
 * Payment gateway settings — provider-agnostic.
 * Each provider renders from the API's `providers[]`; secrets are write-only
 * (the API returns masked values, and an empty field keeps the stored secret).
 */

'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import config from '@/config';
import { Button, Input, Spinner } from '@/lib/heroui';
import { Alert, ListPageLayout, SectionCard, StatusBadge } from '@/components/ui';
import { useGetPaymentProvidersQuery, useUpdatePaymentProvidersMutation } from '@/redux/services/marketplaceApi';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import { apiError, humanize } from '@/features/marketplace/format';

/** Editable fields per provider adapter. Add an entry when a new adapter ships. */
const PROVIDER_FIELDS = {
    cashfree: [
        { key: 'app_id', label: 'App ID' },
        { key: 'secret_key', label: 'Secret key', secret: true },
        { key: 'environment', label: 'Environment', options: ['sandbox', 'production'] },
    ],
};

export default function PaymentSettingsPage() {
    const { data, isLoading, error } = useGetPaymentProvidersQuery();
    const [update, { isLoading: saving }] = useUpdatePaymentProvidersMutation();
    const [drafts, setDrafts] = useState({});
    // `undefined` = untouched → show the stored provider.
    const [activeDraft, setActive] = useState(undefined);
    const active = activeDraft ?? data?.active_provider ?? '';

    const setField = (provider, key) => (value) =>
        setDrafts((prev) => ({ ...prev, [provider]: { ...prev[provider], [key]: value } }));

    const handleSave = async () => {
        const body = { active_provider: active || null };
        Object.entries(drafts).forEach(([provider, values]) => {
            const changed = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '' && v !== undefined));
            if (Object.keys(changed).length) body[provider] = changed;
        });
        try {
            await update(body).unwrap();
            toast.success('Payment settings saved');
            setDrafts({});
            setActive(undefined);
        } catch (err) {
            toast.error(apiError(err, 'Could not save settings'));
        }
    };

    const providers = data?.providers || [];

    return (
        <ListPageLayout
            title="Payment gateway"
            breadcrumbs={[{ label: 'Settings', href: '/settings' }, { label: 'Payment gateway' }]}
            actions={<Button color="primary" size="sm" className="min-h-11 sm:min-h-8" onPress={handleSave} isLoading={saving} isDisabled={!data}>Save</Button>}
        >
            {error && <Alert variant="danger" title="Failed to load settings" message={apiError(error)} />}
            {isLoading && <div className="flex justify-center py-12"><Spinner /></div>}
            {data && (
                <div className="space-y-6 max-w-3xl">
                    {!data.online_payments_enabled && (
                        <Alert variant="warning" title="Online payments are switched off"
                            message="Customers can only choose pay-at-collection. Turn on the “payments_online” switch in Feature switches." />
                    )}
                    <SectionCard title="Active provider" description="New checkouts use this gateway. Payments already started finish on the gateway they began with.">
                        <SimpleSelect
                            label="Provider"
                            value={active}
                            onChange={setActive}
                            placeholder="None (online payments unavailable)"
                            options={providers.map((p) => ({
                                value: p.key,
                                label: `${humanize(p.key)}${p.configured ? '' : ' — not configured'}`,
                            }))}
                        />
                    </SectionCard>

                    {providers.map((provider) => {
                        const fields = PROVIDER_FIELDS[provider.key] || [];
                        const draft = drafts[provider.key] || {};
                        return (
                            <SectionCard
                                key={provider.key}
                                title={humanize(provider.key)}
                                headerAction={<StatusBadge status={provider.configured ? 'active' : 'inactive'} label={provider.configured ? 'Configured' : 'Not configured'} />}
                                description={`Webhook URL to register with the provider: ${config.apiUrl}/payments/webhooks/${provider.key}`}
                            >
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {fields.map((field) => (field.options ? (
                                        <SimpleSelect
                                            key={field.key}
                                            label={field.label}
                                            value={draft[field.key] ?? provider.settings[field.key] ?? ''}
                                            options={field.options.map((o) => ({ value: o, label: humanize(o) }))}
                                            onChange={setField(provider.key, field.key)}
                                        />
                                    ) : (
                                        <Input
                                            key={field.key}
                                            label={field.label}
                                            type={field.secret ? 'password' : 'text'}
                                            autoComplete="off"
                                            value={draft[field.key] ?? ''}
                                            placeholder={provider.settings[field.key] || (field.secret ? 'Not set' : '')}
                                            description={field.secret ? 'Leave empty to keep the stored secret' : `Current: ${provider.settings[field.key] || 'not set'}`}
                                            onValueChange={setField(provider.key, field.key)}
                                        />
                                    )))}
                                    {!fields.length && (
                                        <p className="text-sm text-gray-500">This provider is configured on the server.</p>
                                    )}
                                </div>
                            </SectionCard>
                        );
                    })}
                </div>
            )}
        </ListPageLayout>
    );
}
