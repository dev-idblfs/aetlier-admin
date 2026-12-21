/**
 * Feature switches — runtime on/off per feature with a per-app kill switch.
 * Overrides the env default (FEATURE_<KEY>_ENABLED) without a deploy.
 */

'use client';

export const dynamic = 'force-dynamic';

import { useSelector } from 'react-redux';
import { toast } from 'react-hot-toast';
import { Spinner, Switch } from '@/lib/heroui';
import { Alert, ListPageLayout, SectionCard } from '@/components/ui';
import { hasPermission, PERMISSIONS } from '@/utils/permissions';
import { useGetFeatureFlagsQuery, useUpdateFeatureFlagMutation } from '@/redux/services/marketplaceApi';
import { apiError, humanize } from '@/features/marketplace/format';

const CLIENT_APPS = ['web', 'android', 'ios', 'admin'];

export default function FeatureFlagsPage() {
    const user = useSelector((state) => state.auth.user);
    const canUpdate = hasPermission(user, PERMISSIONS.SETTINGS_UPDATE);
    const { data: flags = [], isLoading, error } = useGetFeatureFlagsQuery();
    const [updateFlag, { isLoading: saving }] = useUpdateFeatureFlagMutation();

    const save = async (flag, patch) => {
        try {
            await updateFlag({
                key: flag.key,
                enabled: patch.enabled ?? flag.enabled,
                disabled_clients: patch.disabled_clients ?? flag.disabled_clients,
            }).unwrap();
            toast.success(`${humanize(flag.key)} updated`);
        } catch (err) {
            toast.error(apiError(err, 'Could not update'));
        }
    };

    return (
        <ListPageLayout title="Feature switches" breadcrumbs={[{ label: 'Settings', href: '/settings' }, { label: 'Feature switches' }]}>
            {error && <Alert variant="danger" title="Failed to load features" message={apiError(error)} />}
            {isLoading && <div className="flex justify-center py-12"><Spinner /></div>}
            <div className="space-y-4 max-w-3xl">
                {flags.map((flag) => (
                    <SectionCard
                        key={flag.key}
                        title={humanize(flag.key)}
                        description={flag.description}
                        headerAction={(
                            <Switch
                                aria-label={`Toggle ${flag.key}`}
                                isSelected={flag.enabled}
                                isDisabled={!canUpdate || saving}
                                onValueChange={(enabled) => save(flag, { enabled })}
                            />
                        )}
                    >
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                            <span className="text-gray-500">Turned off for:</span>
                            {CLIENT_APPS.map((app) => (
                                <label key={app} className="flex min-h-11 items-center gap-2 sm:min-h-0 sm:gap-1">
                                    <input
                                        type="checkbox"
                                        disabled={!canUpdate || saving || !flag.enabled}
                                        checked={flag.disabled_clients.includes(app)}
                                        onChange={(e) => save(flag, {
                                            disabled_clients: e.target.checked
                                                ? [...flag.disabled_clients, app]
                                                : flag.disabled_clients.filter((c) => c !== app),
                                        })}
                                    />
                                    {humanize(app)}
                                </label>
                            ))}
                            <span className="text-xs sm:ml-auto text-gray-400">Source: {flag.source}</span>
                        </div>
                    </SectionCard>
                ))}
            </div>
        </ListPageLayout>
    );
}
