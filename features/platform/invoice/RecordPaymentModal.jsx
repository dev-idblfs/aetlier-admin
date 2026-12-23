/** Record a manual payment against a SaaS invoice (bank transfer, UPI, cheque...). */

'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Input } from '@/lib/heroui';
import { FormModal } from '@/components/ui';
import ApiErrorNotice from '@/components/platform/ApiErrorNotice';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import { SAAS_PAYMENT_MODE_OPTIONS } from '@/features/platform/constants';
import { useRecordPlatformPaymentMutation } from '@/redux/services/api';

export default function RecordPaymentModal({ isOpen, onClose, invoice }) {
  const [recordPayment, { isLoading, error }] = useRecordPlatformPaymentMutation();
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('bank_transfer');
  const [reference, setReference] = useState('');
  const [paidOn, setPaidOn] = useState('');
  const [tdsDeducted, setTdsDeducted] = useState(false);

  const handleSubmit = async () => {
    try {
      await recordPayment({
        invoiceId: invoice.id,
        amount: amount.trim(),
        mode,
        reference: reference.trim() || undefined,
        paid_on: paidOn || undefined,
        tds_deducted: tdsDeducted,
      }).unwrap();
      toast.success('Payment recorded');
      setAmount('');
      setReference('');
      setPaidOn('');
      setTdsDeducted(false);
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
      title="Record payment"
      submitLabel="Record payment"
      isLoading={isLoading}
      isDisabled={!amount.trim()}
    >
      <div className="space-y-3">
        <p className="text-sm text-gray-600">Balance due: ₹{invoice.balance_due}. Corrections go through credit notes.</p>
        <Input label="Amount (₹)" type="number" value={amount} onValueChange={setAmount} isRequired />
        <SimpleSelect label="Mode" value={mode} onChange={setMode} options={SAAS_PAYMENT_MODE_OPTIONS} />
        <Input label="Reference / UTR" value={reference} onValueChange={setReference} />
        <Input label="Paid on" type="date" value={paidOn} onValueChange={setPaidOn} />
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={tdsDeducted} onChange={(event) => setTdsDeducted(event.target.checked)} />
          TDS deducted by the brand (194J)
        </label>
        <ApiErrorNotice error={error} title="Payment not recorded" />
      </div>
    </FormModal>
  );
}
