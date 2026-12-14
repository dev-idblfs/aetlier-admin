'use client';

import { useState } from 'react';
import { Button, Input, Select, SelectItem } from '@/lib/heroui';
import { formatDate } from '@/utils/dateFormatters';

/**
 * Shows the latest medical review of a public page and lets staff record a new one.
 * `doctorOptions`: [{ value: userId, label }]; `onRecord({ reviewer_user_id, next_review_due_on })`
 * returns a promise and should throw on failure (the inputs are kept for a retry).
 */
export default function MedicalReviewPanel({ review, doctorOptions = [], onRecord, isLoading, canManage = true }) {
    const [reviewer, setReviewer] = useState('');
    const [due, setDue] = useState('');

    const record = async () => {
        await onRecord({ reviewer_user_id: reviewer, next_review_due_on: due || null });
        setReviewer('');
        setDue('');
    };

    return (
        <div>
            {review ? (
                <p className="text-sm text-gray-700 mb-3">
                    Reviewed by <strong>{review.reviewer_name || 'a doctor'}</strong> on {formatDate(review.reviewed_at)}
                    {review.next_review_due_on ? ` · next review due ${formatDate(review.next_review_due_on)}` : ''}
                </p>
            ) : (
                <p className="text-sm text-gray-500 mb-3">Not reviewed yet.</p>
            )}
            {canManage && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                    <Select
                        label="Reviewing doctor"
                        selectedKeys={reviewer ? [reviewer] : []}
                        onSelectionChange={(keys) => setReviewer([...keys][0] ?? '')}
                    >
                        {doctorOptions.map((o) => (
                            <SelectItem key={String(o.value)} value={String(o.value)}>{o.label}</SelectItem>
                        ))}
                    </Select>
                    <Input label="Next review due" type="date" value={due} onValueChange={setDue} />
                    <Button variant="flat" color="primary" isDisabled={!reviewer} isLoading={isLoading} onPress={record}>
                        Record review
                    </Button>
                </div>
            )}
            <p className="text-xs text-gray-500 mt-2">Record the review after the doctor has signed off on the saved content.</p>
        </div>
    );
}
