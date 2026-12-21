'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input, Textarea, useDisclosure } from '@/lib/heroui';
import { Download, Plus, Trash2, Upload } from '@/lib/icons';
import { FormModal, SectionCard, StatusBadge } from '@/components/ui';
import {
    useAddPartnerAccreditationMutation,
    useDeletePartnerAccreditationMutation,
    useLazyGetPartnerDocumentUrlQuery,
    useReviewPartnerDocumentMutation,
    useUploadPartnerDocumentMutation,
} from '@/redux/services/marketplaceApi';
import SimpleSelect from '../components/SimpleSelect';
import { ACCREDITATION_BODIES, PARTNER_DOCUMENT_LABELS, PARTNER_DOCUMENT_TYPES } from '../constants';
import { apiError, formatInstant, humanize, toOptions } from '../format';

const EMPTY_ACCREDITATION = {
    body: 'NABL', certificate_number: '', valid_from: '', valid_until: '', scope_note: '', document_id: '',
};

export default function PartnerKycTab({ partner, canManage }) {
    const [uploadDocument, { isLoading: uploading }] = useUploadPartnerDocumentMutation();
    const [reviewDocument, { isLoading: reviewing }] = useReviewPartnerDocumentMutation();
    const [getDocumentUrl] = useLazyGetPartnerDocumentUrlQuery();
    const [addAccreditation, { isLoading: addingAccreditation }] = useAddPartnerAccreditationMutation();
    const [deleteAccreditation] = useDeletePartnerAccreditationMutation();

    const [docType, setDocType] = useState('pan_card');
    const [expiresOn, setExpiresOn] = useState('');
    const [file, setFile] = useState(null);

    const rejectModal = useDisclosure();
    const [rejecting, setRejecting] = useState(null);
    const [rejectReason, setRejectReason] = useState('');

    const accreditationModal = useDisclosure();
    const [accreditation, setAccreditation] = useState(EMPTY_ACCREDITATION);
    const setAcc = (key) => (value) => setAccreditation((p) => ({ ...p, [key]: value }));

    const handleUpload = async () => {
        if (!file) return;
        try {
            await uploadDocument({ partnerId: partner.id, documentType: docType, expiresOn: expiresOn || null, file }).unwrap();
            toast.success('Document uploaded for review');
            setFile(null);
            setExpiresOn('');
        } catch (err) {
            toast.error(apiError(err, 'Upload failed'));
        }
    };

    const review = async (documentId, status, rejection_reason = null) => {
        try {
            await reviewDocument({ partnerId: partner.id, documentId, status, rejection_reason }).unwrap();
            toast.success(status === 'approved' ? 'Document approved' : 'Document rejected');
            return true;
        } catch (err) {
            toast.error(apiError(err, 'Review failed'));
            return false;
        }
    };

    const openDocument = async (documentId) => {
        try {
            const res = await getDocumentUrl({ partnerId: partner.id, documentId }).unwrap();
            const url = res?.url || res?.download_url;
            if (url) window.open(url, '_blank', 'noopener,noreferrer');
        } catch (err) {
            toast.error(apiError(err, 'Could not open document'));
        }
    };

    const handleAccreditation = async () => {
        try {
            await addAccreditation({
                partnerId: partner.id,
                ...accreditation,
                scope_note: accreditation.scope_note || null,
                document_id: accreditation.document_id || null,
            }).unwrap();
            toast.success('Accreditation added');
            accreditationModal.onOpenChange(false);
        } catch (err) {
            toast.error(apiError(err, 'Could not add accreditation'));
        }
    };

    const docOptions = toOptions(PARTNER_DOCUMENT_TYPES, PARTNER_DOCUMENT_LABELS);
    const docLabel = (type) => PARTNER_DOCUMENT_LABELS[type] || humanize(type);

    return (
        <div className="space-y-6">
            <SectionCard
                title="KYC documents"
                description="PAN, GST certificate, cancelled cheque, Clinical Establishment registration, partner agreement and DPA. Only approved, unexpired documents count towards activation."
            >
                {canManage && (
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end mb-4">
                        <SimpleSelect label="Document type" value={docType} options={docOptions} onChange={(v) => setDocType(v || 'other')} />
                        <Input label="Expires on" type="date" value={expiresOn} onValueChange={setExpiresOn} />
                        <input type="file" accept="application/pdf,image/png,image/jpeg"
                            onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-sm" />
                        <Button color="primary" startContent={<Upload className="w-4 h-4" />} isDisabled={!file}
                            isLoading={uploading} onPress={handleUpload}>
                            Upload
                        </Button>
                    </div>
                )}
                {partner.documents?.length ? (
                    <ul className="divide-y divide-gray-100">
                        {partner.documents.map((d) => (
                            <li key={d.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="font-medium text-gray-900">{docLabel(d.document_type)}</p>
                                    <p className="text-xs text-gray-500">
                                        {d.file_name} · uploaded {formatInstant(d.created_at)}
                                        {d.expires_on ? ` · expires ${d.expires_on}` : ''}
                                    </p>
                                    {d.rejection_reason && <p className="text-xs text-danger mt-1">Rejected: {d.rejection_reason}</p>}
                                </div>
                                <div className="flex items-center gap-2">
                                    <StatusBadge status={d.status} />
                                    <Button size="sm" variant="light" isIconOnly className="min-w-11 min-h-11 sm:min-w-8 sm:min-h-8" aria-label="Open document" onPress={() => openDocument(d.id)}>
                                        <Download className="w-4 h-4" />
                                    </Button>
                                    {canManage && d.status === 'pending' && (
                                        <>
                                            <Button size="sm" color="success" variant="flat" isDisabled={reviewing}
                                                onPress={() => review(d.id, 'approved')}>
                                                Approve
                                            </Button>
                                            <Button size="sm" color="danger" variant="flat"
                                                onPress={() => { setRejecting(d); setRejectReason(''); rejectModal.onOpen(); }}>
                                                Reject
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-gray-500">No documents uploaded.</p>
                )}
            </SectionCard>

            <SectionCard
                title="Accreditations"
                description="NABL / CAP / ISO 15189 / NABH. A badge is shown publicly only while the certificate is valid."
                headerAction={canManage ? (
                    <Button size="sm" variant="flat" startContent={<Plus className="w-4 h-4" />}
                        onPress={() => { setAccreditation(EMPTY_ACCREDITATION); accreditationModal.onOpen(); }}>
                        Add
                    </Button>
                ) : null}
            >
                {partner.accreditation_records?.length ? (
                    <ul className="divide-y divide-gray-100">
                        {partner.accreditation_records.map((a) => (
                            <li key={a.id} className="py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                                <div>
                                    <p className="font-medium text-gray-900">{a.body} · {a.certificate_number}</p>
                                    <p className="text-xs text-gray-500">
                                        {a.valid_from} → {a.valid_until}{a.scope_note ? ` · ${a.scope_note}` : ''}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <StatusBadge status={a.is_valid ? 'active' : 'expired'} label={a.is_valid ? 'Valid' : 'Not valid'} />
                                    {canManage && (
                                        <Button isIconOnly className="min-w-11 min-h-11 sm:min-w-8 sm:min-h-8" size="sm" variant="light" color="danger" aria-label="Delete accreditation"
                                            onPress={async () => {
                                                try {
                                                    await deleteAccreditation({ partnerId: partner.id, accreditationId: a.id }).unwrap();
                                                } catch (err) {
                                                    toast.error(apiError(err));
                                                }
                                            }}>
                                            <Trash2 className="w-4 h-4" />
                                        </Button>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-gray-500">No accreditations recorded.</p>
                )}
            </SectionCard>

            <FormModal
                isOpen={rejectModal.isOpen}
                onOpenChange={rejectModal.onOpenChange}
                title={`Reject ${rejecting ? docLabel(rejecting.document_type) : 'document'}`}
                submitLabel="Reject"
                submitColor="danger"
                isLoading={reviewing}
                isDisabled={!rejectReason.trim()}
                onSubmit={async () => {
                    if (await review(rejecting.id, 'rejected', rejectReason.trim())) rejectModal.onOpenChange(false);
                }}
            >
                <Textarea label="Reason" isRequired value={rejectReason} onValueChange={setRejectReason} minRows={2} />
            </FormModal>

            <FormModal
                isOpen={accreditationModal.isOpen}
                onOpenChange={accreditationModal.onOpenChange}
                title="Add accreditation"
                onSubmit={handleAccreditation}
                isLoading={addingAccreditation}
                isDisabled={!accreditation.certificate_number.trim() || !accreditation.valid_from || !accreditation.valid_until}
            >
                <div className="space-y-4">
                    <SimpleSelect label="Body" value={accreditation.body} options={toOptions(ACCREDITATION_BODIES, {})}
                        onChange={(v) => setAcc('body')(v || 'NABL')} />
                    <Input label="Certificate number" isRequired value={accreditation.certificate_number}
                        onValueChange={setAcc('certificate_number')} />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input label="Valid from" type="date" isRequired value={accreditation.valid_from} onValueChange={setAcc('valid_from')} />
                        <Input label="Valid until" type="date" isRequired value={accreditation.valid_until} onValueChange={setAcc('valid_until')} />
                    </div>
                    <Input label="Scope note" value={accreditation.scope_note} onValueChange={setAcc('scope_note')}
                        description="e.g. Biochemistry, Haematology" />
                    <SimpleSelect
                        label="Certificate document (optional)"
                        value={accreditation.document_id}
                        options={(partner.documents || []).map((d) => ({ value: d.id, label: `${docLabel(d.document_type)} · ${d.file_name}` }))}
                        onChange={setAcc('document_id')}
                    />
                </div>
            </FormModal>
        </div>
    );
}
