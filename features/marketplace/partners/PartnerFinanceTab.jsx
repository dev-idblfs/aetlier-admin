'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button, Input, Textarea, useDisclosure } from '@/lib/heroui';
import { Plus } from '@/lib/icons';
import { FormModal, SectionCard, StatusBadge } from '@/components/ui';
import {
    useAddPartnerBankAccountMutation,
    useAddPartnerCommercialTermMutation,
    useVerifyPartnerBankAccountMutation,
} from '@/redux/services/marketplaceApi';
import SimpleSelect from '../components/SimpleSelect';
import { COMMISSION_MODEL_LABELS, COMMISSION_MODELS } from '../constants';
import { apiError, formatInstant, toOptions } from '../format';

const EMPTY_BANK = { account_holder_name: '', account_number: '', ifsc: '', bank_name: '' };
const today = () => new Date().toISOString().slice(0, 10);
const emptyTerm = () => ({
    commission_model: 'percent_of_price', commission_value: '', settlement_cycle_days: '7', effective_from: today(), notes: '',
});

export default function PartnerFinanceTab({ partner, canManage }) {
    const [addBank, { isLoading: addingBank }] = useAddPartnerBankAccountMutation();
    const [verifyBank, { isLoading: verifying }] = useVerifyPartnerBankAccountMutation();
    const [addTerm, { isLoading: addingTerm }] = useAddPartnerCommercialTermMutation();

    const bankModal = useDisclosure();
    const [bank, setBank] = useState(EMPTY_BANK);
    const termModal = useDisclosure();
    const [term, setTerm] = useState(emptyTerm);

    const handleBank = async () => {
        try {
            await addBank({ partnerId: partner.id, ...bank, bank_name: bank.bank_name || null }).unwrap();
            toast.success('Bank account added — verify it before activation');
            bankModal.onOpenChange(false);
        } catch (err) {
            toast.error(apiError(err, 'Could not add bank account'));
        }
    };

    const handleTerm = async () => {
        try {
            await addTerm({
                partnerId: partner.id,
                ...term,
                commission_value: term.commission_value,
                settlement_cycle_days: Number(term.settlement_cycle_days),
                notes: term.notes || null,
            }).unwrap();
            toast.success('Commercial terms saved — the previous version is closed automatically');
            termModal.onOpenChange(false);
        } catch (err) {
            toast.error(apiError(err, 'Could not save terms'));
        }
    };

    const isPercent = term.commission_model === 'percent_of_price';

    return (
        <div className="space-y-6">
            <SectionCard
                title="Bank accounts"
                description="Payout destination for settlements. Numbers are stored encrypted; only the last digits are shown."
                headerAction={canManage ? (
                    <Button size="sm" variant="flat" startContent={<Plus className="w-4 h-4" />}
                        onPress={() => { setBank(EMPTY_BANK); bankModal.onOpen(); }}>
                        Add account
                    </Button>
                ) : null}
            >
                {partner.bank_accounts?.length ? (
                    <ul className="divide-y divide-gray-100">
                        {partner.bank_accounts.map((b) => (
                            <li key={b.id} className="py-2 flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <p className="font-medium text-gray-900">
                                        {b.account_holder_name} · {b.account_number_masked}
                                        {b.is_primary && <span className="ml-2 text-xs text-primary-600">primary</span>}
                                    </p>
                                    <p className="text-xs text-gray-500">
                                        {b.ifsc}{b.bank_name ? ` · ${b.bank_name}` : ''}
                                        {b.verified_at ? ` · verified ${formatInstant(b.verified_at)}` : ''}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <StatusBadge status={b.is_verified ? 'verified' : 'unverified'} />
                                    {canManage && !b.is_verified && (
                                        <Button size="sm" variant="flat" color="success" isLoading={verifying}
                                            onPress={async () => {
                                                try {
                                                    await verifyBank({ partnerId: partner.id, accountId: b.id }).unwrap();
                                                    toast.success('Marked verified');
                                                } catch (err) {
                                                    toast.error(apiError(err));
                                                }
                                            }}>
                                            Mark verified
                                        </Button>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-gray-500">No bank account yet.</p>
                )}
            </SectionCard>

            <SectionCard
                title="Commercial terms"
                description="Versioned. Each order books the partner's share using the terms effective on that day."
                headerAction={canManage ? (
                    <Button size="sm" variant="flat" startContent={<Plus className="w-4 h-4" />}
                        onPress={() => { setTerm(emptyTerm()); termModal.onOpen(); }}>
                        New version
                    </Button>
                ) : null}
            >
                {partner.commercial_terms?.length ? (
                    <ul className="divide-y divide-gray-100">
                        {partner.commercial_terms.map((t) => (
                            <li key={t.id} className="py-2">
                                <p className="font-medium text-gray-900">
                                    {t.commission_model === 'percent_of_price'
                                        ? `${t.commission_value}% commission on selling price`
                                        : 'Partner cost per test (from the price list)'}
                                    {' · '}settles every {t.settlement_cycle_days} days
                                </p>
                                <p className="text-xs text-gray-500">
                                    From {t.effective_from}{t.effective_to ? ` to ${t.effective_to}` : ' (current)'}
                                    {t.notes ? ` · ${t.notes}` : ''}
                                </p>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-gray-500">No commercial terms yet.</p>
                )}
            </SectionCard>

            <FormModal
                isOpen={bankModal.isOpen}
                onOpenChange={bankModal.onOpenChange}
                title="Add bank account"
                onSubmit={handleBank}
                isLoading={addingBank}
                isDisabled={!bank.account_holder_name.trim() || !bank.account_number.trim() || !bank.ifsc.trim()}
            >
                <div className="space-y-4">
                    <Input label="Account holder name" isRequired value={bank.account_holder_name}
                        onValueChange={(v) => setBank((p) => ({ ...p, account_holder_name: v }))} />
                    <Input label="Account number" isRequired value={bank.account_number} autoComplete="off"
                        onValueChange={(v) => setBank((p) => ({ ...p, account_number: v.replace(/\s/g, '') }))} />
                    <Input label="IFSC" isRequired value={bank.ifsc}
                        onValueChange={(v) => setBank((p) => ({ ...p, ifsc: v.toUpperCase() }))} />
                    <Input label="Bank name" value={bank.bank_name}
                        onValueChange={(v) => setBank((p) => ({ ...p, bank_name: v }))} />
                </div>
            </FormModal>

            <FormModal
                isOpen={termModal.isOpen}
                onOpenChange={termModal.onOpenChange}
                title="New commercial terms"
                onSubmit={handleTerm}
                isLoading={addingTerm}
                isDisabled={(isPercent && term.commission_value === '') || !term.effective_from}
            >
                <div className="space-y-4">
                    <SimpleSelect label="Model" value={term.commission_model}
                        options={toOptions(COMMISSION_MODELS, COMMISSION_MODEL_LABELS)}
                        onChange={(v) => setTerm((p) => ({ ...p, commission_model: v || 'percent_of_price', commission_value: v === 'partner_cost' ? '0' : p.commission_value }))} />
                    {isPercent && (
                        <Input label="Commission %" type="number" min="0" max="100" step="0.01" isRequired
                            value={term.commission_value} onValueChange={(v) => setTerm((p) => ({ ...p, commission_value: v }))} />
                    )}
                    {!isPercent && (
                        <p className="text-xs text-gray-500">
                            The lab is paid the <strong>partner cost</strong> set on each price-list row; Aetlier keeps the difference.
                        </p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input label="Settlement cycle (days)" type="number" min="1" value={term.settlement_cycle_days}
                            onValueChange={(v) => setTerm((p) => ({ ...p, settlement_cycle_days: v }))} />
                        <Input label="Effective from" type="date" isRequired value={term.effective_from}
                            onValueChange={(v) => setTerm((p) => ({ ...p, effective_from: v }))} />
                    </div>
                    <Textarea label="Notes" minRows={2} value={term.notes} onValueChange={(v) => setTerm((p) => ({ ...p, notes: v }))} />
                </div>
            </FormModal>
        </div>
    );
}
