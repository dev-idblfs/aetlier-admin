/**
 * Platform console: clinic signup links. Create one, then approve or reject what the clinic sends.
 */

'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input } from '@/lib/heroui';
import { Alert, DataTable, PageHeader, SectionCard, StatusBadge } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import SignupReview from '@/features/platform/signup/SignupReview';
import { humanize } from '@/features/platform/format';
import { useCreateSignupLinkMutation, useGetPlatformSignupsQuery, useRevokeSignupLinkMutation } from '@/redux/services/api';

const PAGE_SIZE = 20;

export default function PlatformSignupsPage() {
  const [page, setPage] = useState(1);
  const [reviewing, setReviewing] = useState(null);
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const { data, isLoading, isFetching, error } = useGetPlatformSignupsQuery({ page, page_size: PAGE_SIZE });
  const [createLink, creation] = useCreateSignupLinkMutation();
  const [revoke, revocation] = useRevokeSignupLinkMutation();
  const link = creation.data;

  const onCreate = async () => {
    try {
      await createLink({ email: email.trim() || undefined, note: note.trim() || undefined }).unwrap();
      setEmail('');
      setNote('');
    } catch {
      // shown inline
    }
  };

  const copy = () => navigator.clipboard.writeText(link.url).then(
    () => toast.success('Link copied'),
    () => toast.error('Could not copy. Select the link and copy it.'),
  );

  const columns = [
    {
      key: 'clinic',
      label: 'Clinic',
      render: (row) => (
        <div>
          <span className="text-sm font-medium text-gray-900">{row.details?.legal_name || row.note || row.email || 'Unused link'}</span>
          <p className="text-xs text-gray-500">{row.web_address || row.email || ''}</p>
        </div>
      ),
    },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} label={humanize(row.status)} /> },
    {
      key: 'expires_at',
      label: 'Link expires',
      render: (row) => <span className="text-sm text-gray-700">{row.status === 'open' ? new Date(`${row.expires_at}Z`).toLocaleDateString('en-IN') : '—'}</span>,
    },
    {
      key: 'actions',
      label: '',
      render: (row) => (
        <>
          {row.status === 'submitted' && <Button size="sm" color="primary" onPress={() => setReviewing(row)}>Review</Button>}
          {row.status === 'open' && <Button size="sm" variant="flat" isDisabled={revocation.isLoading} onPress={() => revoke(row.id)}>Withdraw</Button>}
        </>
      ),
    },
  ];

  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <PageHeader title="Signups" description="Send a clinic a link to enter its own details, then approve it." />
      <SectionCard title="New signup link" description="Works once and lasts 7 days.">
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <Input label="Clinic's email (optional)" type="email" value={email} onValueChange={setEmail} description="The link is also emailed there" className="max-w-xs" />
            <Input label="Note (optional)" value={note} onValueChange={setNote} description="Only you see this" className="max-w-xs" />
            <Button color="primary" isLoading={creation.isLoading} onPress={onCreate}>Create link</Button>
          </div>
          <ApiErrorNotice error={creation.error} title="Could not create the link" />
          {link && (
            <Alert variant="success" title={link.email_sent ? 'Link created and emailed' : 'Link created'} message="Copy it now. It is not shown again.">
              <p className="mt-2 break-all text-sm"><code>{link.url}</code></p>
              <Button size="sm" variant="flat" onPress={copy} className="mt-2">Copy link</Button>
              {link.email && !link.email_sent && <p className="mt-2 text-sm">The email could not be sent. Send the link yourself.</p>}
            </Alert>
          )}
        </div>
      </SectionCard>

      {reviewing && <SignupReview key={reviewing.id} signup={reviewing} onClose={() => setReviewing(null)} />}

      <ApiErrorNotice error={error || revocation.error} title="Could not load or change signups" />
      <DataTable
        columns={columns}
        data={data?.items || []}
        isLoading={isLoading || isFetching}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        emptyMessage="No signup links yet."
      />
    </div>
  );
}
