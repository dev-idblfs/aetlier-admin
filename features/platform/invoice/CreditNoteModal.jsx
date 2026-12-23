/** Issue a credit note against a SaaS invoice. */

'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Input } from '@/lib/heroui';
import { FormModal } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import { useCreatePlatformCreditNoteMutation } from '@/redux/services/api';

export default function CreditNoteModal({ isOpen, onClose, invoice }) {
  const [createCreditNote, { isLoading, error }] = useCreatePlatformCreditNoteMutation();
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  const handleSubmit = async () => {
    try {
      await createCreditNote({ invoiceId: invoice.id, amount: amount.trim(), reason: reason.trim() }).unwrap();
      toast.success('Credit note issued');
      setAmount('');
      setReason('');
      onClose();
    } catch {
      // shown inline from error
    }
  };

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      onSubmit={handleSubmit}
      title="Issue credit note"
      submitLabel="Issue credit note"
      isLoading={isLoading}
      isDisabled={!amount.trim() || !reason.trim()}
    >
      <div className="space-y-3">
        <p className="text-sm text-gray-600">Amount is GST-inclusive and is credited against this invoice.</p>
        <Input label="Amount (₹)" type="number" value={amount} onValueChange={setAmount} isRequired />
        <Input label="Reason" value={reason} onValueChange={setReason} isRequired />
        <ApiErrorNotice error={error} title="Credit note not issued" />
      </div>
    </FormModal>
  );
}
