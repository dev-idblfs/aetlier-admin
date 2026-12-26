/** One clinic's submitted details, with the web address to add before approving. */

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { Button, Input } from '@/lib/heroui';
import { SectionCard } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import { humanize } from '@/features/platform/format';
import { useApproveSignupMutation, useRejectSignupMutation } from '@/redux/services/api';

export default function SignupReview({ signup, onClose }) {
  const router = useRouter();
  const [approve, approval] = useApproveSignupMutation();
  const [reject, rejection] = useRejectSignupMutation();
  const [reason, setReason] = useState('');
  const [addressAdded, setAddressAdded] = useState(false);

  const onApprove = async () => {
    try {
      const run = await approve(signup.id).unwrap();
      toast.success('Approved. The clinic is being created.');
      router.push(`/platform/brands/${run.brand_id}`);
    } catch {
      // shown inline
    }
  };

  const onReject = async () => {
    try {
      await reject({ signupId: signup.id, reason: reason.trim() }).unwrap();
      toast.success('Rejected. The clinic has been emailed.');
      onClose();
    } catch {
      // shown inline
    }
  };

  return (
    <SectionCard title={`Review ${signup.details.legal_name}`} description="Set the clinic's plan on its page after approving.">
      <div className="space-y-4">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
          {Object.entries(signup.details).map(([key, value]) => (
            <div key={key}>
              <dt className="text-gray-500">{humanize(key)}</dt>
              <dd className="break-words text-gray-900">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="rounded-md bg-gray-50 p-3 text-sm text-gray-700">
          <p className="font-medium">Before approving, add {signup.web_address}:</p>
          <ul className="list-disc pl-5">
            <li>Vercel: add it as a domain on the admin project.</li>
            <li>Cloudflare: CNAME “{signup.slug}”, DNS only, same target as “aetlier”.</li>
            <li>Google Cloud: add https://{signup.web_address} to the OAuth JavaScript origins.</li>
          </ul>
          <label className="mt-2 flex items-center gap-2">
            <input type="checkbox" checked={addressAdded} onChange={(event) => setAddressAdded(event.target.checked)} />
            <span>The web address is added.</span>
          </label>
        </div>
        <ApiErrorNotice error={approval.error || rejection.error} title="Could not update the signup" />
        <div className="flex flex-wrap items-end gap-2">
          <Button color="primary" isDisabled={!addressAdded} isLoading={approval.isLoading} onPress={onApprove}>Approve</Button>
          <Input label="Reason for rejecting (sent to the clinic)" value={reason} onValueChange={setReason} className="max-w-sm" />
          <Button variant="flat" color="danger" isDisabled={!reason.trim()} isLoading={rejection.isLoading} onPress={onReject}>Reject</Button>
          <Button variant="light" onPress={onClose}>Close</Button>
        </div>
      </div>
    </SectionCard>
  );
}
