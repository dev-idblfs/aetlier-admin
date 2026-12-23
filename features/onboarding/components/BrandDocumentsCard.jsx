/** Upload compliance documents (GST certificate, clinical establishment, PAN) and see their review status. */

'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button } from '@/lib/heroui';
import { SectionCard, StatusBadge } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import { DOCUMENT_KIND_LABEL } from '@/features/platform/constants';
import { formatDate, humanize } from '@/features/platform/format';
import { DOCUMENT_KIND_OPTIONS } from '@/features/onboarding/constants';
import { useGetBrandDocumentsQuery, useUploadBrandDocumentMutation } from '@/redux/services/api';

const REVIEW_BADGE = { approved: 'active', rejected: 'cancelled', pending: 'pending' };

export default function BrandDocumentsCard() {
  const { data: documents = [], error: listError } = useGetBrandDocumentsQuery();
  const [upload, { isLoading, error: uploadError }] = useUploadBrandDocumentMutation();
  const [kind, setKind] = useState('gst_certificate');
  const [file, setFile] = useState(null);

  const handleUpload = async () => {
    if (!file) return;
    const body = new FormData();
    body.append('kind', kind);
    body.append('file', file);
    try {
      await upload(body).unwrap();
      toast.success('Document uploaded for review');
      setFile(null);
    } catch {
      // shown inline from uploadError
    }
  };

  return (
    <SectionCard title="Compliance documents" description="Aetlier reviews these before go-live. A rejected document shows the reason here; upload a corrected copy.">
      <ApiErrorNotice error={listError} title="Documents unavailable" />
      <ul className="divide-y divide-gray-100">
        {documents.length === 0 && <li className="py-2 text-sm text-gray-500">No documents uploaded yet.</li>}
        {documents.map((document) => (
          <li key={document.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div>
              <p className="text-sm text-gray-900">{DOCUMENT_KIND_LABEL[document.kind] || humanize(document.kind)}</p>
              <p className="text-xs text-gray-500">{document.file_name || 'File'} · uploaded {formatDate(document.uploaded_at)}</p>
              {document.reject_reason && <p className="text-xs text-danger-700">Rejected: {document.reject_reason}</p>}
            </div>
            <StatusBadge status={REVIEW_BADGE[document.review_status] || document.review_status} label={humanize(document.review_status)} />
          </li>
        ))}
      </ul>
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-[220px_1fr_auto] gap-3 items-end">
        <SimpleSelect label="Document" value={kind} onChange={setKind} options={DOCUMENT_KIND_OPTIONS} />
        <input
          type="file"
          accept="application/pdf,image/png,image/jpeg"
          aria-label="Document file"
          className="text-sm"
          onChange={(event) => setFile(event.target.files?.[0] || null)}
        />
        <Button color="primary" isLoading={isLoading} isDisabled={!file} onPress={handleUpload}>Upload</Button>
      </div>
      <ApiErrorNotice error={uploadError} title="Upload failed" className="mt-3" />
    </SectionCard>
  );
}
