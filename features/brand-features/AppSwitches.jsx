/**
 * Runtime on/off per switch with a per-app kill switch (/api/admin/features).
 * Overrides the env default (FEATURE_<KEY>_ENABLED) without a deploy.
 */

'use client';

import { toast } from 'react-hot-toast';
import { Switch } from '@/lib/heroui';
import { Alert, SectionCard } from '@/components/ui';
import { useGetFeatureFlagsQuery, useUpdateFeatureFlagMutation } from '@/redux/services/marketplaceApi';
import { apiError, humanize } from '@/features/marketplace/format';

const CLIENT_APPS = ['web', 'android', 'ios', 'admin'];

export default function AppSwitches({ canUpdate }) {
    const { data: flags = [], error } = useGetFeatureFlagsQuery();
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

    // A brand without access to the per-app switches simply does not get this section.
    if (error && [403, 404].includes(error.status)) return null;

    return (
        <section className="space-y-4" aria-label="Per-app switches">
            <div>
                <h2 className="text-sm font-semibold text-gray-900">Per-app switches</h2>
                <p className="text-xs text-gray-500">Verticals and payment options, which can also be turned off for one app.</p>
            </div>
            {error && <Alert variant="danger" title="Failed to load app switches" message={apiError(error)} />}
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
        </section>
    );
}
