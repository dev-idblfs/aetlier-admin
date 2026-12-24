/** Onboarding view for one brand: steps, agreements, go-live blockers, documents and invitations. */

'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input } from '@/lib/heroui';
import { Alert, SectionCard, StatusBadge } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import { DOCUMENT_KIND_LABEL } from '@/features/platform/constants';
import { formatDate, humanize } from '@/features/platform/format';
import {
  useDownloadPlatformDocumentMutation,
  useGetPlatformOnboardingQuery,
  useRejectPlatformGoLiveMutation,
  useResendPlatformInvitationMutation,
  useReviewPlatformDocumentMutation,
} from '@/redux/services/api';

function GoLiveRejectForm({ brandId }) {
  const [reason, setReason] = useState('');
  const [open, setOpen] = useState(false);
  const [reject, { isLoading, error }] = useRejectPlatformGoLiveMutation();

  const handleReject = async () => {
    try {
      await reject({ brandId, reason: reason.trim() }).unwrap();
      toast.success('Go-live rejected. The brand has been returned to onboarding.');
      setReason('');
      setOpen(false);
    } catch {
      // shown inline from error
    }
  };

  if (!open) {
    return <Button size="sm" variant="secondary" color="danger" onPress={() => setOpen(true)}>Reject go-live</Button>;
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <Input label="Reason shown to the brand admin" value={reason} onValueChange={setReason} className="flex-1 min-w-60" />
        <Button size="sm" color="danger" isLoading={isLoading} isDisabled={!reason.trim()} onPress={handleReject}>Confirm rejection</Button>
        <Button size="sm" variant="secondary" onPress={() => setOpen(false)}>Cancel</Button>
      </div>
      <ApiErrorNotice error={error} title="Rejection not saved" />
    </div>
  );
}

const STEP_BADGE = { done: 'active', skipped: 'draft', blocked: 'cancelled', pending: 'pending' };
const DOC_BADGE = { approved: 'active', rejected: 'cancelled', pending: 'pending' };

function DocumentRow({ brandId, document }) {
  const [review, { isLoading, error }] = useReviewPlatformDocumentMutation();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [fetchFile, { isLoading: downloading, error: downloadError }] = useDownloadPlatformDocumentMutation();

  const download = async () => {
    try {
      const url = await fetchFile({ brandId, documentId: document.id }).unwrap();
      const link = window.document.createElement('a');
      link.href = url;
      link.download = document.file_name || `${document.kind}-document`;
      link.click();
      // Revoking immediately can cancel the download in some browsers.
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      // shown inline from downloadError
    }
  };

  const submit = async (status) => {
    try {
      await review({
        brandId,
        documentId: document.id,
        status,
        ...(status === 'rejected' ? { reject_reason: reason.trim() } : {}),
      }).unwrap();
      toast.success(`Document ${status}`);
      setRejecting(false);
      setReason('');
    } catch {
      // shown inline from error
    }
  };

  return (
    <li className="rounded-lg border border-gray-200 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-gray-900">{DOCUMENT_KIND_LABEL[document.kind] || humanize(document.kind)}</p>
          <p className="text-xs text-gray-500">{document.file_name || 'File'} · uploaded {formatDate(document.uploaded_at)}</p>
        </div>
        <StatusBadge status={DOC_BADGE[document.review_status] || document.review_status} label={humanize(document.review_status)} />
      </div>
      {document.reject_reason && <p className="text-xs text-danger-700">Rejected: {document.reject_reason}</p>}
      <Button size="sm" variant="secondary" isLoading={downloading} onPress={download}>Download</Button>
      <ApiErrorNotice error={downloadError} title="Document not downloaded" />
      {document.review_status !== 'approved' && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" color="primary" isLoading={isLoading && !rejecting} onPress={() => submit('approved')}>Approve</Button>
          {!rejecting && <Button size="sm" variant="secondary" color="danger" onPress={() => setRejecting(true)}>Reject</Button>}
        </div>
      )}
      {rejecting && (
        <div className="flex flex-wrap items-end gap-2">
          <Input label="Reason shown to the brand" value={reason} onValueChange={setReason} className="flex-1 min-w-60" />
          <Button size="sm" color="danger" isLoading={isLoading} isDisabled={!reason.trim()} onPress={() => submit('rejected')}>Confirm reject</Button>
          <Button size="sm" variant="secondary" onPress={() => setRejecting(false)}>Cancel</Button>
        </div>
      )}
      <ApiErrorNotice error={error} title="Review not saved" />
    </li>
  );
}

