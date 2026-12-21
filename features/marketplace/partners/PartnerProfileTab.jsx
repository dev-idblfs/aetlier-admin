'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input, Textarea, useDisclosure } from '@/lib/heroui';
import { Plus, Trash2 } from '@/lib/icons';
import { Alert, FormModal, SectionCard, StatusBadge } from '@/components/ui';
import {
    useChangePartnerStatusMutation,
    useDeletePartnerContactMutation,
    useSavePartnerContactMutation,
    useUpdatePartnerMutation,
    useUploadPartnerLogoMutation,
} from '@/redux/services/marketplaceApi';
import SimpleSelect from '../components/SimpleSelect';
import { PARTNER_CONTACT_ROLES, PARTNER_STATUS_ACTIONS } from '../constants';
import { apiError, humanize, toOptions } from '../format';

const PROFILE_FIELDS = [
    'display_name', 'legal_name', 'slug', 'description', 'website', 'support_phone', 'support_email',
    'gstin', 'pan', 'registered_address', 'registered_pincode',
];
const profileForm = (partner) => Object.fromEntries(PROFILE_FIELDS.map((k) => [k, partner[k] ?? '']));
const EMPTY_CONTACT = { role: 'operations', name: '', email: '', phone: '', is_primary: false };

export default function PartnerProfileTab({ partner, canManage }) {
    const [form, setForm] = useState(() => profileForm(partner));
    const [seededFrom, setSeededFrom] = useState(partner);
    if (partner !== seededFrom) {
        setSeededFrom(partner);
        setForm(profileForm(partner));
    }
    const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

    const [updatePartner, { isLoading: saving }] = useUpdatePartnerMutation();
    const [changeStatus, { isLoading: changing }] = useChangePartnerStatusMutation();
    const [uploadLogo, { isLoading: uploadingLogo }] = useUploadPartnerLogoMutation();
    const [saveContact, { isLoading: savingContact }] = useSavePartnerContactMutation();
    const [deleteContact] = useDeletePartnerContactMutation();

    const statusModal = useDisclosure();
    const [target, setTarget] = useState(null);
    const [reason, setReason] = useState('');
    const contactModal = useDisclosure();
    const [contact, setContact] = useState(EMPTY_CONTACT);

    const handleSave = async () => {
        const body = Object.fromEntries(
            Object.entries(form).map(([k, v]) => [k, typeof v === 'string' && v.trim() === '' ? null : v]),
        );
        try {
            await updatePartner({ id: partner.id, ...body }).unwrap();
            toast.success('Profile saved');
        } catch (err) {
            toast.error(apiError(err, 'Could not save profile'));
        }
    };

    const handleStatus = async () => {
        try {
            await changeStatus({ id: partner.id, status: target, reason: reason || null }).unwrap();
            toast.success(`Partner is now ${humanize(target).toLowerCase()}`);
            statusModal.onOpenChange(false);
            setReason('');
        } catch (err) {
            toast.error(apiError(err, 'Status change refused'));
        }
    };

    const handleContact = async () => {
        const { id: contactId, ...body } = contact;
        try {
            await saveContact({
                partnerId: partner.id,
                contactId,
                ...body,
                email: body.email || null,
                phone: body.phone || null,
            }).unwrap();
            toast.success('Contact saved');
            contactModal.onOpenChange(false);
        } catch (err) {
            toast.error(apiError(err, 'Could not save contact'));
        }
    };

    const actions = PARTNER_STATUS_ACTIONS[partner.status] || [];
    const missing = partner.missing_requirements || [];

    return (
        <div className="space-y-6">
            <SectionCard
                title="Lifecycle"
                description="Only active partners are bookable. Activation requires every onboarding requirement."
                headerAction={<StatusBadge status={partner.status} />}
            >
                {missing.length > 0 && (
                    <Alert variant="warning" title="Before this lab can go live">
                        <ul className="list-disc pl-5 text-sm space-y-1">
                            {missing.map((m) => <li key={m}>{m}</li>)}
                        </ul>
                    </Alert>
                )}
                {partner.status_reason && (
                    <p className="text-sm text-gray-600 mt-3">Last status note: {partner.status_reason}</p>
                )}
                {canManage && actions.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-4">
                        {actions.map((s) => (
                            <Button
                                key={s}
                                size="sm"
                                variant={s === 'active' ? 'solid' : 'flat'}
                                color={s === 'active' ? 'primary' : s === 'offboarded' || s === 'suspended' ? 'danger' : 'default'}
                                isDisabled={s === 'active' && missing.length > 0}
                                onPress={() => { setTarget(s); statusModal.onOpen(); }}
                            >
                                {s === 'under_review' ? 'Submit for review' : s === 'active' ? 'Activate' : humanize(s)}
                            </Button>
                        ))}
                    </div>
                )}
            </SectionCard>

            <SectionCard title="Profile" description="Public lab profile and seller details shown at checkout.">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input label="Display name" isRequired value={form.display_name || ''} onValueChange={set('display_name')} isDisabled={!canManage} />
                    <Input label="Legal name" isRequired value={form.legal_name || ''} onValueChange={set('legal_name')} isDisabled={!canManage} />
                    <Input label="URL slug" value={form.slug || ''} onValueChange={set('slug')} isDisabled={!canManage}
                        description="Public page: /labs/{slug}" />
                    <Input label="Website" value={form.website || ''} onValueChange={set('website')} isDisabled={!canManage} />
                    <Input label="Support phone" value={form.support_phone || ''} onValueChange={set('support_phone')} isDisabled={!canManage} />
                    <Input label="Support email" value={form.support_email || ''} onValueChange={set('support_email')} isDisabled={!canManage} />
                    <Input label="GSTIN" value={form.gstin || ''} onValueChange={(v) => set('gstin')(v.toUpperCase())} isDisabled={!canManage} />
                    <Input label="PAN" value={form.pan || ''} onValueChange={(v) => set('pan')(v.toUpperCase())} isDisabled={!canManage} />
                    <Input label="Registered address" value={form.registered_address || ''} onValueChange={set('registered_address')}
                        isDisabled={!canManage} className="sm:col-span-2" />
                    <Input label="Registered PIN code" value={form.registered_pincode || ''} onValueChange={set('registered_pincode')}
                        isDisabled={!canManage} />
                </div>
                <Textarea label="About the lab" className="mt-4" minRows={3} value={form.description || ''}
                    onValueChange={set('description')} isDisabled={!canManage} />
                {canManage && (
                    <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
                        <label className="text-sm text-gray-600 flex items-center gap-2">
                            Logo
                            <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                disabled={uploadingLogo}
                                onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    try {
                                        await uploadLogo({ id: partner.id, file }).unwrap();
                                        toast.success('Logo updated');
                                    } catch (err) {
                                        toast.error(apiError(err, 'Logo upload failed'));
                                    }
                                }}
                            />
                        </label>
                        <Button color="primary" onPress={handleSave} isLoading={saving}>Save profile</Button>
                    </div>
                )}
            </SectionCard>

            <SectionCard
                title="Contacts"
                description="Operations, finance, escalation and grievance contacts at the lab."
                headerAction={canManage ? (
                    <Button size="sm" variant="flat" startContent={<Plus className="w-4 h-4" />}
                        onPress={() => { setContact(EMPTY_CONTACT); contactModal.onOpen(); }}>
                        Add contact
                    </Button>
                ) : null}
            >
                {partner.contacts?.length ? (
                    <ul className="divide-y divide-gray-100">
                        {partner.contacts.map((c) => (
                            <li key={c.id} className="py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                                <button type="button" className="text-left" disabled={!canManage}
                                    onClick={() => { setContact({ ...EMPTY_CONTACT, ...c, email: c.email || '', phone: c.phone || '' }); contactModal.onOpen(); }}>
                                    <p className="font-medium text-gray-900">
                                        {c.name} {c.is_primary && <span className="text-xs text-primary-600">(primary)</span>}
                                    </p>
                                    <p className="text-xs text-gray-500">
                                        {humanize(c.role)} · {[c.phone, c.email].filter(Boolean).join(' · ') || 'No contact details'}
                                    </p>
                                </button>
                                {canManage && (
                                    <Button isIconOnly className="min-w-11 min-h-11 sm:min-w-8 sm:min-h-8" size="sm" variant="light" color="danger" aria-label="Remove contact"
                                        onPress={async () => {
                                            try {
                                                await deleteContact({ partnerId: partner.id, contactId: c.id }).unwrap();
                                            } catch (err) {
                                                toast.error(apiError(err));
                                            }
                                        }}>
                                        <Trash2 className="w-4 h-4" />
                                    </Button>
                                )}
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-gray-500">No contacts yet.</p>
                )}
            </SectionCard>

            <FormModal
                isOpen={statusModal.isOpen}
                onOpenChange={statusModal.onOpenChange}
                title={`Change status to “${humanize(target)}”`}
                submitLabel="Confirm"
                submitColor={target === 'suspended' || target === 'offboarded' ? 'danger' : 'primary'}
                onSubmit={handleStatus}
                isLoading={changing}
            >
                <Textarea label="Reason / note" value={reason} onValueChange={setReason} minRows={2}
                    description="Kept in the audit trail. Suspending hides the lab's tests from customers immediately." />
            </FormModal>

            <FormModal
                isOpen={contactModal.isOpen}
                onOpenChange={contactModal.onOpenChange}
                title={contact.id ? 'Edit contact' : 'Add contact'}
                onSubmit={handleContact}
                isLoading={savingContact}
                isDisabled={!contact.name.trim() || (!contact.email && !contact.phone)}
            >
                <div className="space-y-4">
                    <SimpleSelect label="Role" value={contact.role} options={toOptions(PARTNER_CONTACT_ROLES)}
                        onChange={(v) => setContact((p) => ({ ...p, role: v || 'operations' }))} />
                    <Input label="Name" isRequired value={contact.name} onValueChange={(v) => setContact((p) => ({ ...p, name: v }))} />
                    <Input label="Phone" value={contact.phone} onValueChange={(v) => setContact((p) => ({ ...p, phone: v }))} />
                    <Input label="Email" type="email" value={contact.email} onValueChange={(v) => setContact((p) => ({ ...p, email: v }))} />
                    <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={contact.is_primary}
                            onChange={(e) => setContact((p) => ({ ...p, is_primary: e.target.checked }))} />
                        Primary contact for this role
                    </label>
                </div>
            </FormModal>
        </div>
    );
}
