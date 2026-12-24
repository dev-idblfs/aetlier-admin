/** One capability: status summary and, when opened, its provider form. */

'use client';

import { useState } from 'react';
import { Button } from '@/lib/heroui';
import { SectionCard, StatusBadge } from '@/components/ui';
import { humanize } from '@/features/platform/format';
import CapabilityForm from './CapabilityForm';

export default function CapabilityCard({ view }) {
  const [open, setOpen] = useState(false);
  const [providerKey, setProviderKey] = useState(view.active_provider || view.providers[0]?.key);
  const activeProvider = view.providers.find((item) => item.key === (view.active_provider || providerKey));

  let badge = { status: 'inactive', label: 'Disabled' };
  if (view.usable) badge = { status: 'active', label: view.platform_grant && !activeProvider?.configured ? 'Platform credentials' : 'Connected' };
  else if (view.providers.some((item) => item.configured)) badge = { status: 'pending', label: 'Needs testing' };

  return (
    <SectionCard
      title={humanize(view.capability)}
      description={view.usable ? `Using ${activeProvider?.label || 'a provider'}` : 'Not configured. Features that need this stay disabled.'}
      headerAction={<div className="flex items-center gap-2"><StatusBadge status={badge.status} label={badge.label} />
        <Button size="sm" variant="secondary" onPress={() => setOpen((value) => !value)}>{open ? 'Close' : 'Configure'}</Button></div>}
    >
      {open && (
        <CapabilityForm
          key={`${view.capability}-${providerKey}`}
          capability={view.capability}
          view={view}
          providerKey={providerKey}
          onProviderChange={setProviderKey}
        />
      )}
    </SectionCard>
  );
}
