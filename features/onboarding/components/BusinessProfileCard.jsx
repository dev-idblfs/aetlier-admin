/** Business step of setup: the legal name, address and tax ids that go-live checks. */

'use client';

import { toast } from 'react-hot-toast';
import { Alert, SectionCard } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import BrandProfileForm from '@/features/platform/brand/BrandProfileForm';
import { humanize } from '@/features/platform/format';
import { useGetBusinessProfileQuery, useUpdateBusinessProfileMutation } from '@/redux/services/api';

export default function BusinessProfileCard() {
  const { data: profile, error: loadError, isLoading, fulfilledTimeStamp } = useGetBusinessProfileQuery();
  const [updateProfile, { isLoading: isSaving, error }] = useUpdateBusinessProfileMutation();

  const save = async (changed) => {
    try {
      await updateProfile(changed).unwrap();
      toast.success('Profile saved');
    } catch {
      // shown inline from error
    }
  };

  return (
    <div id="business-profile" className="scroll-mt-16">
      <SectionCard title="Business details" description="Used on your invoices and checked before go-live.">
        {isLoading && <p className="text-sm text-gray-500">Loading…</p>}
        <ApiErrorNotice error={loadError} title="Business details unavailable" />
        {profile && (
          <div className="space-y-4">
            {!profile.editable && (
              <Alert variant="info" title="Locked" message="These details can only be changed during onboarding. Contact Aetlier to correct them." />
            )}
            {profile.editable && profile.missing?.length > 0 && (
              <Alert variant="warning" title="Still needed" message={profile.missing.map(humanize).join(', ')} />
            )}
            {/* Remounts when the server copy changes, so the fields show what was saved. */}
            <BrandProfileForm
              key={fulfilledTimeStamp}
              profile={profile}
              onSave={save}
              isSaving={isSaving}
              error={error}
              isDisabled={!profile.editable}
            />
          </div>
        )}
      </SectionCard>
    </div>
  );
}
