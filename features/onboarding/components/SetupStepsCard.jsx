/** Setup checklist: each step links to its existing admin page, and can be skipped or reopened. */

'use client';

import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { Button } from '@/lib/heroui';
import { SectionCard, StatusBadge } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import { humanize } from '@/features/platform/format';
import { STEP_LINKS, STEP_NOTES, STEP_STATUS_BADGE } from '@/features/onboarding/constants';
import { useUpdateOnboardingStepMutation } from '@/redux/services/api';

export default function SetupStepsCard({ steps = [] }) {
  const [updateStep, { isLoading, error }] = useUpdateOnboardingStepMutation();

  const change = async (stepKey, action) => {
    try {
      await updateStep({ stepKey, action }).unwrap();
      toast.success(action === 'skip' ? 'Step skipped' : 'Step reopened');
    } catch {
      // shown inline from error
    }
  };

  return (
    <SectionCard title="Setup checklist" description="Open each step to enter the details. Progress updates when the data is saved.">
      <ApiErrorNotice error={error} title="Step not updated" />
      <ul className="divide-y divide-gray-100">
        {steps.map((step) => {
          const link = STEP_LINKS[step.key];
          return (
            <li key={step.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900">
                  {step.title}{step.required ? '' : <span className="text-gray-500"> (optional)</span>}
                </p>
                {STEP_NOTES[step.key] && <p className="text-xs text-gray-500">{STEP_NOTES[step.key]}</p>}
                {step.completed_at && <p className="text-xs text-gray-500">Completed</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={STEP_STATUS_BADGE[step.status] || step.status} label={humanize(step.status)} />
                {link && (
                  <Link href={link.href} className="text-sm font-medium text-primary-700 hover:underline">{link.label}</Link>
                )}
                {step.status === 'skipped' ? (
                  <Button size="sm" variant="secondary" isLoading={isLoading} onPress={() => change(step.key, 'reopen')}>Reopen</Button>
                ) : step.status !== 'done' && (
                  <Button size="sm" variant="secondary" isLoading={isLoading} onPress={() => change(step.key, 'skip')}>Skip</Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}