function InvitationCard({ brandId }) {
  const [email, setEmail] = useState('');
  const [resend, { isLoading, error }] = useResendPlatformInvitationMutation();

  const handleResend = async () => {
    try {
      await resend({ brandId, email: email.trim() || undefined }).unwrap();
      toast.success('Invitation sent. The previous link no longer works.');
      setEmail('');
    } catch {
      // shown inline from error
    }
  };

  return (
    <SectionCard title="Invitation" description="Sends a new invitation link. The previous unaccepted link stops working. Valid for 72 hours.">
      <div className="flex flex-wrap items-end gap-2">
        <Input label="Email (optional, defaults to the brand admin)" type="email" value={email} onValueChange={setEmail} className="flex-1 min-w-60" />
        <Button color="primary" isLoading={isLoading} onPress={handleResend}>Resend invitation</Button>
      </div>
      <ApiErrorNotice error={error} title="Invitation not sent" className="mt-3" />
    </SectionCard>
  );
}

export default function BrandOnboardingTab({ brand }) {
  const { data, error, isLoading } = useGetPlatformOnboardingQuery(brand.id);

  if (isLoading) return <p className="text-sm text-gray-500">Loading onboarding…</p>;
  if (error) return <ApiErrorNotice error={error} title="Onboarding unavailable" />;

  const blockers = data?.go_live_blockers || [];
  const request = data?.go_live_request;

  return (
    <div className="space-y-4">
      <SectionCard title="Go-live" description="A go-live request from the brand admin, and what still blocks it.">
        {request ? (
          <div className="space-y-2 text-sm text-gray-700">
            <p>
              Request: <StatusBadge status={request.status === 'pending' ? 'pending' : 'active'} label={humanize(request.status)} /> · {formatDate(request.requested_at)}
            </p>
            {request.reject_reason && <p className="text-xs text-danger-700">Last rejection: {request.reject_reason}</p>}
            {request.status === 'pending' && <GoLiveRejectForm brandId={brand.id} />}
          </div>
        ) : (
          <p className="text-sm text-gray-500">No go-live request yet.</p>
        )}
        {blockers.length > 0 ? (
          <Alert variant="warning" title="Blocked" message="These must be resolved before the brand can go live.">
            <ul className="mt-2 list-disc pl-5 text-sm">
              {blockers.map((blocker) => (
                <li key={`${blocker.code}-${blocker.capability || ''}`}>{blocker.message}</li>
              ))}
            </ul>
          </Alert>
        ) : (
          <Alert variant="success" title="No blockers" message="The brand meets every go-live check." />
        )}
      </SectionCard>

      <SectionCard title="Setup steps">
        <ul className="divide-y divide-gray-100">
          {(data?.steps || []).map((step) => (
            <li key={step.key} className="flex items-center justify-between gap-2 py-2">
              <span className="text-sm text-gray-900">{step.title}{step.required ? '' : ' (optional)'}</span>
              <StatusBadge status={STEP_BADGE[step.status] || step.status} label={humanize(step.status)} />
            </li>
          ))}
        </ul>
      </SectionCard>

      <SectionCard title="Agreements">
        <ul className="space-y-1 text-sm">
          {(data?.agreements || []).map((agreement) => (
            <li key={agreement.key} className="flex justify-between gap-2">
              <span>{humanize(agreement.key)} (v{agreement.version})</span>
              <span className={agreement.accepted ? 'text-success-700' : 'text-gray-500'}>{agreement.accepted ? 'Accepted' : 'Not accepted'}</span>
            </li>
          ))}
        </ul>
      </SectionCard>

      <SectionCard title="Compliance documents" description="Review GST, clinical establishment and PAN documents before go-live.">
        {(data?.documents || []).length === 0 && <p className="text-sm text-gray-500">No documents uploaded yet.</p>}
        <ul className="space-y-3">
          {(data?.documents || []).map((document) => (
            <DocumentRow key={document.id} brandId={brand.id} document={document} />
          ))}
        </ul>
      </SectionCard>

      <InvitationCard brandId={brand.id} />
    </div>
  );
}
