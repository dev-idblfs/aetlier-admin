'use client';

/**
 * Send a voucher's claim link with the branded "Congratulations" email.
 * Emails are queued server-side (outbox) and appear under the voucher's Emails tab.
 */
import { useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Input, Spinner, Textarea } from '@/lib/heroui';
import { Alert, FormModal } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { useGetVoucherEmailPreviewQuery, useSendVoucherEmailMutation } from '@/redux/services/vouchersApi';
import { apiError } from '@/features/marketplace/format';
import { parseRecipients } from './voucherUtils';

/** State is seeded from the voucher on every open (remount via `key`). */
export default function SendVoucherEmailModal(props) {
    if (!props.voucher) return null;
    return <SendVoucherEmailForm key={`${props.voucher.id}:${props.isOpen}`} {...props} />;
}

function SendVoucherEmailForm({ voucher, isOpen, onOpenChange }) {
    const singleRecipient = voucher.usage_type === 'single_use' || Boolean(voucher.recipient_email);
    const [name, setName] = useState(voucher.recipient_name || '');
    const [email, setEmail] = useState(voucher.recipient_email || '');
    const [listText, setListText] = useState('');

    const parsedList = useMemo(() => parseRecipients(listText), [listText]);
    const recipients = singleRecipient
        ? parseRecipients(email ? `${name}, ${email}` : '').recipients
        : parsedList.recipients;
    const previewName = useDebounce(singleRecipient ? name : (recipients[0]?.name || ''), 400);

    const { data: preview, isFetching: previewLoading } = useGetVoucherEmailPreviewQuery(
        { id: voucher.id, recipientName: previewName },
        { skip: !isOpen },
    );
    const [send, { isLoading: sending }] = useSendVoucherEmailMutation();

    const valid = recipients.length > 0 && recipients.length <= 50
        && (singleRecipient || parsedList.invalid.length === 0);

    const handleSend = async () => {
        try {
            const queued = await send({ id: voucher.id, recipients }).unwrap();
            toast.success(`${queued.length} email${queued.length === 1 ? '' : 's'} queued — sending shortly`);
            onOpenChange(false);
        } catch (err) {
            toast.error(apiError(err, 'Could not send the email'));
        }
    };

    return (
        <FormModal
            isOpen={isOpen}
            onOpenChange={onOpenChange}
            title="Send voucher by email"
            submitLabel={`Send${recipients.length > 1 ? ` to ${recipients.length}` : ''}`}
            onSubmit={handleSend}
            isLoading={sending}
            isDisabled={!valid}
            size="4xl"
        >
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
                <div className="lg:col-span-2 space-y-4">
                    {singleRecipient ? (
                        <>
                            <Input label="Recipient name" value={name} onValueChange={setName}
                                description="Shown large on the card — e.g. the winner's full name" />
                            <Input label="Recipient email" type="email" isRequired value={email} onValueChange={setEmail}
                                isDisabled={Boolean(voucher?.recipient_email)} />
                            {voucher?.usage_type === 'single_use' && !voucher?.recipient_email && (
                                <Alert variant="info" title="Single-use voucher"
                                    message="Only the first person to claim gets the coins, so it can go to one recipient. For many winners, create “Personal vouchers for a list”." />
                            )}
                        </>
                    ) : (
                        <>
                            <Textarea label="Recipients" minRows={6} value={listText} onValueChange={setListText}
                                placeholder={'Astha Chabra, astha@example.com\nrahul@example.com'}
                                description="One per line: “Name, email”. Everyone gets the same link; each person can claim once." />
                            <p className="text-xs text-gray-600">
                                {parsedList.recipients.length} recipient{parsedList.recipients.length === 1 ? '' : 's'}
                                {parsedList.invalid.length > 0 && (
                                    <span className="text-danger"> · invalid: {parsedList.invalid.slice(0, 3).join(' | ')}</span>
                                )}
                                {parsedList.recipients.length > 50 && <span className="text-danger"> · max 50 per send</span>}
                            </p>
                        </>
                    )}
                    <p className="text-xs text-gray-500">
                        The email carries the claim link and code. Coins go to the wallet of whoever claims it
                        {voucher?.is_personal ? ' (only the reserved account can).' : '.'}
                    </p>
                </div>
                <div className="lg:col-span-3">
                    <div className="text-xs font-medium text-gray-500 mb-1">
                        Preview{preview?.subject ? ` · ${preview.subject}` : ''}
                    </div>
                    <div className="relative rounded-lg border border-gray-200 overflow-hidden bg-[#1f140e]">
                        {previewLoading && (
                            <div className="absolute inset-0 flex items-center justify-center bg-white/40"><Spinner /></div>
                        )}
                        {preview?.html && (
                            <iframe
                                title="Email preview"
                                srcDoc={preview.html}
                                sandbox=""
                                className="w-full h-96 sm:h-[560px] border-0"
                            />
                        )}
                    </div>
                </div>
            </div>
        </FormModal>
    );
}
