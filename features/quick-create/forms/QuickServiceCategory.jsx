'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Input, Textarea } from '@/lib/heroui';
import { FormModal } from '@/components/ui';
import { useCreateCategoryMutation } from '@/redux/services/api';
import { getApiErrorMessage } from '@/lib/apiErrors';

export default function QuickServiceCategory({ onDone, onClose }) {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [createCategory, { isLoading }] = useCreateCategoryMutation();
    const save = async () => {
        try {
            const saved = await createCategory({
                name: name.trim(),
                description: description.trim() || null,
                type: 'SERVICE',
                is_active: true,
            }).unwrap();
            toast.success('Category created');
            onDone(saved);
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Failed to create category'));
        }
    };
    return (
        <FormModal isOpen onOpenChange={(open) => !open && onClose()} title="New service category" submitLabel="Create category"
            onSubmit={save} isLoading={isLoading} isDisabled={name.trim().length < 2}>
            <div className="space-y-4">
                <Input label="Name" isRequired value={name} onValueChange={setName} maxLength={100} />
                <Textarea label="Description (optional)" minRows={2} value={description} onValueChange={setDescription} maxLength={255} />
                <p className="text-xs text-gray-500">Add its public page details later under Categories.</p>
            </div>
        </FormModal>
    );
}
